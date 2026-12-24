import { randomUUID } from 'node:crypto';
import { chromium,expect as baseExpect } from '@playwright/test';
const origin=process.env.CONNECTED_TEST_ORIGIN??'http://127.0.0.1:3100';
if(!/^http:\/\/127\.0\.0\.1:\d{4,5}$/.test(origin))throw Error('Use a loopback preview.');
const browser=await chromium.launch({channel:'chrome',headless:true}),expect=baseExpect.configure({timeout:15000});let signups=0,sends=0;
try{
  const page=await browser.newPage({viewport:{width:390,height:844}}),email='existing-account@f2labs.invalid';
  await page.route('**/auth/v1/**',async route=>{
    const path=new URL(route.request().url()).pathname;
    if(path.endsWith('/signup')){signups++;return route.fulfill({status:200,contentType:'application/json',body:JSON.stringify({id:randomUUID(),aud:'authenticated',email,identities:[],app_metadata:{provider:'email',providers:['email']},user_metadata:{},created_at:new Date().toISOString()})});}
    if(path.endsWith('/otp')){if(route.request().postDataJSON().email!==email)throw Error('Sign-in email was not preserved');sends++;return route.fulfill({status:200,contentType:'application/json',body:'{}'});}
    return route.abort();
  });
  await page.goto(origin+'/account/login');const main=page.locator('main:visible');
  await main.getByRole('button',{name:'Create an account',exact:true}).click();await main.getByLabel('Email address',{exact:true}).fill(email);await main.getByLabel('Password',{exact:true}).fill('Development test passphrase');await main.getByLabel('Confirm new password',{exact:true}).fill('Development test passphrase');await main.getByRole('button',{name:'Create account',exact:true}).click();
  await expect(main).toContainText('For a new account');await expect(main).not.toContainText('we sent');
  await main.getByRole('button',{name:'Use email sign-in instead',exact:true}).click();await expect(main.getByLabel('Email address',{exact:true})).toHaveValue(email);await expect(main.getByRole('button',{name:'Send sign-in code',exact:true})).toBeEnabled();await main.getByRole('button',{name:'Send sign-in code',exact:true}).click();await expect(main.getByLabel('Six-digit code',{exact:true})).toBeVisible();
  if(signups!==1||sends!==1)throw Error('Unexpected Auth request count');
  await page.goto(origin+'/account/login?method=code&returnTo=/admin');await expect(page.getByRole('form',{name:'Email sign-in',exact:true})).toBeVisible();
  await page.goto(origin+'/account/login?method=reset');await expect(page.getByRole('form',{name:'Password recovery',exact:true})).toBeVisible();
  console.log('Existing-account signup response uses conditional copy; switching preserves the email and requests the sign-in endpoint without a false signup cooldown. Direct code/recovery links passed. All Auth requests intercepted; no email sent.');
}finally{await browser.close();}
