import { useState } from 'react';
import { ArrowRight, ExternalLink, Search, Utensils, X } from 'lucide-react';
import { RESTAURANT_CONFIG } from '../config/restaurant';
import type { SiteMenuItemConfig } from '../utils/analytics';
import {
  filterMenuItems,
  getFeaturedMenuItems,
  resolveExternalAction,
} from '../utils/menu';
import { ResilientImage } from './ResilientImage';

interface MenuSectionProps {
  menuItems: SiteMenuItemConfig[];
  priceRange?: string;
  orderingEnabled?: boolean;
  showPrices?: boolean;
  onOpenOrderPlaceholder: (dishId?: string) => void;
  onOpenMenuLinkPlaceholder: () => void;
}

export function MenuSection({
  menuItems,
  priceRange = RESTAURANT_CONFIG.priceRange,
  orderingEnabled = true,
  showPrices = true,
  onOpenOrderPlaceholder,
  onOpenMenuLinkPlaceholder,
}: MenuSectionProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const featuredItems = getFeaturedMenuItems(menuItems);
  const filteredItems = filterMenuItems(menuItems, searchQuery);

  const orderAction = resolveExternalAction(RESTAURANT_CONFIG.orderOnlineUrl);
  const officialMenuAction = resolveExternalAction(RESTAURANT_CONFIG.officialMenuUrl);

  const renderOrderTrigger = (item: SiteMenuItemConfig, compact = false) => {
    if (item.available === false) {
      return (
        <span className="inline-flex min-h-[36px] items-center rounded-lg border border-[#e4e0d8] bg-[#f3f1ec] px-3 py-1.5 text-xs font-semibold text-[#57534e] whitespace-nowrap shrink-0">
          Unavailable
        </span>
      );
    }

    if (!orderingEnabled) {
      return (
        <span className="inline-flex min-h-[36px] items-center rounded-lg border border-[#e4e0d8] bg-[#f3f1ec] px-3 py-1.5 text-xs font-semibold text-[#57534e] whitespace-nowrap shrink-0">
          Orders paused
        </span>
      );
    }

    const label = compact ? 'Order' : 'Order Online';
    const baseClasses = compact
      ? 'inline-flex min-h-[40px] items-center justify-center gap-1.5 rounded-lg border border-[#e4e0d8] bg-[#faf9f6] px-3.5 py-2 text-xs font-semibold text-[#1c1917] whitespace-nowrap shrink-0 hover:border-[#9a4306] hover:bg-[#f3f1ec] transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#9a4306]'
      : 'inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-lg bg-[#1c1917] px-4 py-2 text-sm font-semibold text-white whitespace-nowrap shrink-0 hover:bg-[#9a4306] transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#9a4306]';

    if (orderAction.isConfigured && orderAction.href) {
      return (
        <a
          href={orderAction.href}
          target="_blank"
          rel="noopener noreferrer"
          aria-label={`Order ${item.name} online`}
          className={baseClasses}
        >
          <span>{label}</span>
          <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
        </a>
      );
    }

    return (
      <button
        type="button"
        onClick={() => onOpenOrderPlaceholder(item.id)}
        aria-label={`Order ${item.name} online`}
        className={`${baseClasses} cursor-pointer`}
      >
        <span>{label}</span>
        <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
      </button>
    );
  };

  return (
    <section id="menu" className="border-b border-[#e4e0d8] bg-white py-12 sm:py-16">
      <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
        {/* Section Header */}
        <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <p className="text-sm font-medium text-[#9a4306]">Menu Highlights</p>
            <h2 className="font-display mt-1 text-3xl font-semibold tracking-tight text-[#1c1917] sm:text-4xl">
              Listed dishes
            </h2>
            <p className="mt-2 max-w-2xl text-sm leading-relaxed text-[#57534e] sm:text-base">
              Items shown below come from the supplied restaurant listing with standard
              market rates applied. Descriptions and official food photos are illustrative
              until confirmed.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3 shrink-0">
            {officialMenuAction.isConfigured && officialMenuAction.href ? (
              <a
                href={officialMenuAction.href}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-lg border border-[#e4e0d8] bg-[#faf9f6] px-4 py-2.5 text-sm font-semibold text-[#1c1917] whitespace-nowrap shrink-0 hover:bg-[#f3f1ec] transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#9a4306]"
              >
                <span>View Full Menu</span>
                <ExternalLink className="h-4 w-4 text-[#57534e]" aria-hidden="true" />
              </a>
            ) : (
              <a
                href="#full-menu"
                className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-lg border border-[#e4e0d8] bg-[#faf9f6] px-4 py-2.5 text-sm font-semibold text-[#1c1917] whitespace-nowrap shrink-0 hover:bg-[#f3f1ec] transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#9a4306]"
              >
                <span>View Full Menu</span>
                <ArrowRight className="h-4 w-4 text-[#9a4306]" aria-hidden="true" />
              </a>
            )}
          </div>
        </div>

        {/* Highlights Grid: 5 photographed featured dishes + 1 balanced official menu summary card */}
        <div className="mt-8 grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {featuredItems.map((item) => (
            <article
              key={item.id}
              className="flex flex-col overflow-hidden rounded-2xl border border-[#e4e0d8] bg-[#faf9f6] transition-transform duration-150 hover:-translate-y-0.5"
            >
              <div className="relative aspect-[4/3] w-full overflow-hidden bg-[#f3f1ec]">
                <ResilientImage
                  src={item.illustrativeImageUrl}
                  alt={
                    item.illustrativeImageAlt ??
                    `Illustrative dish photograph for ${item.name}`
                  }
                  fallbackLabel={item.name}
                  className="h-full w-full object-cover"
                />
              </div>

              <div className="flex flex-1 flex-col justify-between p-5">
                <div>
                  <p className="text-xs text-[#57534e]">
                    Supplied listing <span aria-hidden="true">·</span> Illustrative photo
                  </p>
                  <h3 className="mt-1.5 text-lg font-semibold text-[#1c1917]">
                    {item.name}
                  </h3>
                  {item.description ? (
                    <p className="mt-1.5 text-sm leading-relaxed text-[#57534e]">
                      {item.description}
                    </p>
                  ) : (
                    <p className="mt-1.5 text-sm text-[#57534e]">
                      Description & price: pending official menu
                    </p>
                  )}
                </div>

                <div className="mt-5 flex items-center justify-between gap-3 border-t border-[#e4e0d8] pt-4">
                  <span className="text-sm font-semibold text-[#1c1917] tabular-nums">
                    {showPrices ? item.price ?? 'Price pending' : 'Market rate'}
                  </span>
                  {renderOrderTrigger(item)}
                </div>
              </div>
            </article>
          ))}

          {/* 6th Grid Cell: Balanced Typographic Official Menu Card */}
          <article className="flex flex-col justify-between rounded-2xl border border-[#e4e0d8] bg-[#f3f1ec] p-6">
            <div>
              <div className="inline-flex h-10 w-10 items-center justify-center rounded-xl bg-white border border-[#e4e0d8] text-[#9a4306]">
                <Utensils className="h-5 w-5" aria-hidden="true" />
              </div>
              <p className="mt-4 text-xs text-[#57534e]">
                Official menu &amp; prices <span aria-hidden="true">·</span>{' '}
                <span className="tabular-nums">{priceRange}</span>
              </p>
              <h3 className="font-display mt-1.5 text-xl font-semibold text-[#1c1917]">
                All {menuItems.length} listed dishes
              </h3>
              <p className="mt-2 text-sm leading-relaxed text-[#57534e]">
                Browse all {menuItems.length} dishes with current market rates below or
                connect an external official menu link.
              </p>
            </div>

            <div className="mt-6 flex flex-col gap-2">
              <a
                href="#full-menu"
                className="inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-lg bg-[#1c1917] px-4 py-2.5 text-sm font-semibold text-white whitespace-nowrap hover:bg-[#9a4306] transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#9a4306]"
              >
                <span>Browse All {menuItems.length} Items</span>
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </a>
              <button
                type="button"
                onClick={onOpenMenuLinkPlaceholder}
                className="inline-flex min-h-[44px] w-full items-center justify-center gap-1.5 rounded-lg border border-[#e4e0d8] bg-white px-4 py-2.5 text-sm font-semibold text-[#1c1917] whitespace-nowrap hover:bg-[#faf9f6] transition-colors duration-150 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#9a4306]"
              >
                <span>Official Menu Link</span>
              </button>
              <p className="text-center text-xs text-[#57534e]">
                {RESTAURANT_CONFIG.placeholders.officialMenuUrl}
              </p>
            </div>
          </article>
        </div>

        {/* Full Listed Menu (All 11 Items, Searchable & Easy to Update) */}
        <div
          id="full-menu"
          className="mt-14 scroll-mt-20 rounded-2xl border border-[#e4e0d8] bg-[#faf9f6] p-5 sm:p-8"
        >
          <div className="flex flex-col gap-4 border-b border-[#e4e0d8] pb-6 sm:flex-row sm:items-end sm:justify-between">
            <div>
              <h3 className="font-display text-2xl font-semibold text-[#1c1917]">
                Full listed menu
              </h3>
              <p className="mt-1 text-sm text-[#57534e]">
                Showing {filteredItems.length} of {menuItems.length} supplied items{' '}
                <span aria-hidden="true">·</span> Market rates in INR
              </p>
            </div>

            {/* Accessible Search Control */}
            <div className="w-full sm:w-72">
              <label
                htmlFor="menu-search"
                className="block text-xs font-medium text-[#57534e] mb-1.5"
              >
                Filter listed dishes
              </label>
              <div className="relative flex items-center">
                <Search
                  className="pointer-events-none absolute left-3 h-4 w-4 text-[#57534e]"
                  aria-hidden="true"
                />
                <input
                  id="menu-search"
                  type="text"
                  inputMode="search"
                  value={searchQuery}
                  onChange={(event) => setSearchQuery(event.target.value)}
                  placeholder="Search dish name..."
                  className="min-h-[44px] w-full rounded-lg border border-[#e4e0d8] bg-white pl-9 pr-10 py-2 text-sm text-[#1c1917] placeholder:text-[#57534e]/70 focus:border-[#9a4306] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#9a4306]/25"
                />
                {searchQuery && (
                  <button
                    type="button"
                    onClick={() => setSearchQuery('')}
                    aria-label="Clear menu filter"
                    className="absolute right-1.5 inline-flex h-8 w-8 items-center justify-center rounded-md text-[#57534e] hover:bg-[#f3f1ec] hover:text-[#1c1917] cursor-pointer"
                  >
                    <X className="h-4 w-4" aria-hidden="true" />
                  </button>
                )}
              </div>
            </div>
          </div>

          {filteredItems.length === 0 ? (
            <div className="py-10 text-center">
              <p className="text-base font-medium text-[#1c1917]">
                No listed dish matches &ldquo;{searchQuery.trim()}&rdquo;.
              </p>
              <p className="mt-1 text-sm text-[#57534e]">
                Clear the search to see all {menuItems.length} supplied items.
              </p>
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                className="mt-4 inline-flex min-h-[44px] items-center justify-center rounded-lg border border-[#e4e0d8] bg-white px-4 py-2 text-sm font-semibold text-[#1c1917] hover:bg-[#f3f1ec] transition-colors duration-150 cursor-pointer"
              >
                Clear search
              </button>
            </div>
          ) : (
            <ul
              data-testid="full-menu-list"
              className="mt-6 grid grid-cols-1 gap-3 md:grid-cols-2"
            >
              {filteredItems.map((item, idx) => (
                <li
                  key={item.id}
                  className="flex items-center justify-between gap-4 rounded-xl border border-[#e4e0d8] bg-white px-4 py-3.5"
                >
                  <div className="min-w-0">
                    <div className="flex items-baseline gap-2.5">
                      <span className="text-xs font-medium text-[#57534e] tabular-nums">
                        {String(idx + 1).padStart(2, '0')}.
                      </span>
                      <h4 className="text-base font-semibold text-[#1c1917] truncate">
                        {item.name}
                      </h4>
                    </div>
                    <p className="mt-0.5 pl-6 text-xs text-[#57534e]">
                      {showPrices ? (
                        item.price ? (
                          <span className="font-semibold text-[#1c1917] tabular-nums">
                            {item.price}
                          </span>
                        ) : (
                          'Price pending official menu'
                        )
                      ) : (
                        'Ask staff for current rate'
                      )}
                      {item.description ? ` · ${item.description}` : ''}
                    </p>
                  </div>

                  {renderOrderTrigger(item, true)}
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </section>
  );
}
