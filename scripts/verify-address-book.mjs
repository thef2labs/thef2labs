import { mkdir, writeFile } from 'node:fs/promises';
import { chromium, expect as baseExpect } from '@playwright/test';
import { testActor, cleanupActor, browserCookies } from './admin-test-helpers.mjs';

const origin=process.env.CONNECTED_TEST_ORIGIN??'http://127.0.0.1:3100';
if(!/^http:\/\/127\.0\.0\.1:\d{4,5}$/.test(origin))throw Error('Address-book checks require the local development origin.');
const directory='tmp/address-book-review',expect=baseExpect.configure({timeout:20000});
const widths=[1907,1440,800,390,320],results=[],errors=[];
const values={recipient_name:'Development address customer',phone:'9000000000',address_line_1:'12 Development Street',address_line_2:'',city:'Test City',postal_code:'560001',region:'Test State',label:'Home'};
let actor,browser,phase='setup',postCount=0;
try {
  await mkdir(directory,{recursive:true});actor=await testActor();
  browser=await chromium.launch({channel:'chrome',headless:true});
  const context=await browser.newContext({viewport:{width:1440,height:1000}});
  await context.addCookies(browserCookies(actor,origin));const page=await context.newPage();
  page.on('pageerror',()=>errors.push('Browser runtime error'));
  page.on('request',request=>{if(request.url()===origin+'/api/account/addresses'&&request.method()==='POST')postCount++;});
  const main=page.locator('main:visible'),add=()=>main.getByRole('button',{name:'Add an address',exact:true});
  const form=()=>main.getByRole('form'),save=()=>form().getByRole('button',{name:'Save address',exact:true});
  async function fill(data=values){for(const [name,value]of Object.entries(data))await form().locator('input[name="'+name+'"]').fill(value);}
  async function capture(state){for(const width of widths){await page.setViewportSize({width,height:1000});if(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth))throw Error('Overflow in '+state+' at '+width);await page.evaluate(async()=>{document.activeElement?.blur();scrollTo({top:0,behavior:'instant'});await document.fonts.ready;});await expect.poll(()=>page.evaluate(()=>scrollY)).toBe(0);await page.screenshot({path:directory+'/'+width+'-'+state+'.png',fullPage:true});results.push({state,width,overflow:false});}}
  async function list(){const response=await context.request.get(origin+'/api/account/addresses');expect(response.status()).toBe(200);return (await response.json()).addresses;}
  phase='empty state and cancel';await page.goto(origin+'/account/addresses');await expect(main.getByRole('heading',{name:'No saved addresses yet',exact:true})).toBeVisible();await expect(form()).toHaveCount(0);await capture('empty');
  await add().click();await expect(form().getByRole('heading',{name:'Add an address',exact:true})).toBeFocused();await page.keyboard.press('Tab');await expect(form().getByLabel('Recipient name',{exact:true})).toBeFocused();await fill();await capture('form');
  await form().getByRole('button',{name:'Cancel',exact:true}).click();await expect(form()).toHaveCount(0);await expect(add()).toBeFocused();expect(postCount).toBe(0);
  phase='validation and failure recovery';await add().click();await fill();await form().getByLabel('PIN code',{exact:true}).fill('123');await save().click();expect(await form().evaluate(f=>f.checkValidity())).toBe(false);expect(postCount).toBe(0);await form().getByLabel('PIN code',{exact:true}).fill(values.postal_code);
  const failingPost=async route=>{if(route.request().method()==='POST')await route.fulfill({status:503,contentType:'application/json',body:JSON.stringify({error:'Synthetic save failure. Please retry.'})});else await route.continue();};
  await page.route('**/api/account/addresses',failingPost);await save().click();await expect(main.getByRole('alert')).toContainText('Synthetic save failure');await expect(main.getByRole('alert')).toBeFocused();for(const [name,value]of Object.entries(values))await expect(form().locator('input[name="'+name+'"]')).toHaveValue(value);await page.unroute('**/api/account/addresses',failingPost);
  phase='real create and edit';const beforeCreate=postCount;await save().click({clickCount:2});await expect(main.getByRole('heading',{name:'Home',exact:true})).toBeVisible();await expect(form()).toHaveCount(0);expect(postCount-beforeCreate).toBe(1);expect((await list()).length).toBe(1);await page.reload();await expect(main.getByRole('heading',{name:'Home',exact:true})).toBeVisible();
  await main.getByRole('button',{name:'Edit address',exact:true}).click();for(const [name,value]of Object.entries(values))await expect(form().locator('input[name="'+name+'"]')).toHaveValue(value);await form().getByLabel('Address label',{exact:true}).fill('Home updated');await form().getByRole('button',{name:'Cancel',exact:true}).click();await expect(main.getByRole('heading',{name:'Home',exact:true})).toBeVisible();
  await main.getByRole('button',{name:'Edit address',exact:true}).click();await form().getByLabel('Address label',{exact:true}).fill('Home updated');await save().click();await expect(main.getByRole('heading',{name:'Home updated',exact:true})).toBeVisible();await page.reload();expect((await list())[0].label).toBe('Home updated');
  phase='multiple cards';await add().click();await fill({...values,label:'Work',address_line_2:'Development Building'});await save().click();await expect(main.getByRole('heading',{name:'Work',exact:true})).toBeVisible();expect((await list()).length).toBe(2);await capture('cards');
  phase='removal cancellation and failure';const card=main.getByRole('article',{name:'Work address',exact:true});await card.getByRole('button',{name:'Remove address',exact:true}).click();await expect(card.getByRole('group',{name:'Remove Work address',exact:true})).toBeVisible();await card.getByRole('button',{name:'Keep address',exact:true}).click();await expect(card.getByRole('button',{name:'Remove address',exact:true})).toBeFocused();expect((await list()).length).toBe(2);
  const failingDelete=async route=>{if(route.request().method()==='DELETE')await route.fulfill({status:503,contentType:'application/json',body:JSON.stringify({error:'Synthetic removal failure. Please retry.'})});else await route.continue();};
  await card.getByRole('button',{name:'Remove address',exact:true}).click();await page.route('**/api/account/addresses',failingDelete);await card.getByRole('button',{name:'Yes, remove',exact:true}).click();await expect(main.getByRole('alert')).toContainText('Synthetic removal failure');await expect(card).toBeVisible();expect((await list()).length).toBe(2);await page.unroute('**/api/account/addresses',failingDelete);
  phase='real removal';await card.getByRole('button',{name:'Yes, remove',exact:true}).click();await expect(card).toHaveCount(0);expect((await list()).length).toBe(1);await main.getByRole('button',{name:'Remove address',exact:true}).click();await main.getByRole('button',{name:'Yes, remove',exact:true}).click();await expect(main.getByRole('heading',{name:'No saved addresses yet',exact:true})).toBeVisible();await page.reload();expect((await list()).length).toBe(0);await expect(form()).toHaveCount(0);
  expect(errors).toEqual([]);await writeFile(directory+'/result.json',JSON.stringify({passed:true,realCreateEditRemove:true,cancelPreservesRecords:true,nativeValidation:true,failurePreservesInput:true,failedRemovalPreservesRecord:true,duplicateClickOneCreate:true,focusManagement:true,runtimeErrors:0,layouts:results},null,2));
  console.log('Address-book create/edit/remove, reload persistence, add/edit/delete cancellation, input and record preservation on intercepted failures, native validation, duplicate-click protection and focus management passed. Empty/form/two-card layouts passed at five widths without overflow. No email, payment or real customer modification occurred.');
}catch(error){console.error('Address-book verification failed during '+phase+': '+error.message.slice(0,500));process.exitCode=1;}
finally{if(browser)await browser.close();if(actor)await cleanupActor(actor);}
