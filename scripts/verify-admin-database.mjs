import { readFile,readdir } from 'node:fs/promises';
import { join } from 'node:path';
import { root,query } from './supabase-management.mjs';
try {
  let pending='';
  if(process.argv.includes('--pending'))for(const name of (await readdir(join(root,'supabase/migrations'))).filter(name=>/^20261223(0[89]|1[0-9])0000_.*\.sql$/.test(name)).sort())pending+=await readFile(join(root,'supabase/migrations',name),'utf8')+'\n';
  await query('begin;'+pending+await readFile(join(root,'supabase/verify_admin.sql'),'utf8')+';rollback;',{readOnly:false});
  console.log('Admin database invariant and permission checks passed. All synthetic data rolled back.');
}catch(error){console.error(error.message);process.exitCode=1;}
