import type { Role } from "@/lib/auth/session";

// Main navigation. Pages that are not built yet show a "coming soon" stub.
const allNavLinks = [
  { href: "/shop", label: "Shop" },
  { href: "/cart", label: "Cart" },
  { href: "/track", label: "Track My Order" },
  { href: "/#how-it-works", label: "How It Works" },
  { href: "/staff", label: "Staff" },
] as const;

export type NavLink = (typeof allNavLinks)[number];

/** Customer-only pages are hidden from staff navigation. */
export function getNavLinks(role?: Role): readonly NavLink[] {
  if (role === "EMPLOYEE" || role === "MANAGER") {
    return allNavLinks.filter((link) => link.href !== "/cart" && link.href !== "/track");
  }
  if (role === "VEHICLE") return allNavLinks.filter((link) => link.href === "/staff");
  return allNavLinks;
}

// Kept for callers that render the signed-out navigation.
export const navLinks = allNavLinks;

export const authLinks = {
  login: "/login",
  register: "/register",
} as const;
