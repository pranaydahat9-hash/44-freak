import { palette } from "./theme";

// Core 5 tabs for the phone tab bar (native + mobile web).
export const tabs = [
  { name: "index", title: "Today", sf: { default: "bolt", selected: "bolt.fill" }, md: "bolt" },
  {
    name: "fleet",
    title: "Fleet",
    sf: { default: "car", selected: "car.fill" },
    md: "directions_car",
  },
  {
    name: "orders",
    title: "Deliveries",
    sf: { default: "shippingbox", selected: "shippingbox.fill" },
    md: "inventory_2",
  },
  { name: "map", title: "Map", sf: { default: "map", selected: "map.fill" }, md: "map" },
  {
    name: "plan",
    title: "Optimizer",
    sf: { default: "sparkles", selected: "sparkles" },
    md: "auto_awesome",
  },
] as const;

// Extended web navigation sections shown in the desktop/tablet sidebar.
export const webNavItems = [
  { name: "index", href: "/", title: "Dashboard", md: "bolt" },
  { name: "fleet", href: "/fleet", title: "Fleet", md: "directions_car" },
  { name: "orders", href: "/orders", title: "Deliveries", md: "inventory_2" },
  { name: "map", href: "/map", title: "Fleet Map", md: "map" },
  { name: "plan", href: "/plan", title: "AI Optimizer", md: "auto_awesome" },
  { name: "analytics", href: "/analytics", title: "Battery Analytics", md: "battery_charging_full" },
  { name: "reports", href: "/reports", title: "Reports & CSV", md: "analytics" },
] as const;

export const accent = palette.light.primary;
export const accentDark = palette.dark.primary;
export const accentTint = "#cfe9dc";
