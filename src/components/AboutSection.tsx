import { RESTAURANT_CONFIG } from '../config/restaurant';
import type { SiteSettingsConfig } from '../utils/analytics';

interface AboutSectionProps {
  settings?: SiteSettingsConfig;
}

export function AboutSection({ settings }: AboutSectionProps) {
  const name = settings?.name ?? RESTAURANT_CONFIG.name;
  const address = settings?.address ?? RESTAURANT_CONFIG.address;
  const priceRange = settings?.priceRange ?? RESTAURANT_CONFIG.priceRange;
  const aboutIntro =
    settings?.aboutIntroduction ?? RESTAURANT_CONFIG.aboutIntroduction;

  const placeholderItems = [
    {
      label: 'Restaurant introduction',
      value: aboutIntro ?? RESTAURANT_CONFIG.placeholders.aboutIntroduction,
    },
    {
      label: 'Logo & brand colours',
      value: RESTAURANT_CONFIG.placeholders.logoAndBrandColors,
    },
    {
      label: 'Official menu & prices',
      value: RESTAURANT_CONFIG.placeholders.officialMenuPrices,
    },
    {
      label: 'Original restaurant photos',
      value: RESTAURANT_CONFIG.placeholders.originalPhotos,
    },
  ];

  return (
    <section id="about" className="border-b border-[#e4e0d8] bg-[#faf9f6] py-12 sm:py-16">
      <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 gap-8 lg:grid-cols-12 lg:gap-12">
          <div className="lg:col-span-5">
            <p className="text-sm font-medium text-[#9a4306]">About</p>
            <h2 className="font-display mt-1 text-3xl font-semibold tracking-tight text-[#1c1917] sm:text-4xl">
              {name}
            </h2>
            <p className="mt-4 text-base leading-relaxed text-[#57534e]">
              {aboutIntro ??
                `${name} is a restaurant located at ${address}, with a listed price range of `}
              {!aboutIntro && (
                <>
                  <span className="font-medium text-[#1c1917] tabular-nums">
                    {priceRange}
                  </span>
                  .
                </>
              )}
            </p>
          </div>

          <div className="lg:col-span-7">
            <div className="rounded-2xl border border-[#e4e0d8] bg-white p-6">
              <h3 className="text-base font-semibold text-[#1c1917]">
                Business details &amp; pending assets
              </h3>
              <p className="mt-2 text-sm leading-relaxed text-[#57534e]">
                Only confirmed facts from the supplied listing are shown on this site.
                Unconfirmed items below are marked with placeholders so they can be updated
                before publishing.
              </p>

              <dl className="mt-5 divide-y divide-[#e4e0d8] border-t border-[#e4e0d8]">
                {placeholderItems.map((entry) => (
                  <div
                    key={entry.label}
                    className="flex flex-col gap-1 py-3.5 sm:flex-row sm:items-baseline sm:justify-between sm:gap-6"
                  >
                    <dt className="text-sm font-medium text-[#1c1917] shrink-0">
                      {entry.label}
                    </dt>
                    <dd className="text-sm text-[#57534e] sm:text-right">{entry.value}</dd>
                  </div>
                ))}
              </dl>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
