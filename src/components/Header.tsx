import { useEffect, useState } from 'react';
import {
  Calendar,
  ExternalLink,
  MapPin,
  Menu,
  Phone,
  ReceiptText,
  X,
} from 'lucide-react';
import { RESTAURANT_CONFIG } from '../config/restaurant';
import {
  buildDirectionsHref,
  formatTelHref,
  resolveExternalAction,
} from '../utils/menu';

interface HeaderProps {
  onOpenOrderPlaceholder: () => void;
  onOpenBooking: () => void;
  onOpenMyOrders: () => void;
  orderCount: number;
  hasActiveOrder: boolean;
}

const NAV_LINKS = [
  { label: 'Menu', href: '#menu' },
  { label: 'About', href: '#about' },
  { label: 'Find Us', href: '#find-us' },
  { label: 'Contact', href: '#contact' },
] as const;

export function Header({
  onOpenOrderPlaceholder,
  onOpenBooking,
  onOpenMyOrders,
  orderCount,
  hasActiveOrder,
}: HeaderProps) {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const orderAction = resolveExternalAction(RESTAURANT_CONFIG.orderOnlineUrl);
  const telHref = formatTelHref(RESTAURANT_CONFIG.phoneDisplay);
  const directions = buildDirectionsHref(
    RESTAURANT_CONFIG.verifiedMapUrl,
    RESTAURANT_CONFIG.name,
    RESTAURANT_CONFIG.address,
  );

  useEffect(() => {
    if (!mobileMenuOpen) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setMobileMenuOpen(false);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [mobileMenuOpen]);

  return (
    <header className="sticky top-0 z-40 border-b border-[#e4e0d8] bg-[#faf9f6]/95 backdrop-blur-md">
      <div className="mx-auto flex h-14 max-w-6xl items-center justify-between gap-8 px-4 sm:px-6 lg:px-8">
        {/* Zone 1: Single-line Brand wordmark (or supplied logo) */}
        <a
          href="#top"
          className="font-display text-xl font-semibold tracking-tight text-[#1c1917] whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#9a4306] rounded"
        >
          {RESTAURANT_CONFIG.logoUrl ? (
            <img
              src={RESTAURANT_CONFIG.logoUrl}
              alt={RESTAURANT_CONFIG.name}
              referrerPolicy="no-referrer"
              className="h-8 w-auto object-contain"
            />
          ) : (
            RESTAURANT_CONFIG.name
          )}
        </a>

        {/* Zone 2: 4 concise single-line navigation links */}
        <nav
          aria-label="Primary navigation"
          className="hidden md:flex items-center gap-7 text-sm font-medium text-[#57534e]"
        >
          {NAV_LINKS.map((item) => (
            <a
              key={item.href}
              href={item.href}
              className="whitespace-nowrap shrink-0 py-1 hover:text-[#1c1917] hover:underline underline-offset-4 transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#9a4306] rounded"
            >
              {item.label}
            </a>
          ))}
        </nav>

        {/* Zone 3: Primary actions (+ mobile menu trigger on small viewports) */}
        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={onOpenMyOrders}
            className="hidden sm:inline-flex min-h-[40px] items-center justify-center gap-1.5 rounded-lg border border-[#e4e0d8] bg-white px-3 py-2 text-sm font-semibold text-[#1c1917] whitespace-nowrap shrink-0 hover:bg-[#f3f1ec] transition-colors duration-150 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#9a4306]"
          >
            <ReceiptText className="h-4 w-4 text-[#9a4306]" aria-hidden="true" />
            <span>My Orders</span>
            {orderCount > 0 && (
              <span className="inline-flex items-center gap-1 rounded-full bg-[#fef3c7] px-1.5 py-0.5 text-[11px] font-bold text-[#9a4306] tabular-nums">
                {hasActiveOrder && (
                  <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-[#9a4306]" />
                )}
                {orderCount}
              </span>
            )}
          </button>

          <button
            type="button"
            onClick={onOpenBooking}
            className="hidden sm:inline-flex min-h-[40px] items-center justify-center gap-1.5 rounded-lg border border-[#e4e0d8] bg-white px-3.5 py-2 text-sm font-semibold text-[#1c1917] whitespace-nowrap shrink-0 hover:bg-[#f3f1ec] transition-colors duration-150 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#9a4306]"
          >
            <Calendar className="h-4 w-4 text-[#9a4306]" aria-hidden="true" />
            <span>Book Table</span>
          </button>

          {orderAction.isConfigured && orderAction.href ? (
            <a
              href={orderAction.href}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex min-h-[40px] items-center justify-center rounded-lg bg-[#9a4306] px-4 py-2 text-sm font-semibold text-white whitespace-nowrap shrink-0 hover:bg-[#7c3504] transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#9a4306]"
            >
              Order Online
            </a>
          ) : (
            <button
              type="button"
              onClick={onOpenOrderPlaceholder}
              className="inline-flex min-h-[40px] items-center justify-center rounded-lg bg-[#9a4306] px-4 py-2 text-sm font-semibold text-white whitespace-nowrap shrink-0 hover:bg-[#7c3504] transition-colors duration-150 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#9a4306]"
            >
              Order Online
            </button>
          )}

          <button
            type="button"
            onClick={() => setMobileMenuOpen((open) => !open)}
            aria-expanded={mobileMenuOpen}
            aria-controls="mobile-navigation-drawer"
            aria-label={mobileMenuOpen ? 'Close navigation menu' : 'Open navigation menu'}
            className="inline-flex md:hidden min-h-[44px] min-w-[44px] items-center justify-center rounded-lg border border-[#e4e0d8] bg-white text-[#1c1917] hover:bg-[#f3f1ec] transition-colors duration-150 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#9a4306]"
          >
            {mobileMenuOpen ? (
              <X className="h-5 w-5" aria-hidden="true" />
            ) : (
              <Menu className="h-5 w-5" aria-hidden="true" />
            )}
          </button>
        </div>
      </div>

      {/* Mobile Navigation Drawer */}
      {mobileMenuOpen && (
        <div
          id="mobile-navigation-drawer"
          className="md:hidden border-t border-[#e4e0d8] bg-[#faf9f6] px-4 py-4"
        >
          <nav aria-label="Mobile navigation" className="flex flex-col gap-1">
            {NAV_LINKS.map((item) => (
              <a
                key={item.href}
                href={item.href}
                onClick={() => setMobileMenuOpen(false)}
                className="flex min-h-[44px] items-center rounded-lg px-3 text-base font-medium text-[#1c1917] hover:bg-[#f3f1ec] transition-colors duration-150"
              >
                {item.label}
              </a>
            ))}
          </nav>

          <div className="mt-4 grid grid-cols-2 gap-2.5 border-t border-[#e4e0d8] pt-4">
            <button
              type="button"
              onClick={() => {
                setMobileMenuOpen(false);
                onOpenMyOrders();
              }}
              className="inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-lg border border-[#e4e0d8] bg-white px-3 py-2 text-sm font-semibold text-[#1c1917] whitespace-nowrap hover:bg-[#f3f1ec] transition-colors duration-150 cursor-pointer"
            >
              <ReceiptText className="h-4 w-4 text-[#9a4306]" aria-hidden="true" />
              <span>My Orders{orderCount > 0 ? ` (${orderCount})` : ''}</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setMobileMenuOpen(false);
                onOpenBooking();
              }}
              className="inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-lg border border-[#9a4306]/30 bg-white px-3 py-2 text-sm font-semibold text-[#1c1917] whitespace-nowrap hover:bg-[#f3f1ec] transition-colors duration-150 cursor-pointer"
            >
              <Calendar className="h-4 w-4 text-[#9a4306]" aria-hidden="true" />
              <span>Book a Table</span>
            </button>
          </div>

          <div className="mt-2.5 grid grid-cols-2 gap-2.5">
            <a
              href={telHref}
              onClick={() => setMobileMenuOpen(false)}
              className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-lg border border-[#e4e0d8] bg-white px-3 py-2 text-sm font-medium text-[#1c1917] whitespace-nowrap hover:bg-[#f3f1ec] transition-colors duration-150"
            >
              <Phone className="h-4 w-4 text-[#9a4306]" aria-hidden="true" />
              <span>Call Now</span>
            </a>
            <a
              href={directions.href}
              target="_blank"
              rel="noopener noreferrer"
              onClick={() => setMobileMenuOpen(false)}
              className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-lg border border-[#e4e0d8] bg-white px-3 py-2 text-sm font-medium text-[#1c1917] whitespace-nowrap hover:bg-[#f3f1ec] transition-colors duration-150"
            >
              <MapPin className="h-4 w-4 text-[#9a4306]" aria-hidden="true" />
              <span>Directions</span>
              <ExternalLink className="h-3.5 w-3.5 text-[#57534e]" aria-hidden="true" />
            </a>
          </div>
        </div>
      )}
    </header>
  );
}
