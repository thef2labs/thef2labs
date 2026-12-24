import { readFile } from "node:fs/promises";
import { createHash, randomUUID } from "node:crypto";
import { products as samples } from "../src/lib/catalog.ts";
import { managementConfig, query, sqlLiteral } from "./supabase-management.mjs";

try {
  const text = await readFile(new URL("../src/lib/owner-catalog.json", import.meta.url), "utf8");
  const catalog = JSON.parse(text), checksum = createHash("sha256").update(text).digest("hex");
  if (managementConfig().ref !== "supbleonuddkfrzqjcdh") throw new Error("This Owner-approved import is bound to the selected F2 Labs project.");
  const report = catalog.products.map(p => ({ name: p.name, options: p.variants.map(v => ({ name: v.name, priceInr: (p.price + v.adjustment) / 100, openingStock: v.stock })) }));
  if (!process.argv.includes("--apply") && !process.argv.includes("--validate")) {
    console.log(JSON.stringify({ revision: catalog.revision, changes: report, apply: "Pass --validate for a rollback rehearsal or --apply to import once." }, null, 2));
  } else {
    const sampleRows = samples.map(p => ({ slug: p.slug, name: `Sample - ${p.name}` }));
    const sql = `
      begin;
      set local lock_timeout='5s';
      select pg_advisory_xact_lock(2622122502);
      create table if not exists private.owner_catalog_imports(revision text primary key,checksum text not null,applied_at timestamptz not null default now());
      revoke all on private.owner_catalog_imports from public,anon,authenticated,service_role;
      do $import$
      declare payload jsonb:=${sqlLiteral(JSON.stringify(catalog))}::jsonb; item jsonb; option jsonb; category_id uuid; old_id uuid;
        image text; image_index integer; previous_checksum text; event_id uuid:=${sqlLiteral(randomUUID())}::uuid;
      begin
        select checksum into previous_checksum from private.owner_catalog_imports where revision=payload->>'revision';
        if found then
          if previous_checksum<>${sqlLiteral(checksum)} then raise exception 'Owner catalog revision checksum changed'; end if;
          return;
        end if;
        for item in select jsonb_array_elements(payload->'products') loop
          select id into old_id from public.products where slug=item->>'slug';
          if found and old_id<>(item->>'id')::uuid then raise exception 'A matching product was created meanwhile; review before importing'; end if;
          insert into public.collections(slug,name) values(item->>'category',initcap(item->>'category')) on conflict(slug) do nothing;
          select id into category_id from public.collections where slug=item->>'category' and is_active;
          if category_id is null then raise exception 'Required collection is inactive'; end if;
          insert into public.products(id,collection_id,slug,name,summary,description,base_price_paise,structured_details,is_active)
            values((item->>'id')::uuid,category_id,item->>'slug',item->>'name',item->>'summary',item->>'description',(item->>'price')::integer,
              jsonb_build_object('material',item->>'material','dimensions',item->>'dimensions','contents',item->>'contents'),true)
            on conflict(id) do update set base_price_paise=excluded.base_price_paise;
          image_index:=0;
          for image in select jsonb_array_elements_text(item->'images') loop
            insert into public.product_media(product_id,storage_path,alt_text,display_order)
              select (item->>'id')::uuid,image,item->>'name',image_index
              where not exists(select 1 from public.product_media where product_id=(item->>'id')::uuid and storage_path=image);
            image_index:=image_index+1;
          end loop;
          for option in select jsonb_array_elements(item->'variants') loop
            if (option->>'stock')::integer not between 11 and 29 then raise exception 'Opening stock is outside the Owner-approved range'; end if;
            insert into public.product_variants(id,product_id,sku,option_values,price_adjustment_paise,stock_quantity,is_active)
              values((option->>'id')::uuid,(item->>'id')::uuid,option->>'sku',jsonb_build_object('name',option->>'name','color',option->>'color'),(option->>'adjustment')::integer,(option->>'stock')::integer,true)
              on conflict(id) do update set price_adjustment_paise=excluded.price_adjustment_paise,option_values=excluded.option_values;
            insert into public.product_variant_media(variant_id,storage_path,alt_text,display_order)
              select (option->>'id')::uuid,option->>'image',item->>'name'||' - '||(option->>'name'),0
              where not exists(select 1 from public.product_variant_media where variant_id=(option->>'id')::uuid and storage_path=option->>'image');
          end loop;
          insert into public.staff_audit_events(actor_user_id,action,target_id,correlation_id,details)
            values(null,'catalog.owner_imported',(item->>'id')::uuid,event_id,jsonb_build_object('revision',payload->>'revision','basePricePaise',(item->>'price')::integer,'openingStockPerOption',20));
        end loop;
        -- Retain historical order evidence, while removing exact old sample listings from sale.
        update public.products p set is_active=false
          where p.is_active and p.structured_details->>'development_sample'='true'
          and exists(select 1 from jsonb_to_recordset(${sqlLiteral(JSON.stringify(sampleRows))}::jsonb) as s(slug text,name text) where s.slug=p.slug and s.name=p.name);
        insert into private.owner_catalog_imports(revision,checksum) values(payload->>'revision',${sqlLiteral(checksum)});
      end;
      $import$;
      ${process.argv.includes("--validate") ? "rollback" : "commit"};
    `;
    await query(sql, { readOnly: false });
    console.log(process.argv.includes("--validate") ? "Owner prices, stock and catalog import validated; all changes rolled back." : "Owner prices and opening inventory imported once. Existing order snapshots retained; repeat imports do not reset stock.");
  }
} catch (error) { console.error(error.message); process.exitCode = 1; }
