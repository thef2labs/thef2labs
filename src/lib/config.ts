export const brand = {
  name: "F2 Labs",
  description: "Considered objects. Extraordinary setups. Explore 3D-printed accessories for gaming, home, and everyday life.",
  email: "",
  phone: "",
  address: "",
  socialUrl: "",
} as const;

export const navigation = [
  { href: "/collections", label: "Collections" },
  { href: "/bulk-order", label: "Bulk Order" },
  { href: "/about", label: "About" },
  { href: "/blog", label: "Blog" },
  { href: "/contact", label: "Contact Us" },
] as const;

export type StorefrontMode = "fixture" | "connected";
