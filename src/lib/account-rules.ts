const text = (value: unknown, max: number) => typeof value === "string" && value.trim().length > 0 && value.trim().length <= max ? value.trim() : null;
export function validateAddress(body: Record<string, unknown>) {
  const value = {
    recipient_name: text(body.recipient_name, 120), phone: text(body.phone, 32),
    address_line_1: text(body.address_line_1, 200), address_line_2: typeof body.address_line_2 === "string" ? body.address_line_2.trim() : "",
    city: text(body.city, 100), region: text(body.region, 100), postal_code: text(body.postal_code, 6),
    label: text(body.label, 60) ?? "Home", country_code: "IN",
  };
  if (!value.recipient_name || !value.phone || !/^[6-9][0-9]{9}$/.test(value.phone) || !value.address_line_1 || value.address_line_2.length > 200 || !value.city || !value.region || !value.postal_code || !/^[1-9][0-9]{5}$/.test(value.postal_code)) throw new Error("Check the recipient, Indian mobile number, address, city, state and six-digit PIN code.");
  return { ...value, recipient_name: value.recipient_name, phone: value.phone, address_line_1: value.address_line_1, city: value.city, region: value.region, postal_code: value.postal_code };
}
