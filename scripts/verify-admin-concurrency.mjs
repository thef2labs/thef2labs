import { randomUUID } from 'node:crypto';
import { testActor,cleanupActor,testAdmin } from './admin-test-helpers.mjs';
import { query,sqlLiteral as literal } from './supabase-management.mjs';
const actors=[];const product=randomUUID(),variant=randomUUID(),slug='dev-contention-'+product;let initialized=false,phase="actors";
try{
  const owner=await testActor('owner');actors.push(owner);const customer=await testActor();actors.push(customer);
  phase="fixture setup";await query(`begin;insert into public.products(id,collection_id,slug,name,base_price_paise,is_active,structured_details) select ${literal(product)},id,${literal(slug)},'Development stock contention fixture',10000,true,'{"development_sample":true}' from public.collections where slug='gaming';insert into public.product_variants(id,product_id,sku,option_values,stock_quantity) values(${literal(variant)},${literal(product)},${literal('CONTENTION-'+variant)},'{"name":"Synthetic test option"}',1);commit;`,{readOnly:false});initialized=true;
  const cart=[{slug,variantId:variant,text:'',quantity:1}],delivery={recipient_name:'Synthetic concurrency test',phone:'9000000000',address_line_1:'Test street',address_line_2:'',city:'Test',region:'Test',postal_code:'560001',country_code:'IN'},settings={revision:'contention-test',kind:'development-test',shippingPaise:0,taxMode:'none',taxBasisPoints:0,pinPrefixes:['all']};
  phase="quote";const quote=await testAdmin.rpc('checkout_quote',{customer_id:customer.id,request_id:null,cart,delivery,settings});if(quote.error)throw Error('Synthetic quote failed');
  phase="competing writes";const results=await Promise.all([
    owner.client.rpc('admin_adjust_inventory',{request_id:randomUUID(),variant_ref:variant,expected_version:1,delta:-1,reason:'Concurrent damage adjustment test',adjustment_kind:'damaged',threshold:5,return_ref:null}),
    testAdmin.rpc('checkout_reserve',{customer_id:customer.id,request_id:randomUUID(),cart,delivery,settings,expected_quote:quote.data.token}),
  ]);
  if(results.filter(result=>!result.error).length!==1)throw Error('Exactly one competing write must succeed');
  phase="balance check";const stock=await owner.client.from('product_variants').select('stock_quantity,reserved_quantity').eq('id',variant).single();
  if(stock.error||stock.data.stock_quantity<stock.data.reserved_quantity||stock.data.stock_quantity-stock.data.reserved_quantity!==0)throw Error('Concurrent writes corrupted availability');
  console.log('Concurrent stock write-off and last-unit checkout: exactly one succeeded; physical stock covers every reservation. No provider request or email was sent.');
}catch(error){console.error('Admin stock/checkout concurrency verification failed during '+phase+' ('+error.name+').');process.exitCode=1;}
finally{
  if(initialized){try{await query(`begin;select public.cancel_checkout(o.user_id,o.id) from public.orders o where exists(select 1 from public.order_items i where i.order_id=o.id and i.variant_id=${literal(variant)}) and o.payment_state in('pending','authorized');update public.products set is_active=false where id=${literal(product)};commit;`,{readOnly:false});}catch{console.error('Synthetic stock test cleanup needs review.');process.exitCode=1;}}
  for(const actor of actors.reverse())await cleanupActor(actor);
}
