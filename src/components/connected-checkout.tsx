import { requireAccount } from "@/lib/supabase/session";
import { readEnvironment } from "@/lib/environment";
import { checkoutAvailable, isUuid, publicShippingPolicy, type CheckoutQuote } from "@/lib/checkout-rules";
import { CheckoutUnavailable } from "./checkout-unavailable";
import { CheckoutForm } from "./checkout-form";
import { orderStatus } from "@/lib/checkout-service";
import { notFound } from "next/navigation";

export async function ConnectedCheckout({ resumeId }: { resumeId?: string }) {
  const { user, client } = await requireAccount(resumeId && isUuid(resumeId) ? `/account/orders/${resumeId}` : "/checkout");
  if (!checkoutAvailable(readEnvironment()) && !resumeId) return <CheckoutUnavailable/>;
  const [profile, addresses] = await Promise.all([client.from("customer_profiles").select("full_name,phone").eq("user_id", user.id).maybeSingle(), client.from("saved_delivery_details").select("id,label,recipient_name,phone,address_line_1,address_line_2,city,region,postal_code,country_code").eq("user_id", user.id).order("created_at", { ascending: false }).limit(50)]);
  if (profile.error || addresses.error) throw new Error("Your delivery details could not be loaded.");
  let resume;
  if (resumeId) {
    if (!isUuid(resumeId)) notFound();
    const result = await client.from("orders").select("*").eq("id", resumeId).eq("user_id", user.id).maybeSingle();
    if (result.error) throw new Error("Your checkout could not be loaded.");
    if (!result.data) notFound();
    resume = { order: orderStatus(result.data), quote: result.data.quote_snapshot as unknown as CheckoutQuote };
  }
  return <CheckoutForm email={user.email ?? ""} paymentMode={resume?.order.paymentMode ?? readEnvironment().payment} profile={profile.data} addresses={addresses.data} resume={resume} shippingPolicy={publicShippingPolicy()}/>;
}
