import { chromium,expect } from '@playwright/test';
import { mkdir } from 'node:fs/promises';
import { testActor,browserCookies,cleanupActor } from './admin-test-helpers.mjs';
const origin='http://127.0.0.1:3100';let actor,support,browser;let phase='actor creation';
try{
  actor=await testActor('owner');browser=await chromium.launch({channel:'chrome',headless:true});
  const context=await browser.newContext({viewport:{width:1440,height:1000}});await context.addCookies(browserCookies(actor,origin));
  const page=await context.newPage();let errors=0;page.on('pageerror',()=>errors++);await mkdir('tmp/admin-connected-review',{recursive:true});
  for(const path of ['/admin','/admin/products','/admin/products/new','/admin/collections','/admin/inventory','/admin/orders','/admin/inquiries','/admin/staff','/admin/audit']){
    phase=path;await page.goto(origin+path);await expect(page.locator('.admin-connected')).toBeVisible({timeout:30000});
    if(await page.getByText('The workspace could not load.',{exact:true}).count())throw Error('Workspace error');
    for(const width of [320,390,768,1280,1920]){await page.setViewportSize({width,height:1000});if(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth+1))throw Error('Overflow at '+width);}
    if(path==='/admin'){await page.setViewportSize({width:1440,height:1000});await page.screenshot({path:'tmp/admin-connected-review/overview-desktop.png',fullPage:true});await page.setViewportSize({width:390,height:844});await page.screenshot({path:'tmp/admin-connected-review/overview-phone.png',fullPage:true});}
    if(path==='/admin/staff'){
      await page.setViewportSize({width:390,height:844});
      const menu=page.getByRole('button',{name:'Workspace menu',exact:true});await menu.click();
      await page.getByRole('navigation',{name:'Admin navigation',exact:true}).getByRole('link',{name:'Staff & access',exact:true}).focus();
      await page.keyboard.press('Escape');await expect(menu).toBeFocused();
      for(const width of [390,1440]){await page.setViewportSize({width,height:1000});await page.evaluate(()=>{document.activeElement?.blur();scrollTo({top:0,behavior:'instant'});});await page.screenshot({path:`tmp/admin-connected-review/staff-${width}-current.png`,fullPage:true});}
    }
  }
  support=await testActor('support');const supportContext=await browser.newContext();await supportContext.addCookies(browserCookies(support,origin));const supportPage=await supportContext.newPage();await supportPage.goto(origin+'/admin');await expect(supportPage.locator('main:visible')).not.toContainText('Captured payments');await expect(supportPage.locator('main:visible').getByRole('link',{name:'+ New product',exact:true})).toHaveCount(0);await expect(supportPage.locator('nav:visible').getByRole('link',{name:'Inventory',exact:true})).toHaveCount(0);if(errors)throw Error('Uncaught browser error');console.log('All nine connected admin routes loaded with real MFA; five-width reflow passed without page overflow or runtime errors.');
}catch(error){console.error('Admin visual check failed: '+phase+'; '+error.message.split('\n')[0].slice(0,150));process.exitCode=1;}
finally{if(browser)await browser.close();if(support)await cleanupActor(support);if(actor)await cleanupActor(actor);}
