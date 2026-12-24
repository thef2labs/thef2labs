import { randomUUID } from 'node:crypto';
import { mkdir,rm,writeFile } from 'node:fs/promises';
import { resolve,sep } from 'node:path';
import { chromium,expect as baseExpect } from '@playwright/test';
import { createServerClient } from '@supabase/ssr';
import { testActor,cleanupActor } from './admin-test-helpers.mjs';

const origin=process.env.CONNECTED_TEST_ORIGIN??'http://127.0.0.1:3100';
if(!/^http:\/\/127\.0\.0\.1:\d{4,5}$/.test(origin))throw Error('Use the canonical development loopback origin.');
const expect=baseExpect.configure({timeout:20000}),directory=resolve('tmp/admin-session-review'),profile=resolve(directory,randomUUID());
if(!profile.startsWith(directory+sep))throw Error('Invalid disposable browser profile path');
let actor,context,phase='setup';
const password=randomUUID()+'!Aa9';
const open=()=>chromium.launchPersistentContext(profile,{channel:'chrome',headless:true,viewport:{width:1280,height:900}});
const dashboard=page=>expect(page.locator('main:visible').getByRole('heading',{name:'Overview',exact:true})).toBeVisible();
function check(ok,message){if(!ok)throw Error(message);}
try{
  await mkdir(directory,{recursive:true});actor=await testActor('owner');
  const identity=await actor.client.auth.getUser();check(!identity.error,'Synthetic Owner identity failed');
  check(!(await actor.client.auth.updateUser({password})).error,'Synthetic password setup failed');
  context=await open();let page=await context.newPage();
  phase='password and initial MFA';console.log('Checking actual password login and one authenticator verification…');
  await page.goto(origin+'/admin');await expect(page).toHaveURL(origin+'/account/login?returnTo=%2Fadmin');
  const login=page.locator('main:visible');await login.getByLabel('Email address',{exact:true}).fill(identity.data.user.email);await login.getByLabel('Password',{exact:true}).fill(password);await login.getByRole('button',{name:'Sign in',exact:true}).click();
  phase='initial authenticator screen';await expect(page.getByRole('heading',{name:'One more check.',exact:true})).toBeVisible();
  check((await context.request.post(origin+'/api/admin/operations',{headers:{Origin:origin},data:{kind:'product',id:randomUUID()}})).status()===403,'Password-only session reached staff writes');
  await page.getByLabel('Authenticator code',{exact:true}).fill(actor.testCode());await page.getByRole('button',{name:'Verify staff session',exact:true}).click();await dashboard(page);

  phase='valid session skips login';
  for(const method of ['', '&method=code']){await page.goto(origin+'/account/login?returnTo=%2Fadmin'+method);await expect(page).toHaveURL(origin+'/admin');await dashboard(page);}
  const persistent=(await context.cookies()).filter(cookie=>/^sb-.*-auth-token(?:\.\d+)?$/.test(cookie.name));
  check(persistent.length>0&&persistent.every(cookie=>cookie.expires>Date.now()/1000+86400),'Auth cookies are not persistent');

  phase='provider refresh preserves MFA';console.log('Checking legitimate refresh preserves verified MFA…');
  const jar=new Map((await context.cookies()).map(cookie=>[cookie.name,cookie.value])),updates=[];
  const refresher=createServerClient(process.env.NEXT_PUBLIC_SUPABASE_URL,process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY,{cookies:{getAll:()=>[...jar].map(([name,value])=>({name,value})),setAll:values=>{for(const value of values){jar.set(value.name,value.value);updates.push(value);}}}});
  const refreshed=await refresher.auth.refreshSession();check(!refreshed.error&&refreshed.data.session,'Provider refresh failed');
  const claims=await refresher.auth.getClaims();check(!claims.error&&claims.data.claims.aal==='aal2','Provider refresh lost the authenticator assurance');
  for(const {name,value,options}of updates){await context.addCookies([{name,value,url:origin,...(options?.maxAge!==undefined?{expires:options.maxAge===0?1:Math.floor(Date.now()/1000)+options.maxAge}:{}),sameSite:'Lax',httpOnly:false,secure:false}]);}
  await page.reload();await dashboard(page);

  phase='browser restart';console.log('Closing and reopening the actual browser profile…');
  await context.close();context=await open();page=await context.newPage();await page.goto(origin+'/admin');await dashboard(page);
  await page.goto(origin+'/account/login?returnTo=%2Fadmin');await expect(page).toHaveURL(origin+'/admin');await dashboard(page);
  check((await context.request.get(origin+'/admin')).headers()['cache-control']?.includes('no-store'),'Private page allowed caching');

  phase='local host alias';
  await page.goto(origin.replace('127.0.0.1','localhost')+'/account/login?returnTo=%2Fadmin');await expect(page).toHaveURL(origin+'/admin');await dashboard(page);

  phase='explicit sign-out';await page.getByRole('button',{name:'Sign out of admin',exact:true}).click();await expect(page).toHaveURL(origin+'/account/login');await expect(page.getByRole('form',{name:'Password sign-in'})).toBeVisible();
  check(!(await context.cookies()).some(cookie=>/^sb-.*-auth-token(?:\.\d+)?$/.test(cookie.name)),'Sign-out retained session cookies');
  await context.close();context=await open();page=await context.newPage();await page.goto(origin+'/admin');await expect(page).toHaveURL(origin+'/account/login?returnTo=%2Fadmin');
  await writeFile(resolve(directory,'result.json'),JSON.stringify({passwordSignin:true,initialMfaRequired:true,loginPageResumes:true,persistentCookies:true,refreshPreservesMfa:true,browserRestartPreservesSession:true,canonicalAliasPreservesSession:true,explicitSignoutPersists:true},null,2));
  console.log('Password login + initial MFA, persistent cookies, valid-session login bypass, verified provider refresh, real browser close/reopen, local alias and durable sign-out all passed. No email or real account change occurred.');
}catch(error){console.error('Admin session verification failed during '+phase+' ('+error.name+').');console.error(error.message.replaceAll(password,'[test password]').replace(/value="[0-9]{6}"/g,'value="[test code]"').slice(0,450));process.exitCode=1;}
finally{if(context)await context.close();if(actor)await cleanupActor(actor);if(profile.startsWith(directory+sep))await rm(profile,{recursive:true,force:true,maxRetries:3,retryDelay:500});}
