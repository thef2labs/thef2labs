import { notFound } from "next/navigation";
import { cacheLife, cacheTag } from "next/cache";
import { requireAccount } from "@/lib/supabase/session";
import { SavedAddresses, type Address } from "./saved-addresses";
import { ProfileForm } from "./profile-form";

export async function ConnectedAccount({ view = "overview" }: { view?: "overview" | "addresses" | "orders" | "order" }) {
  "use cache: private";
  cacheLife({ stale: 60, revalidate: 1, expire: 300 });
  const { client, user } = await requireAccount(view === "overview" ? "/collections" : `/account/${view === "order" ? "orders" : view}`);
  cacheTag(`account-${user.id}`);
  if (view === "order") notFound();
  let content;
  if (view === "addresses") {
    const result = await client.from("saved_delivery_details").select("id,label,recipient_name,phone,address_line_1,address_line_2,city,region,postal_code").eq("user_id", user.id).order("created_at", { ascending: false }).limit(50);
    if (result.error) throw new Error("Saved addresses could not be loaded.");
    content = <SavedAddresses addresses={result.data as Address[]}/>;
  } else if (view === "orders") {
    content = <><h2>Order history</h2><p>Checkout is still being connected. Order history will become available when verified ordering is enabled.</p></>;
  } else {
    const result = await client.from("customer_profiles").select("full_name,phone").eq("user_id", user.id).maybeSingle();
    if (result.error) throw new Error("Your profile could not be loaded.");
    content = <><h2>Your profile</h2><p className="account-email">{user.email}</p><ProfileForm name={result.data?.full_name ?? ""} phone={result.data?.phone ?? ""}/></>;
  }
  return content;
}
