import type { LucideIcon } from 'lucide-react';
import {
  BriefcaseBusiness,
  Car,
  ChartNoAxesCombined,
  Gamepad2,
  HeartPulse,
  House,
  Package,
  ShoppingBasket,
} from 'lucide-react';
import { cn } from '@/lib/utils';

export const CATEGORY_ICON_KEYS = [
  'briefcase',
  'investments',
  'food',
  'transport',
  'health',
  'leisure',
  'home',
  'other',
] as const;
export type CategoryIconKey = (typeof CATEGORY_ICON_KEYS)[number];

const ICONS: Record<CategoryIconKey, LucideIcon> = {
  briefcase: BriefcaseBusiness,
  investments: ChartNoAxesCombined,
  food: ShoppingBasket,
  transport: Car,
  health: HeartPulse,
  leisure: Gamepad2,
  home: House,
  other: Package,
};

// Existing installations may still contain the original emoji values.
const LEGACY_ICON_KEYS: Record<string, CategoryIconKey> = {
  '💼': 'briefcase',
  '📈': 'investments',
  '🍔': 'food',
  '🚗': 'transport',
  '🏥': 'health',
  '🎮': 'leisure',
  '🏠': 'home',
  '📦': 'other',
};

export function resolveCategoryIcon(icon: string | null): LucideIcon {
  const key = icon && (icon in ICONS ? (icon as CategoryIconKey) : LEGACY_ICON_KEYS[icon]);
  return key ? ICONS[key] : Package;
}

export function CategoryIcon({ icon, className }: { icon: string | null; className?: string }) {
  const Icon = resolveCategoryIcon(icon);
  return <Icon aria-hidden="true" className={cn('h-4 w-4', className)} />;
}
