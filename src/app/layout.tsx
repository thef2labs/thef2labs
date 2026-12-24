import type { Metadata, Viewport } from "next";
import localFont from "next/font/local";
import "./globals.css";
import { readEnvironment } from "@/lib/environment";
import { brand } from "@/lib/config";

const sans = localFont({
  src: "./fonts/geist-latin.woff2",
  variable: "--font-f2-sans",
  weight: "100 900",
  display: "swap",
  fallback: ["Arial", "Helvetica", "sans-serif"],
});

export const viewport: Viewport = { colorScheme: "only light" };

export const metadata: Metadata = {
  title: {
    default: "F2 Labs | Objects for extraordinary setups",
    template: "%s | F2 Labs",
  },
  description:
    brand.description,
  robots: { index: false, follow: false },
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  readEnvironment();
  return (
    <html lang="en" className={sans.variable} data-scroll-behavior="smooth">
      <body>{children}</body>
    </html>
  );
}
