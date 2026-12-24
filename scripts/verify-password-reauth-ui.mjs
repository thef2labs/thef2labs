import { randomUUID } from 'node:crypto';
import { chromium,expect as baseExpect } from '@playwright/test';
import { testActor,browserCookies,cleanupActor } from './admin-test-helpers.mjs';
const origin=process.env.CONNECTED_TEST_ORIGIN??'http://127.0.0.1:3100';
if(!/^http:\/\/127\.0\.0\.1:\d{4,5}$/.test(origin))throw Error('Use a development loopback origin.');
const expect=baseExpect.configure({timeout:15000});let actor,browser,updates=0,reauthentications=0;
try{
  actor=await testActor();const identity=await actor.client.auth.getUser();browser=await chromium.launch({channel:'chrome',headless:true});
  const context=await browser.newContext();await context.addCookies(browserCookies(actor,origin));const page=await context.newPage();
  await page.route('**/auth/v1/**',async route=>{
    const path=new URL(route.request().url()).pathname;
    if(path.endsWith('/user')&&route.request().method()==='PUT'){
      updates++;const fields=route.request().postDataJSON();
      if(updates===1)return route.fulfill({status:400,contentType:'application/json',body:JSON.stringify({code:400,error_code:'reauthentication_needed',msg:'Reauthentication required'})});
      if(fields.nonce!=='123456')throw Error('Confirmation code was not forwarded');
      return route.fulfill({status:200,contentType:'application/json',body:JSON.stringify(identity.data.user)});
    }
    if(path.endsWith('/reauthenticate')){reauthentications++;return route.fulfill({status:200,contentType:'application/json',body:'{}'});}
    if(path.endsWith('/user')&&route.request().method()==='GET')return route.continue();
    return route.abort(); // Every email-capable request is intercepted.
  });
  await page.goto(origin+'/account/security');const password=randomUUID()+' Aa9!',form=page.getByRole('form',{name:'Set or change password'});
  await form.getByLabel('New password',{exact:true}).fill(password);await form.getByLabel('Confirm new password',{exact:true}).fill(password);await form.getByRole('button',{name:'Save password',exact:true}).click();
  await expect(form.getByLabel('Email confirmation code',{exact:true})).toBeVisible();
  await form.getByRole('button',{name:'Send confirmation code',exact:true}).click();await expect(form.getByRole('button',{name:/Resend in/})).toBeDisabled();
  await form.getByLabel('Email confirmation code',{exact:true}).fill('123456');await form.getByRole('button',{name:'Save password',exact:true}).click();
  await expect(page.getByRole('heading',{name:'Your password is saved.',exact:true})).toBeVisible();
  if(updates!==2||reauthentications!==1)throw Error('Unexpected confirmation attempt count');
  const anonymous=await browser.newContext(),anonymousPage=await anonymous.newPage();await anonymousPage.goto(origin+'/account/security');await expect(anonymousPage).toHaveURL(origin+'/account/login?returnTo=%2Faccount%2Fsecurity');
  console.log('Simulated stale-session confirmation, code forwarding/cooldown and signed-out security denial passed. Provider changes and email requests were intercepted; no password was changed or email sent.');
}catch(error){console.error('Password reauthentication UI check failed ('+error.name+').');process.exitCode=1;}
finally{if(browser)await browser.close();if(actor)await cleanupActor(actor);}
