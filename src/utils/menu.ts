import type { MenuItem } from '../data/menu';

export interface ExternalActionResolution {
  isConfigured: boolean;
  href: string | null;
}

export interface DirectionsResolution {
  href: string;
  isVerified: boolean;
}

export function filterMenuItems<T extends MenuItem>(items: T[], query: string): T[] {
  const normalized = query.trim().toLowerCase();
  if (!normalized) {
    return items;
  }
  return items.filter((item) => item.name.toLowerCase().includes(normalized));
}

export function getFeaturedMenuItems<T extends MenuItem>(items: T[]): T[] {
  return items.filter((item) => item.featured);
}

export function formatTelHref(phoneDisplay: string): string {
  const cleaned = phoneDisplay.replace(/[^\d+]/g, '');
  return `tel:${cleaned}`;
}

export function resolveExternalAction(url: string | null): ExternalActionResolution {
  const trimmed = url?.trim() ?? '';
  if (!trimmed) {
    return { isConfigured: false, href: null };
  }
  return { isConfigured: true, href: trimmed };
}

export function buildDirectionsHref(
  verifiedMapUrl: string | null,
  restaurantName: string,
  address: string,
): DirectionsResolution {
  const trimmed = verifiedMapUrl?.trim() ?? '';
  if (trimmed) {
    return { href: trimmed, isVerified: true };
  }
  const encodedQuery = encodeURIComponent(`${restaurantName}, ${address}`);
  return {
    href: `https://www.google.com/maps/search/?api=1&query=${encodedQuery}`,
    isVerified: false,
  };
}

export function parsePriceInr(price: string | null | undefined): number {
  if (!price) return 0;
  const numeric = Number(price.replace(/[^\d.]/g, ''));
  return Number.isFinite(numeric) ? numeric : 0;
}

export function formatInr(amount: number): string {
  return `₹${Math.round(amount).toLocaleString('en-IN')}`;
}
