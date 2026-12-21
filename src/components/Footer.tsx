import { ExternalLink, Lock, MapPin, Phone, ShieldCheck } from 'lucide-react';
import { RESTAURANT_CONFIG } from '../config/restaurant';
import {
  buildDirectionsHref,
  formatTelHref,
  resolveExternalAction,
} from '../utils/menu';

interface FooterProps {
  onOpenOrderPlaceholder: () => void;
  onOpenBooking: () => void;
  onOpenMyOrders: () => void;
  onOpenAdmin: () => void;
  onOpenSuperAdmin: () => void;
}

export function Footer({
  onOpenOrderPlaceholder,
  onOpenBooking,
  onOpenMyOrders,
  onOpenAdmin,
  onOpenSuperAdmin,
}: FooterProps) {
  const telHref = formatTelHref(RESTAURANT_CONFIG.phoneDisplay);
  const directions = buildDirectionsHref(
    RESTAURANT_CONFIG.verifiedMapUrl,
    RESTAURANT_CONFIG.name,
    RESTAURANT_CONFIG.address,
  );
  const orderAction = resolveExternalAction(RESTAURANT_CONFIG.orderOnlineUrl);

  return (
    <footer className="bg-[#1c1917] text-[#faf9f6] py-12">
      <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 gap-8 md:grid-cols-12">
          {/* Restaurant Identity & Address */}
          <div className="md:col-span-5">
            <p className="font-display text-2xl font-semibold text-white">
              {RESTAURANT_CONFIG.name}
            </p>
            <p className="mt-3 max-w-sm text-sm leading-relaxed text-[#d6d3d1]">
              {RESTAURANT_CONFIG.address}
            </p>
            <a
              href={telHref}
              className="mt-3 inline-flex min-h-[44px] items-center gap-2 text-sm font-semibold text-white tabular-nums hover:underline underline-offset-4"
            >
              <Phone className="h-4 w-4 text-[#f59e0b]" aria-hidden="true" />
              <span>{RESTAURANT_CONFIG.phoneDisplay}</span>
            </a>
          </div>

          {/* Key Links */}
          <div className="md:col-span-4">
            <h2 className="text-sm font-semibold text-white">Quick Links</h2>
            <ul className="mt-3 space-y-2 text-sm text-[#d6d3d1]">
              <li>
                <a
                  href="#menu"
                  className="inline-flex min-h-[36px] items-center hover:text-white hover:underline underline-offset-4"
                >
                  Menu
                </a>
              </li>
              <li>
                <a
                  href={directions.href}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex min-h-[36px] items-center gap-1.5 hover:text-white hover:underline underline-offset-4"
                >
                  <MapPin className="h-3.5 w-3.5 text-[#f59e0b]" aria-hidden="true" />
                  <span>Get Directions</span>
                  <ExternalLink className="h-3 w-3" aria-hidden="true" />
                </a>
              </li>
              <li>
                {orderAction.isConfigured && orderAction.href ? (
                  <a
                    href={orderAction.href}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex min-h-[36px] items-center gap-1.5 font-semibold text-[#fbbf24] hover:text-white hover:underline underline-offset-4"
                  >
                    <span>Order Online</span>
                    <ExternalLink className="h-3 w-3" aria-hidden="true" />
                  </a>
                ) : (
                  <button
                    type="button"
                    onClick={onOpenOrderPlaceholder}
                    className="inline-flex min-h-[36px] items-center font-semibold text-[#fbbf24] hover:text-white hover:underline underline-offset-4 cursor-pointer"
                  >
                    Order Online
                  </button>
                )}
              </li>
              <li>
                <button
                  type="button"
                  onClick={onOpenMyOrders}
                  className="inline-flex min-h-[36px] items-center hover:text-white hover:underline underline-offset-4 cursor-pointer"
                >
                  My Orders &amp; History
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={onOpenBooking}
                  className="inline-flex min-h-[36px] items-center hover:text-white hover:underline underline-offset-4 cursor-pointer"
                >
                  Book a Table
                </button>
              </li>
              <li>
                <a
                  href="/1111"
                  onClick={(event) => {
                    event.preventDefault();
                    onOpenAdmin();
                  }}
                  className="inline-flex min-h-[36px] items-center gap-1.5 text-[#a8a29e] hover:text-white hover:underline underline-offset-4"
                >
                  <Lock className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Admin Panel</span>
                </a>
              </li>
              <li>
                <a
                  href="/super-admin"
                  onClick={(event) => {
                    event.preventDefault();
                    onOpenSuperAdmin();
                  }}
                  className="inline-flex min-h-[36px] items-center gap-1.5 text-[#a8a29e] hover:text-[#fbbf24] hover:underline underline-offset-4"
                >
                  <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Super Admin</span>
                </a>
              </li>
            </ul>
          </div>

          {/* Social Links (Only shown if supplied) */}
          <div className="md:col-span-3">
            <h2 className="text-sm font-semibold text-white">Social</h2>
            {RESTAURANT_CONFIG.socialLinks.length > 0 ? (
              <ul className="mt-3 space-y-2 text-sm text-[#d6d3d1]">
                {RESTAURANT_CONFIG.socialLinks.map((social) => (
                  <li key={social.label}>
                    <a
                      href={social.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex min-h-[36px] items-center gap-1.5 hover:text-white hover:underline underline-offset-4"
                    >
                      <span>{social.label}</span>
                      <ExternalLink className="h-3 w-3" aria-hidden="true" />
                    </a>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="mt-3 text-xs leading-relaxed text-[#a8a29e]">
                {RESTAURANT_CONFIG.placeholders.socialLinks}
              </p>
            )}
          </div>
        </div>

        <div className="mt-10 border-t border-[#44403c] pt-6 text-xs leading-relaxed text-[#a8a29e]">
          <p>
            Food photography shown on this page is illustrative builder-provided imagery
            and does not depict actual dishes or premises of {RESTAURANT_CONFIG.name}.
            Replace placeholders in configuration before publishing.
          </p>
        </div>
      </div>
    </footer>
  );
}
