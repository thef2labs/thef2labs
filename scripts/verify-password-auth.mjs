import { randomUUID } from 'node:crypto';
import { mkdir,writeFile } from 'node:fs/promises';
import { createClient } from '@supabase/supabase-js';
import { createServerClient } from '@supabase/ssr';
import { chromium,expect as baseExpect } from '@playwright/test';
import { testAdmin,testActor,browserCookies,cleanupActor } from './admin-test-helpers.mjs';

const origin=process.env.CONNECTED_TEST_ORIGIN??'http://127.0.0.1:3100';
if(!/^http:\/\/127\.0\.0\.1:\d{4,5}$/.test(origin))throw Error('Password checks require a development loopback preview.');
const expect=baseExpect.configure({timeout:20000}),created=[];
let browser,owner,phase='initial setup',runtimeErrors=0,recoveryCode='',signupCode='';
const email='password-check-'+randomUUID()+'@f2labs.invalid',signupEmail='password-signup-'+randomUUID()+'@f2labs.invalid';
const firstPassword=randomUUID()+' Aa9!',secondPassword=randomUUID()+' Bb8!';
function check(ok,message){if(!ok)throw Error(message);}
function publicClient(){return createClient(process.env.NEXT_PUBLIC_SUPABASE_URL,process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY,{auth:{persistSession:false,autoRefreshToken:false}});}
async function savePassword(page,password){const form=page.getByRole('form',{name:'Set or change password'});await form.getByLabel('New password',{exact:true}).fill(password);await form.getByLabel('Confirm new password',{exact:true}).fill(password);await form.getByRole('button',{name:'Save password',exact:true}).click();await expect(page.getByRole('heading',{name:'Your password is saved.',exact:true})).toBeVisible();}
async function signIn(page,address,password){await page.locator('main:visible').getByLabel('Email address',{exact:true}).fill(address);await page.getByLabel('Password',{exact:true}).fill(password);await page.getByRole('button',{name:'Sign in',exact:true}).click();}
try{
  const made=await testAdmin.auth.admin.createUser({email,email_confirm:true});check(!made.error&&made.data.user,'Create passwordless test account failed');created.push(made.data.user.id);
  const actor={id:made.data.user.id,jar:new Map()};
  const client=createServerClient(process.env.NEXT_PUBLIC_SUPABASE_URL,process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY,{cookies:{getAll:()=>[...actor.jar].map(([name,value])=>({name,value})),setAll:values=>values.forEach(({name,value})=>actor.jar.set(name,value))}});
  const link=await testAdmin.auth.admin.generateLink({type:'magiclink',email});check(!link.error,'Create own disposable sign-in proof failed');
  check(!(await client.auth.verifyOtp({token_hash:link.data.properties.hashed_token,type:'email'})).error,'Own passwordless test session failed');
  browser=await chromium.launch({channel:'chrome',headless:true});const context=await browser.newContext({viewport:{width:390,height:844}});await context.addCookies(browserCookies(actor,origin));
  const page=await context.newPage();page.on('pageerror',()=>runtimeErrors++);
  phase='existing passwordless account setup';console.log('Checking password setup and actual password sign-in…');
  await page.goto(origin+'/account/security');await savePassword(page,firstPassword);
  await page.getByRole('navigation',{name:'Account navigation'}).getByRole('button',{name:'Sign out',exact:true}).click();await expect(page).toHaveURL(origin+'/account/login');
  await signIn(page,email,'incorrect-test-password');await expect(page.locator('main:visible').getByRole('alert')).toContainText('email or password is incorrect');
  await page.getByLabel('Password',{exact:true}).fill(firstPassword);await page.getByRole('button',{name:'Sign in',exact:true}).click();await expect(page).toHaveURL(origin+'/collections');
  await page.goto(origin+'/account');await page.reload();await expect(page.getByRole('main')).toContainText(email);
  const denied=await context.request.post(origin+'/api/admin/operations',{headers:{Origin:origin},data:{kind:'product',id:randomUUID()}});check(denied.status()===403,'Password sign-in granted staff access');
  await page.getByRole('navigation',{name:'Account navigation'}).getByRole('button',{name:'Sign out',exact:true}).click();await expect(page).toHaveURL(origin+'/account/login');

  phase='recovery code verification';console.log('Checking real recovery verification without sending email…');
  await page.route('**/auth/v1/recover**',async route=>{
    check(route.request().postDataJSON().email===email,'Unexpected recovery recipient');
    const recovery=await testAdmin.auth.admin.generateLink({type:'recovery',email});check(!recovery.error,'Generate own recovery proof failed');recoveryCode=recovery.data.properties.email_otp;
    await route.fulfill({status:200,contentType:'application/json',body:'{}'});
  });
  await page.getByRole('button',{name:'Forgot password?',exact:true}).click();await page.locator('main:visible').getByLabel('Email address',{exact:true}).fill(email);await page.getByRole('button',{name:'Send recovery code',exact:true}).click();
  const code=page.getByLabel('Six-digit code',{exact:true});await expect(code).toBeVisible();await code.fill(recoveryCode==='000000'?'111111':'000000');await page.getByRole('button',{name:'Verify and continue',exact:true}).click();await expect(page.locator('main:visible').getByRole('alert')).toContainText('invalid or expired');
  await code.fill(recoveryCode);await page.getByRole('button',{name:'Verify and continue',exact:true}).click();await expect(page).toHaveURL(origin+'/account/security');await savePassword(page,secondPassword);
  const replay=await publicClient().auth.verifyOtp({email,token:recoveryCode,type:'recovery'});check(!!replay.error,'Recovery code could be reused');recoveryCode='';
  check(!!(await publicClient().auth.signInWithPassword({email,password:firstPassword})).error,'Old password still accepted');
  check(!(await publicClient().auth.signInWithPassword({email,password:secondPassword})).error,'Recovered password was rejected');

  phase='new account confirmation';console.log('Checking signup confirmation without sending email…');
  const signupContext=await browser.newContext(),signupPage=await signupContext.newPage();signupPage.on('pageerror',()=>runtimeErrors++);
  await signupPage.route('**/auth/v1/signup**',async route=>{
    const body=route.request().postDataJSON();check(body.email===signupEmail,'Unexpected signup identity');
    const signup=await testAdmin.auth.admin.generateLink({type:'signup',email:signupEmail,password:body.password});check(!signup.error&&signup.data.user,'Generate synthetic signup failed');created.push(signup.data.user.id);signupCode=signup.data.properties.email_otp;
    check(!!(await publicClient().auth.signInWithPassword({email:signupEmail,password:body.password})).error,'Unconfirmed account signed in');
    await route.fulfill({status:200,contentType:'application/json',body:JSON.stringify(signup.data.user)});
  });
  await signupPage.goto(origin+'/account/login');await signupPage.getByRole('button',{name:'Create an account',exact:true}).click();await signupPage.locator('main:visible').getByLabel('Email address',{exact:true}).fill(signupEmail);await signupPage.getByLabel('Password',{exact:true}).fill(firstPassword);await signupPage.getByLabel('Confirm new password',{exact:true}).fill(firstPassword);await signupPage.getByRole('button',{name:'Create account',exact:true}).click();await expect(signupPage.getByLabel('Six-digit code',{exact:true})).toBeVisible();await signupPage.getByLabel('Six-digit code',{exact:true}).fill(signupCode);await signupPage.getByRole('button',{name:'Verify and continue',exact:true}).click();await expect(signupPage).toHaveURL(origin+'/collections');signupCode='';
  const confirmed=await testAdmin.auth.admin.getUserById(created[1]);check(!!confirmed.data.user?.email_confirmed_at,'Signup did not confirm email');

  phase='staff MFA after password sign-in';console.log('Checking password sign-in preserves staff authenticator enforcement…');
  owner=await testActor('owner');const ownerUser=await owner.client.auth.getUser(),ownerEmail=ownerUser.data.user.email;
  check(!(await owner.client.auth.updateUser({password:firstPassword})).error,'Synthetic Owner password setup failed');
  const staffContext=await browser.newContext(),staffPage=await staffContext.newPage();staffPage.on('pageerror',()=>runtimeErrors++);
  await staffPage.goto(origin+'/account/login?returnTo=/admin');await signIn(staffPage,ownerEmail,firstPassword);await expect(staffPage).toHaveURL(origin+'/admin');await expect(staffPage.getByRole('heading',{name:'One more check.',exact:true})).toBeVisible();
  check((await staffContext.request.post(origin+'/api/admin/operations',{headers:{Origin:origin},data:{kind:'product',id:randomUUID()}})).status()===403,'Password alone reached admin mutations');
  await staffPage.goto(origin+'/account/security');await expect(staffPage.getByRole('form',{name:'Set or change password'})).toHaveCount(0);await staffPage.getByLabel('Authenticator code',{exact:true}).fill(owner.testCode());await staffPage.getByRole('button',{name:'Verify authenticator',exact:true}).click();await expect(staffPage.getByRole('form',{name:'Set or change password'})).toBeVisible();
  await staffPage.goto(origin+'/admin');await expect(staffPage.getByRole('heading',{name:'Overview',exact:true})).toBeVisible();

  phase='responsive forms';const visual=await browser.newContext(),visualPage=await visual.newPage();visualPage.on('pageerror',()=>runtimeErrors++);await mkdir('tmp/password-review',{recursive:true});await visualPage.goto(origin+'/account/login');
  for(const mode of ['password','signup','reset']){
    if(mode==='signup')await visualPage.getByRole('button',{name:'Create an account',exact:true}).click();
    if(mode==='reset'){await visualPage.getByRole('button',{name:'Sign in with password',exact:true}).click();await visualPage.getByRole('button',{name:'Forgot password?',exact:true}).click();}
    for(const width of [320,390,768,1280,1920]){await visualPage.setViewportSize({width,height:1000});check(!(await visualPage.evaluate(()=>document.documentElement.scrollWidth>innerWidth+1)),'Password form overflow');}
    if(mode==='password'){await visualPage.setViewportSize({width:1440,height:1000});await visualPage.screenshot({path:'tmp/password-review/login-desktop.png',fullPage:true});await visualPage.setViewportSize({width:390,height:844});await visualPage.screenshot({path:'tmp/password-review/login-phone.png',fullPage:true});}
  }
  check(runtimeErrors===0,'Uncaught browser error');await writeFile('tmp/password-review/result.json',JSON.stringify({passwordlessSetup:true,passwordSignin:true,recoveryVerification:true,recoveryReplayDenied:true,signupConfirmation:true,staffMfaEnforced:true,viewports:5,runtimeErrors},null,2));
  console.log('Passwordless account setup, actual password sign-in, session persistence, recovery/reset/replay protection, verified signup, staff MFA and five-width form layout passed. No email, real user password change or payment occurred.');
}catch(error){console.error('Password acceptance failed during '+phase+' ('+error.name+').');console.error(error.message.replaceAll(firstPassword,'[test password]').replaceAll(secondPassword,'[test password]').replaceAll(recoveryCode||'__no_code__','[test code]').replaceAll(signupCode||'__no_code__','[test code]').slice(0,280));process.exitCode=1;}
finally{if(browser)await browser.close();if(owner)await cleanupActor(owner);for(const id of created){const removed=await testAdmin.auth.admin.deleteUser(id);if(removed.error){console.error('Synthetic password account cleanup needs review.');process.exitCode=1;}}}
