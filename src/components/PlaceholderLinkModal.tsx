import { useEffect } from 'react';
import { MapPin, Phone, UtensilsCrossed, X } from 'lucide-react';
import { RESTAURANT_CONFIG } from '../config/restaurant';
import { buildDirectionsHref, formatTelHref } from '../utils/menu';

export type PlaceholderModalKind = 'order' | 'menu-link' | 'reviews' | null;

interface PlaceholderLinkModalProps {
  kind: PlaceholderModalKind;
  onClose: () => void;
}

const MODAL_CONTENT: Record<
  Exclude<PlaceholderModalKind, null>,
  {
    title: string;
    placeholderLabel: string;
    description: string;
    configField: string;
  }
> = {
  order: {
    title: 'Online ordering link pending',
    placeholderLabel: RESTAURANT_CONFIG.placeholders.orderOnlineUrl,
    description:
      'Golden Crust has not yet supplied its live online ordering URL. Visitors can call the restaurant directly or browse the listed menu below.',
    configField: 'orderOnlineUrl',
  },
  'menu-link': {
    title: 'Official menu link pending',
    placeholderLabel: RESTAURANT_CONFIG.placeholders.officialMenuUrl,
    description:
      'An external official menu URL with confirmed prices and descriptions has not yet been supplied. All 11 listed items are displayed on this page.',
    configField: 'officialMenuUrl',
  },
  reviews: {
    title: 'Google review listing link pending',
    placeholderLabel: RESTAURANT_CONFIG.placeholders.googleReviewsUrl,
    description: `The owner supplied a Google listing rating of ${RESTAURANT_CONFIG.googleRating.score} from ${RESTAURANT_CONFIG.googleRating.reviewCount} reviews. Add the direct Google review listing URL before publishing.`,
    configField: 'googleReviewsUrl',
  },
};

export function PlaceholderLinkModal({ kind, onClose }: PlaceholderLinkModalProps) {
  useEffect(() => {
    if (!kind) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [kind, onClose]);

  if (!kind) return null;

  const content = MODAL_CONTENT[kind];
  const telHref = formatTelHref(RESTAURANT_CONFIG.phoneDisplay);
  const directions = buildDirectionsHref(
    RESTAURANT_CONFIG.verifiedMapUrl,
    RESTAURANT_CONFIG.name,
    RESTAURANT_CONFIG.address,
  );

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/50 p-4 backdrop-blur-xs sm:items-center"
      onClick={onClose}
      role="presentation"
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="placeholder-modal-title"
        onClick={(event) => event.stopPropagation()}
        className="w-full max-w-md rounded-2xl border border-[#e4e0d8] bg-white p-6 shadow-xl"
      >
        <div className="flex items-start justify-between gap-4">
          <div>
            <p className="text-xs font-medium text-[#9a4306]">Setup placeholder</p>
            <h2
              id="placeholder-modal-title"
              className="font-display mt-1 text-2xl font-semibold text-[#1c1917]"
            >
              {content.title}
            </h2>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close dialog"
            className="inline-flex min-h-[40px] min-w-[40px] items-center justify-center rounded-lg border border-[#e4e0d8] text-[#57534e] hover:bg-[#f3f1ec] hover:text-[#1c1917] transition-colors duration-150 cursor-pointer"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        <p className="mt-3 rounded-lg border border-[#e4e0d8] bg-[#faf9f6] px-3.5 py-2.5 text-sm font-medium text-[#1c1917]">
          {content.placeholderLabel}
        </p>

        <p className="mt-3 text-sm leading-relaxed text-[#57534e]">
          {content.description}
        </p>

        <p className="mt-2 text-xs text-[#57534e]">
          Owner update field: <code className="font-mono">{content.configField}</code> in{' '}
          <code className="font-mono">src/config/restaurant.ts</code>
        </p>

        <div className="mt-6 flex flex-col gap-2.5">
          <a
            href={telHref}
            className="inline-flex min-h-[46px] w-full items-center justify-center gap-2 rounded-lg bg-[#9a4306] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#7c3504] transition-colors duration-150"
          >
            <Phone className="h-4 w-4" aria-hidden="true" />
            <span className="tabular-nums">Call {RESTAURANT_CONFIG.phoneDisplay}</span>
          </a>

          <div className="grid grid-cols-2 gap-2.5">
            <a
              href="#full-menu"
              onClick={onClose}
              className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-lg border border-[#e4e0d8] bg-white px-3 py-2 text-sm font-semibold text-[#1c1917] hover:bg-[#f3f1ec] transition-colors duration-150"
            >
              <UtensilsCrossed className="h-4 w-4 text-[#9a4306]" aria-hidden="true" />
              <span>View Menu</span>
            </a>
            <a
              href={directions.href}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-lg border border-[#e4e0d8] bg-white px-3 py-2 text-sm font-semibold text-[#1c1917] hover:bg-[#f3f1ec] transition-colors duration-150"
            >
              <MapPin className="h-4 w-4 text-[#9a4306]" aria-hidden="true" />
              <span>Directions</span>
            </a>
          </div>
        </div>
      </div>
    </div>
  );
}
