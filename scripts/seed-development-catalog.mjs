import { randomUUID } from "node:crypto";
import { products, categories } from "../src/lib/catalog.ts";
import { query, sqlLiteral } from "./supabase-management.mjs";

try {
  if (!process.argv.includes("--apply")) {
    console.log("Would add six explicitly labeled development samples to an empty catalog. Pass --apply to seed. Existing catalogs are never overwritten.");
  } else {
    const [state] = await query("select count(*)::int as products from public.products");
    if (state.products > 0) console.log("Catalog is not empty; skipped without modifying any products.");
    else {
      const ids = new Map(categories.map(category => [category.slug, randomUUID()]));
      const statements = categories.map(category => `insert into public.collections(id,slug,name) values (${sqlLiteral(ids.get(category.slug))},${sqlLiteral(category.slug)},${sqlLiteral(category.name)});`);
      for (const product of products) {
        const id = randomUUID();
        statements.push(`insert into public.products(id,collection_id,slug,name,summary,description,base_price_paise,compare_at_price_paise,personalization_max_length,personalization_surcharge_paise,structured_details,is_active,created_at) values (
          ${sqlLiteral(id)},${sqlLiteral(ids.get(product.category))},${sqlLiteral(product.slug)},${sqlLiteral("Sample - " + product.name)},${sqlLiteral("Development catalog sample. " + product.summary)},${sqlLiteral("Development sample for integration checks; not an approved product listing. " + product.description)},${product.price},${product.compareAt ?? "null"},${product.personalization?.limit ?? "null"},${product.personalization?.surcharge ?? 0},${sqlLiteral(JSON.stringify({material:product.material,dimensions:product.dimensions,contents:product.contents,development_sample:true}))}::jsonb,true,${sqlLiteral(product.created + "T00:00:00Z")});`);
        product.images.forEach((path,index) => statements.push(`insert into public.product_media(product_id,storage_path,alt_text,display_order) values (${sqlLiteral(id)},${sqlLiteral(path)},${sqlLiteral(product.name+" sample concept render")},${index});`));
        product.variants.forEach(variant => statements.push(`insert into public.product_variants(product_id,sku,option_values,price_adjustment_paise,stock_quantity) values (${sqlLiteral(id)},${sqlLiteral("SAMPLE-"+variant.id.toUpperCase())},${sqlLiteral(JSON.stringify({name:variant.name,color:variant.color}))}::jsonb,${variant.adjustment},${variant.stock});`));
      }
      await query(`begin; select pg_advisory_xact_lock(26221224); do $$ begin if exists(select 1 from public.products) then raise exception 'Catalog is no longer empty'; end if; end; $$; ${statements.join("\n")} commit;`, { readOnly:false });
      console.log("Seeded six labeled development samples. No approved real products were invented or overwritten.");
    }
  }
} catch (error) { console.error(error.message); process.exitCode=1; }
