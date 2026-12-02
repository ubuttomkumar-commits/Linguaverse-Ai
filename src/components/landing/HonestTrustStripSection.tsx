import { ShieldCheck, Lock, Globe2, Award } from 'lucide-react';
import { useLanguage } from '../../i18n/LanguageContext';
import { HONEST_TRUST_PILLARS } from '../../domain/flagshipLandingShowcase';

const PILLAR_ICONS = [ShieldCheck, Lock, Globe2, Award] as const;

export function HonestTrustStripSection() {
  const { lang } = useLanguage();

  return (
    <section
      aria-label={lang === 'bn' ? 'যাচাইযোগ্য স্থাপত্য স্তম্ভ' : 'Verifiable architecture pillars'}
      className="border-y border-white/[0.08] bg-[#0A101E]/70 py-10"
    >
      <div className="mx-auto max-w-[1240px] px-4 sm:px-6">
        <div className="flex flex-col justify-between gap-2 sm:flex-row sm:items-end">
          <div>
            <p className="text-[12.5px] font-semibold text-[#38BDF8]">
              {lang === 'bn' ? 'স্বচ্ছ স্থাপত্য · কোনো ভুয়া পরিসংখ্যান নয়' : 'Verifiable Architecture · Zero Fabricated Metrics'}
            </p>
            <h2 className="font-display mt-1 text-[22px] font-bold tracking-[-0.02em] text-white sm:text-[26px]">
              {lang === 'bn'
                ? 'প্রমাণ-ভিত্তিক ভাষা শিক্ষার জন্য নির্মিত'
                : 'Built on server-side truth and learner sovereignty'}
            </h2>
          </div>
          <p className="text-[13px] text-[#94A8C9]">
            {lang === 'bn'
              ? 'প্রতিটি স্কোর ও প্রোগ্রেস আপনার প্রকৃত অনুশীলন থেকে গণনা হয়।'
              : 'Every score, streak, and mastery gate derives strictly from your real practice.'}
          </p>
        </div>

        <div className="mt-7 grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-4">
          {HONEST_TRUST_PILLARS.map((pillar, index) => {
            const Icon = PILLAR_ICONS[index % PILLAR_ICONS.length];
            return (
              <div
                key={pillar.id}
                className="flex flex-col justify-between border-t border-white/[0.08] pt-4"
              >
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono text-[12px] font-semibold text-[#7DD3FC] tabular-nums">
                      {pillar.metricTag}
                    </span>
                    <Icon className="h-4 w-4 text-[#60A5FA]" aria-hidden="true" />
                  </div>
                  <h3 className="font-display mt-2.5 text-[16px] font-bold text-white">
                    {lang === 'bn' ? pillar.titleBn : pillar.titleEn}
                  </h3>
                  <p className="mt-1.5 text-[13.5px] leading-relaxed text-[#A6B8D6]">
                    {lang === 'bn' ? pillar.detailBn : pillar.detailEn}
                  </p>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}
