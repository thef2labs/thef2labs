export const brand = {
  name: "F2 Labs",
  ownerName: "Shrinivas Enterprises",
  description: "Considered objects. Extraordinary setups. Explore 3D-printed accessories for gaming, home, and everyday life.",
  email: "",
  phone: "+91 79759 83253",
  phoneHref: "tel:+917975983253",
  address: "",
  socialUrl: "https://www.instagram.com/thef2labs.in/",
  socialHandle: "@thef2labs.in",
} as const;

export const navigation = [
  { href: "/collections", label: "Collections" },
  { href: "/bulk-order", label: "Bulk Order" },
  { href: "/about", label: "About" },
  { href: "/blog", label: "Blog" },
  { href: "/contact", label: "Contact Us" },
] as const;

export type StorefrontMode = "fixture" | "connected";
