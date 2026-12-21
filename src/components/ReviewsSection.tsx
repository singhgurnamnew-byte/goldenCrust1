import { ExternalLink, Star } from 'lucide-react';
import { RESTAURANT_CONFIG } from '../config/restaurant';
import { resolveExternalAction } from '../utils/menu';

interface ReviewsSectionProps {
  onOpenReviewsPlaceholder: () => void;
}

export function ReviewsSection({ onOpenReviewsPlaceholder }: ReviewsSectionProps) {
  const reviewsAction = resolveExternalAction(RESTAURANT_CONFIG.googleReviewsUrl);

  return (
    <section
      aria-labelledby="reviews-heading"
      className="border-b border-[#e4e0d8] bg-[#faf9f6] py-12 sm:py-14"
    >
      <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
        <div className="flex flex-col gap-6 rounded-2xl border border-[#e4e0d8] bg-white p-6 sm:flex-row sm:items-center sm:justify-between sm:p-8">
          <div>
            <p className="text-sm font-medium text-[#57534e]">
              {RESTAURANT_CONFIG.googleRating.sourceLabel}
            </p>
            <div className="mt-2 flex items-baseline gap-3">
              <div className="flex items-center gap-1.5">
                <Star
                  className="h-6 w-6 fill-[#9a4306] text-[#9a4306]"
                  aria-hidden="true"
                />
                <h2
                  id="reviews-heading"
                  className="font-display text-3xl font-semibold text-[#1c1917] tabular-nums"
                >
                  {RESTAURANT_CONFIG.googleRating.score}
                </h2>
              </div>
              <span className="text-base text-[#57534e] tabular-nums">
                from {RESTAURANT_CONFIG.googleRating.reviewCount} reviews
              </span>
            </div>
            <p className="mt-2 text-sm text-[#57534e]">
              Rating summary from the Google listing supplied by the owner. Individual
              visitor reviews are hosted on Google.
            </p>
          </div>

          <div className="flex flex-col items-start gap-2 sm:items-end shrink-0">
            {reviewsAction.isConfigured && reviewsAction.href ? (
              <a
                href={reviewsAction.href}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-lg border border-[#e4e0d8] bg-[#faf9f6] px-5 py-2.5 text-sm font-semibold text-[#1c1917] whitespace-nowrap hover:bg-[#f3f1ec] transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#9a4306]"
              >
                <span>View Google Reviews</span>
                <ExternalLink className="h-4 w-4 text-[#57534e]" aria-hidden="true" />
              </a>
            ) : (
              <>
                <button
                  type="button"
                  onClick={onOpenReviewsPlaceholder}
                  className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-lg border border-[#e4e0d8] bg-[#faf9f6] px-5 py-2.5 text-sm font-semibold text-[#1c1917] whitespace-nowrap hover:bg-[#f3f1ec] transition-colors duration-150 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#9a4306]"
                >
                  <span>Google Review Listing</span>
                  <ExternalLink className="h-4 w-4 text-[#57534e]" aria-hidden="true" />
                </button>
                <span className="text-xs text-[#57534e]">
                  {RESTAURANT_CONFIG.placeholders.googleReviewsUrl}
                </span>
              </>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}
