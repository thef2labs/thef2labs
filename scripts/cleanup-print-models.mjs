import { createClient } from '@supabase/supabase-js';
import { managementConfig } from './supabase-management.mjs';
managementConfig();
const client=createClient(process.env.NEXT_PUBLIC_SUPABASE_URL,process.env.SUPABASE_SECRET_KEY,{auth:{persistSession:false,autoRefreshToken:false},global:{fetch:(input,init)=>fetch(input,{...init,signal:AbortSignal.timeout(20000)})}});
try {
  if(!process.argv.includes('--apply')) {
    const result=await client.from('custom_print_models').select('id',{head:true,count:'exact'}).is('inquiry_id',null).lt('expires_at',new Date().toISOString());
    if(result.error)throw Error('Could not inspect expired model uploads');
    console.log(JSON.stringify({expiredUnattached:result.count,applied:false}));
  }else {
    let removed=0;
    for(let batch=0;batch<10;batch++) {
      const rows=await client.rpc('expire_print_models');if(rows.error)throw Error('Could not claim expired models');if(!rows.data.length)break;
      if((await client.storage.from('custom-print-models').remove(rows.data.map(row=>row.storage_path))).error)throw Error('Expired file removal is pending');
      if((await client.from('custom_print_models').delete().in('id',rows.data.map(row=>row.id)).eq('state','expired').is('inquiry_id',null)).error)throw Error('Expired metadata removal is pending');
      removed+=rows.data.length;
    }
    console.log(JSON.stringify({removed,applied:true}));
  }
}catch(error){console.error(error.message);process.exitCode=1;}
