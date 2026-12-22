import { useState } from 'react';
import {
  ArrowRight,
  Calendar,
  ExternalLink,
  MapPin,
  Phone,
  Utensils,
  UtensilsCrossed,
} from 'lucide-react';
import { RESTAURANT_CONFIG } from '../config/restaurant';
import type { SiteSettingsConfig } from '../utils/analytics';
import {
  buildDirectionsHref,
  formatTelHref,
  resolveExternalAction,
} from '../utils/menu';

interface HeroSectionProps {
  settings?: SiteSettingsConfig;
  onOpenOrderPlaceholder: () => void;
  onOpenBooking: () => void;
}

export function HeroSection({
  settings,
  onOpenOrderPlaceholder,
  onOpenBooking,
}: HeroSectionProps) {
  const [videoError, setVideoError] = useState(false);
  const name = settings?.name ?? RESTAURANT_CONFIG.name;
  const type = settings?.type ?? RESTAURANT_CONFIG.type;
  const shortLocation = settings?.shortLocation ?? RESTAURANT_CONFIG.shortLocation;
  const address = settings?.address ?? RESTAURANT_CONFIG.address;
  const phoneDisplay = settings?.phoneDisplay ?? RESTAURANT_CONFIG.phoneDisplay;
  const priceRange = settings?.priceRange ?? RESTAURANT_CONFIG.priceRange;
  const openingHours = settings?.openingHours ?? RESTAURANT_CONFIG.openingHours;
  const orderingEnabled = settings?.orderingEnabled ?? true;
  const bookingEnabled = settings?.bookingEnabled ?? true;

  const orderAction = resolveExternalAction(
    settings?.orderOnlineUrl ?? RESTAURANT_CONFIG.orderOnlineUrl,
  );
  const telHref = formatTelHref(phoneDisplay);
  const directions = buildDirectionsHref(
    settings?.verifiedMapUrl ?? RESTAURANT_CONFIG.verifiedMapUrl,
    name,
    address,
  );

  return (
    <section
      id="top"
      className="border-b border-[#e4e0d8] bg-[#faf9f6] pt-8 pb-10 sm:pt-12 sm:pb-14 lg:pt-14 lg:pb-16"
    >
      <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 gap-8 lg:grid-cols-12 lg:items-stretch lg:gap-10">
          {/* Left column: Headline, supporting text, primary & secondary CTAs */}
          <div className="flex flex-col justify-center lg:col-span-6">
            <p className="text-sm font-medium text-[#57534e]">
              {type} <span aria-hidden="true">·</span> {shortLocation}
            </p>

            <h1 className="font-display mt-3 max-w-xl text-balance text-4xl font-semibold leading-[1.12] tracking-tight text-[#1c1917] sm:text-5xl">
              {name} in {shortLocation}
            </h1>

            <p className="mt-4 max-w-lg text-base leading-relaxed text-[#57534e] sm:text-lg">
              Browse the listed menu items, check location details on GT Rd near Bank of
              Baroda, or head straight to online ordering.
            </p>

            {/* Primary CTA + Clear Secondary Actions */}
            <div className="mt-7 flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-center">
              {orderAction.isConfigured && orderAction.href ? (
                <a
                  href={orderAction.href}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex min-h-[48px] items-center justify-center gap-2 rounded-lg bg-[#9a4306] px-6 py-3 text-base font-semibold text-white whitespace-nowrap shrink-0 hover:bg-[#7c3504] transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#9a4306]"
                >
                  <span>Order Online</span>
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </a>
              ) : (
                <button
                  type="button"
                  onClick={onOpenOrderPlaceholder}
                  disabled={!orderingEnabled}
                  className="inline-flex min-h-[48px] items-center justify-center gap-2 rounded-lg bg-[#9a4306] px-6 py-3 text-base font-semibold text-white whitespace-nowrap shrink-0 hover:bg-[#7c3504] disabled:opacity-50 transition-colors duration-150 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#9a4306]"
                >
                  <span>{orderingEnabled ? 'Order Online' : 'Ordering Paused'}</span>
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </button>
              )}

              <div className="grid grid-cols-2 gap-2.5 sm:flex sm:flex-wrap sm:items-center">
                <button
                  type="button"
                  onClick={onOpenBooking}
                  disabled={!bookingEnabled}
                  className="col-span-2 inline-flex min-h-[46px] items-center justify-center gap-2 rounded-lg border border-[#1c1917] bg-[#1c1917] px-4 py-2.5 text-sm font-semibold text-white whitespace-nowrap shrink-0 hover:bg-[#7c3504] hover:border-[#7c3504] disabled:opacity-50 transition-colors duration-150 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#9a4306]"
                >
                  <Calendar className="h-4 w-4" aria-hidden="true" />
                  <span>{bookingEnabled ? 'Book a Table' : 'Bookings Paused'}</span>
                </button>

                <a
                  href="#menu"
                  className="inline-flex min-h-[46px] items-center justify-center gap-2 rounded-lg border border-[#e4e0d8] bg-white px-4 py-2.5 text-sm font-semibold text-[#1c1917] whitespace-nowrap shrink-0 hover:bg-[#f3f1ec] transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#9a4306]"
                >
                  <UtensilsCrossed className="h-4 w-4 text-[#9a4306]" aria-hidden="true" />
                  <span>Open Menu</span>
                </a>

                <a
                  href={directions.href}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex min-h-[46px] items-center justify-center gap-1.5 rounded-lg border border-[#e4e0d8] bg-white px-4 py-2.5 text-sm font-semibold text-[#1c1917] whitespace-nowrap shrink-0 hover:bg-[#f3f1ec] transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#9a4306]"
                >
                  <MapPin className="h-4 w-4 text-[#9a4306]" aria-hidden="true" />
                  <span>Get Directions</span>
                  <ExternalLink className="h-3.5 w-3.5 text-[#57534e]" aria-hidden="true" />
                </a>
              </div>
            </div>

            {/* Direct mobile-friendly Call link */}
            <div className="mt-4 flex flex-col items-start gap-1 text-sm text-[#57534e]">
              <a
                href={telHref}
                className="inline-flex min-h-[44px] items-center gap-2 font-semibold text-[#1c1917] underline-offset-4 hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#9a4306] rounded"
              >
                <Phone className="h-4 w-4 text-[#9a4306]" aria-hidden="true" />
                <span className="tabular-nums">Call {phoneDisplay}</span>
              </a>
              <p className="text-xs text-[#57534e]">
                {orderAction.isConfigured
                  ? 'Online ordering open via external link'
                  : 'Order directly online for pickup, dine-in, or delivery'}
              </p>
            </div>
          </div>

          {/* Right column: Illustrative dining video */}
          <div className="lg:col-span-6 flex flex-col">
            <figure className="flex flex-1 flex-col overflow-hidden rounded-2xl border border-[#e4e0d8] bg-white">
              <div className="relative aspect-[16/10] w-full flex-1 overflow-hidden bg-[#f3f1ec] lg:aspect-auto lg:min-h-[360px]">
                {videoError ? (
                  <div
                    className="flex h-full w-full flex-col items-center justify-center gap-2 bg-[#f3f1ec] p-6 text-center text-[#57534e]"
                    role="img"
                    aria-label="Golden Crust — Illustrative Restaurant Video"
                  >
                    <Utensils className="h-7 w-7 text-[#9a4306]" aria-hidden="true" />
                    <span className="text-sm font-medium text-[#1c1917]">
                      Golden Crust — Illustrative Restaurant Video
                    </span>
                  </div>
                ) : (
                  <video
                    src={RESTAURANT_CONFIG.illustrativeVideos.heroTable}
                    autoPlay
                    loop
                    muted
                    playsInline
                    preload="auto"
                    aria-label="Illustrative dining video (not actual dishes or premises of Golden Crust)"
                    onError={() => setVideoError(true)}
                    className="h-full w-full object-cover"
                  />
                )}
              </div>
              <figcaption className="border-t border-[#e4e0d8] bg-white px-4 py-2.5 text-xs text-[#57534e]">
                Illustrative dining video (not actual dishes or premises){' '}
                <span aria-hidden="true">·</span> {RESTAURANT_CONFIG.placeholders.originalPhotos}
              </figcaption>
            </figure>
          </div>
        </div>

        {/* Full-width 4-column factual strip directly below the hero split */}
        <dl className="mt-8 grid grid-cols-1 gap-px overflow-hidden rounded-xl border border-[#e4e0d8] bg-[#e4e0d8] sm:grid-cols-2 lg:grid-cols-4">
          <div className="bg-white px-4 py-4">
            <dt className="text-xs font-medium text-[#57534e]">Listed Price Range</dt>
            <dd className="mt-1 text-sm font-semibold text-[#1c1917] tabular-nums">
              {priceRange}
            </dd>
          </div>
          <div className="bg-white px-4 py-4">
            <dt className="text-xs font-medium text-[#57534e]">Supplied Google Listing</dt>
            <dd className="mt-1 text-sm font-semibold text-[#1c1917] tabular-nums">
              {RESTAURANT_CONFIG.googleRating.score} from{' '}
              {RESTAURANT_CONFIG.googleRating.reviewCount} reviews
            </dd>
          </div>
          <div className="bg-white px-4 py-4">
            <dt className="text-xs font-medium text-[#57534e]">Location</dt>
            <dd className="mt-1 text-sm font-semibold text-[#1c1917]">
              GT Rd, near Bank of Baroda
            </dd>
          </div>
          <div className="bg-white px-4 py-4">
            <dt className="text-xs font-medium text-[#57534e]">Opening Hours</dt>
            <dd className="mt-1 text-sm font-medium text-[#57534e]">
              {openingHours ?? RESTAURANT_CONFIG.placeholders.openingHours}
            </dd>
          </div>
        </dl>
      </div>
    </section>
  );
}
