import {
  Coffee,
  Utensils,
  Home,
  Bus,
  BookOpen,
  ShoppingBag,
  Smartphone,
  PartyPopper,
  HeartPulse,
  MoreHorizontal,
  type LucideIcon,
} from "lucide-react";

export interface ExpenseCategory {
  name: string;
  icon: LucideIcon;
}

export const EXPENSE_CATEGORIES: ExpenseCategory[] = [
  { name: "Canteen & Chai", icon: Coffee },
  { name: "Food Delivery & Eating Out", icon: Utensils },
  { name: "Mess / Hostel / Rent", icon: Home },
  { name: "Auto / Bus / Metro", icon: Bus },
  { name: "Printouts & Academics", icon: BookOpen },
  { name: "Groceries & Essentials", icon: ShoppingBag },
  { name: "Recharges & Subs", icon: Smartphone },
  { name: "Outings & Gifts", icon: PartyPopper },
  { name: "Health & Medical", icon: HeartPulse },
  { name: "Other", icon: MoreHorizontal },
];

export const DEFAULT_CATEGORY = EXPENSE_CATEGORIES[0].name;

export function getCategoryIcon(categoryName: string): LucideIcon {
  const match = EXPENSE_CATEGORIES.find((c) => c.name === categoryName);
  return match ? match.icon : MoreHorizontal;
}
