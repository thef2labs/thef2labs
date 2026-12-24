import { randomUUID, createHmac } from 'node:crypto';
import { createClient } from '@supabase/supabase-js';
import { createServerClient } from '@supabase/ssr';
import { managementConfig, query, sqlLiteral } from './supabase-management.mjs';
managementConfig();
const testFetch=(input,init)=>fetch(input,{...init,signal:init?.signal??AbortSignal.timeout(20000)});
export const testAdmin=createClient(process.env.NEXT_PUBLIC_SUPABASE_URL,process.env.SUPABASE_SECRET_KEY,{auth:{persistSession:false,autoRefreshToken:false},global:{fetch:testFetch}});
export function ownTestTotp(secret){
  // RFC 6238 interoperability for this helper's own disposable enrollment.
  // No real staff secret or code is read, logged, or stored on disk.
  const alphabet='ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';let bits=0,value=0;const bytes=[];
  for(const char of secret.toUpperCase().replace(/=+$/,'')){const digit=alphabet.indexOf(char);if(digit<0)throw Error('Invalid synthetic enrollment');value=(value<<5)|digit;bits+=5;if(bits>=8){bits-=8;bytes.push((value>>>bits)&255);}}
  const counter=Buffer.alloc(8);counter.writeBigUInt64BE(BigInt(Math.floor(Date.now()/30000)));
  const mac=createHmac('sha1',Buffer.from(bytes)).update(counter).digest(),offset=mac[mac.length-1]&15;
  return ((mac.readUInt32BE(offset)&0x7fffffff)%1000000).toString().padStart(6,'0');
}
export async function testActor(role=null){
  if(role&&!['owner','manager','support'].includes(role))throw Error('Invalid synthetic role');
  const email=`admin-acceptance-${randomUUID()}@f2labs.invalid`,password=randomUUID()+'!Aa9';
  const created=await testAdmin.auth.admin.createUser({email,password,email_confirm:true});
  if(created.error||!created.data.user)throw Error('Synthetic account creation failed');
  const actor={id:created.data.user.id,role,jar:new Map(),client:null};
  try{
    await query(`insert into private.development_test_actors(user_id) values(${sqlLiteral(actor.id)}) on conflict do nothing`,{readOnly:false});
    actor.client=createServerClient(process.env.NEXT_PUBLIC_SUPABASE_URL,process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY,{global:{fetch:testFetch},cookies:{getAll:()=>[...actor.jar].map(([name,value])=>({name,value})),setAll:values=>values.forEach(({name,value})=>actor.jar.set(name,value))}});
    if((await actor.client.auth.signInWithPassword({email,password})).error)throw Error('Synthetic sign-in failed');
    if(role){
      const enrollment=await actor.client.auth.mfa.enroll({factorType:'totp',friendlyName:'Disposable development admin acceptance'});
      if(enrollment.error)throw Error('Synthetic MFA enrollment failed');
      actor.testCode=()=>ownTestTotp(enrollment.data.totp.secret);
      if((await actor.client.auth.mfa.challengeAndVerify({factorId:enrollment.data.id,code:ownTestTotp(enrollment.data.totp.secret)})).error)throw Error('Synthetic MFA verification failed');
      await query(`insert into public.staff_memberships(user_id,role) values(${sqlLiteral(actor.id)},${sqlLiteral(role)})`,{readOnly:false});
    }
    return actor;
  }catch(error){await cleanupActor(actor);throw error;}
}
export const browserCookies=(actor,origin)=>[...actor.jar].filter(([,value])=>value).map(([name,value])=>({name,value,url:origin}));
export const cookieHeader=actor=>[...actor.jar].filter(([,value])=>value).map(([name,value])=>`${name}=${encodeURIComponent(value)}`).join('; ');
export async function cleanupActor(actor){
  if(actor.role)await query(`delete from public.staff_memberships where user_id=${sqlLiteral(actor.id)}`,{readOnly:false});
  const orders=await testAdmin.from('orders').select('id',{count:'exact',head:true}).eq('user_id',actor.id);
  if(orders.error)throw Error('Synthetic customer cleanup inspection failed');
  if(orders.count)return false; // Immutable test purchases retain their synthetic customer.
  if((await testAdmin.auth.admin.deleteUser(actor.id)).error)throw Error('Synthetic account cleanup failed');
  return true;
}
