import { useState } from 'react';
import { Calendar, Check, Clock, Copy, ExternalLink, MapPin, Phone } from 'lucide-react';
import { RESTAURANT_CONFIG } from '../config/restaurant';
import type { SiteSettingsConfig } from '../utils/analytics';
import {
  buildDirectionsHref,
  formatTelHref,
  resolveExternalAction,
} from '../utils/menu';

interface VisitContactSectionProps {
  settings?: SiteSettingsConfig;
  onOpenOrderPlaceholder: () => void;
  onOpenBooking: () => void;
}

export function VisitContactSection({
  settings,
  onOpenOrderPlaceholder,
  onOpenBooking,
}: VisitContactSectionProps) {
  const [copied, setCopied] = useState(false);

  const name = settings?.name ?? RESTAURANT_CONFIG.name;
  const address = settings?.address ?? RESTAURANT_CONFIG.address;
  const phoneDisplay = settings?.phoneDisplay ?? RESTAURANT_CONFIG.phoneDisplay;
  const priceRange = settings?.priceRange ?? RESTAURANT_CONFIG.priceRange;
  const openingHours = settings?.openingHours ?? RESTAURANT_CONFIG.openingHours;
  const orderingEnabled = settings?.orderingEnabled ?? true;
  const bookingEnabled = settings?.bookingEnabled ?? true;

  const telHref = formatTelHref(phoneDisplay);
  const directions = buildDirectionsHref(
    settings?.verifiedMapUrl ?? RESTAURANT_CONFIG.verifiedMapUrl,
    name,
    address,
  );
  const orderAction = resolveExternalAction(
    settings?.orderOnlineUrl ?? RESTAURANT_CONFIG.orderOnlineUrl,
  );

  const handleCopyAddress = async () => {
    try {
      await navigator.clipboard.writeText(address);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2500);
    } catch {
      setCopied(false);
    }
  };

  return (
    <section id="find-us" className="border-b border-[#e4e0d8] bg-white py-12 sm:py-16">
      <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 gap-8 lg:grid-cols-12 lg:items-stretch lg:gap-10">
          {/* Left: Address, Hours, Directions */}
          <div className="flex flex-col justify-between rounded-2xl border border-[#e4e0d8] bg-[#faf9f6] p-6 sm:p-8 lg:col-span-7">
            <div>
              <p className="text-sm font-medium text-[#9a4306]">Visit &amp; Directions</p>
              <h2 className="font-display mt-1 text-3xl font-semibold tracking-tight text-[#1c1917]">
                Find {name}
              </h2>

              <div className="mt-6 space-y-5">
                <div className="flex items-start gap-3.5">
                  <MapPin
                    className="mt-0.5 h-5 w-5 shrink-0 text-[#9a4306]"
                    aria-hidden="true"
                  />
                  <div>
                    <h3 className="text-sm font-semibold text-[#1c1917]">Address</h3>
                    <p className="mt-1 text-base leading-relaxed text-[#57534e]">
                      {address}
                    </p>
                  </div>
                </div>

                <div className="flex items-start gap-3.5 border-t border-[#e4e0d8] pt-5">
                  <Clock
                    className="mt-0.5 h-5 w-5 shrink-0 text-[#9a4306]"
                    aria-hidden="true"
                  />
                  <div>
                    <h3 className="text-sm font-semibold text-[#1c1917]">Opening Hours</h3>
                    <p className="mt-1 text-sm text-[#57534e]">
                      {openingHours ?? RESTAURANT_CONFIG.placeholders.openingHours}
                    </p>
                  </div>
                </div>
              </div>
            </div>

            <div className="mt-8 border-t border-[#e4e0d8] pt-6">
              <div className="flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-center">
                <a
                  href={directions.href}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex min-h-[46px] items-center justify-center gap-2 rounded-lg bg-[#1c1917] px-5 py-2.5 text-sm font-semibold text-white whitespace-nowrap shrink-0 hover:bg-[#9a4306] transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#9a4306]"
                >
                  <MapPin className="h-4 w-4" aria-hidden="true" />
                  <span>Get Directions</span>
                  <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                </a>

                <button
                  type="button"
                  onClick={handleCopyAddress}
                  className="inline-flex min-h-[46px] items-center justify-center gap-2 rounded-lg border border-[#e4e0d8] bg-white px-4 py-2.5 text-sm font-semibold text-[#1c1917] whitespace-nowrap shrink-0 hover:bg-[#f3f1ec] transition-colors duration-150 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#9a4306]"
                >
                  {copied ? (
                    <>
                      <Check className="h-4 w-4 text-[#9a4306]" aria-hidden="true" />
                      <span>Address copied</span>
                    </>
                  ) : (
                    <>
                      <Copy className="h-4 w-4 text-[#57534e]" aria-hidden="true" />
                      <span>Copy Address</span>
                    </>
                  )}
                </button>
              </div>

              {!directions.isVerified && (
                <p className="mt-3 text-xs text-[#57534e]">
                  Opens address search on Google Maps <span aria-hidden="true">·</span>{' '}
                  {RESTAURANT_CONFIG.placeholders.verifiedMapUrl}
                </p>
              )}
            </div>
          </div>

          {/* Right: Contact & Call + Online Order */}
          <div
            id="contact"
            className="flex flex-col justify-between rounded-2xl border border-[#e4e0d8] bg-[#f3f1ec] p-6 sm:p-8 lg:col-span-5 scroll-mt-20"
          >
            <div>
              <p className="text-sm font-medium text-[#9a4306]">Contact</p>
              <h2 className="font-display mt-1 text-3xl font-semibold tracking-tight text-[#1c1917]">
                Call or order online
              </h2>

              <dl className="mt-6 divide-y divide-[#e4e0d8] border-y border-[#e4e0d8]">
                <div className="py-4">
                  <dt className="text-xs font-medium text-[#57534e]">Telephone</dt>
                  <dd className="mt-1">
                    <a
                      href={telHref}
                      className="inline-flex items-center gap-2 text-xl font-semibold text-[#1c1917] tabular-nums hover:text-[#9a4306] transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#9a4306] rounded"
                    >
                      {phoneDisplay}
                    </a>
                    <p className="mt-1 text-xs text-[#57534e]">
                      Tap below on mobile to call {name} directly.
                    </p>
                  </dd>
                </div>

                <div className="py-4">
                  <dt className="text-xs font-medium text-[#57534e]">Listed Price Range</dt>
                  <dd className="mt-1 text-base font-semibold text-[#1c1917] tabular-nums">
                    {priceRange}
                  </dd>
                </div>
              </dl>
            </div>

            <div className="mt-8 flex flex-col gap-3">
              <button
                type="button"
                onClick={onOpenBooking}
                disabled={!bookingEnabled}
                className="inline-flex min-h-[48px] w-full items-center justify-center gap-2 rounded-lg bg-[#1c1917] px-5 py-3 text-base font-semibold text-white hover:bg-[#7c3504] disabled:opacity-50 transition-colors duration-150 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#9a4306]"
              >
                <Calendar className="h-4 w-4" aria-hidden="true" />
                <span>{bookingEnabled ? 'Book a Table' : 'Bookings Paused'}</span>
              </button>

              {orderAction.isConfigured && orderAction.href ? (
                <a
                  href={orderAction.href}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex min-h-[48px] w-full items-center justify-center gap-2 rounded-lg bg-[#9a4306] px-5 py-3 text-base font-semibold text-white hover:bg-[#7c3504] transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#9a4306]"
                >
                  <span>Order Online</span>
                  <ExternalLink className="h-4 w-4" aria-hidden="true" />
                </a>
              ) : (
                <button
                  type="button"
                  onClick={onOpenOrderPlaceholder}
                  disabled={!orderingEnabled}
                  className="inline-flex min-h-[48px] w-full items-center justify-center gap-2 rounded-lg bg-[#9a4306] px-5 py-3 text-base font-semibold text-white hover:bg-[#7c3504] disabled:opacity-50 transition-colors duration-150 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#9a4306]"
                >
                  <span>{orderingEnabled ? 'Order Online' : 'Ordering Paused'}</span>
                </button>
              )}

              <a
                href={telHref}
                className="inline-flex min-h-[46px] w-full items-center justify-center gap-2 rounded-lg border border-[#e4e0d8] bg-white px-5 py-2.5 text-sm font-semibold text-[#1c1917] hover:bg-[#faf9f6] transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#9a4306]"
              >
                <Phone className="h-4 w-4 text-[#9a4306]" aria-hidden="true" />
                <span className="tabular-nums">Call {phoneDisplay}</span>
              </a>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
