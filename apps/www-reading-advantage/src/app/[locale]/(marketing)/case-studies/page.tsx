import { Link } from "@/locales/navigation";
import { ArrowRight, BarChart3 } from "lucide-react";
import { getScopedI18n } from "@/locales/server";
import HeroSection from "@/components/marketing/hero-section";
import { buildMarketingMetadata, SITE_DESCRIPTION } from "@/lib/seo";
import type { Metadata } from "next";

/**
 * Builds metadata for the public case studies route.
 * @param props The locale route parameters.
 * @returns The case studies route metadata.
 */
export async function generateMetadata(props: {
  params: Promise<{ locale: string }>;
}): Promise<Metadata> {
  const { locale } = await props.params;
  const t = await getScopedI18n("pages.caseStudies");
  const title = t("hero.title");

  return buildMarketingMetadata({
    description: SITE_DESCRIPTION,
    locale,
    path: "/case-studies",
    title,
  });
}

/**
 * Renders the public case studies page.
 * @returns The rendered case studies page.
 */
export default async function CaseStudies() {
  const t = await getScopedI18n("pages.caseStudies");
  const methodIndexes = [0, 1, 2, 3] as const;
  const methods = methodIndexes.map((methodIndex) => ({
    title: t(`methodology.methods.${methodIndex}.title`),
    description: t(`methodology.methods.${methodIndex}.description`),
  }));

  return (
    <main className="overflow-x-hidden">
      {/* Hero Section */}
      <HeroSection
        title={t("hero.title")}
        ctaButton={{
          text: t("cta.button"),
          href: "/contact",
          variant: "primary",
          icon: <ArrowRight className="w-5 h-5" />,
        }}
        height="compact"
        className="pb-16"
      />

      {/* Methodology Section */}
      <section className="relative py-24 bg-slate-900 text-white overflow-hidden">
        <div className="absolute inset-0 bg-gradient-to-br from-sky-800/50 via-amber-800/50 to-slate-900" />
        <div
          className="absolute top-20 right-20 w-125 h-125 bg-sky-400/10 rounded-full blur-glow-lg"
          aria-hidden="true"
        />
        <div
          className="absolute bottom-20 left-20 w-100 h-100 bg-amber-400/10 rounded-full blur-glow"
          aria-hidden="true"
        />

        <div className="container mx-auto px-4 relative z-10">
          <div className="max-w-6xl mx-auto">
            <div className="text-center mb-16 animate-in fade-in duration-700">
              <h2 className="text-4xl md:text-5xl font-bold text-white">
                {t("methodology.title")}
              </h2>
            </div>

            <div className="grid md:grid-cols-2 gap-8">
              {methods.map((method, index) => (
                <div
                  key={method.title}
                  className="relative bg-white/10 backdrop-blur-sm rounded-3xl p-8 border border-white/10 transition-all duration-300 hover:border-white/20 hover:bg-white/15 animate-in fade-in slide-in-from-bottom-8 duration-700"
                  style={{ "--delay": `${index * 150}ms` }}
                >
                  <div className="w-16 h-16 bg-gradient-to-br from-sky-400 to-amber-400 rounded-2xl flex items-center justify-center mb-6 shadow-xl">
                    <BarChart3 className="w-8 h-8 text-white" />
                  </div>
                  <h3 className="text-2xl font-bold text-white mb-4">
                    {method.title}
                  </h3>
                  <p className="text-site-border leading-relaxed">
                    {method.description}
                  </p>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* CTA Section */}
      <section className="relative py-24 bg-gradient-to-br from-sky-400 via-sky-600 to-sky-600 text-white overflow-hidden">
        <div
          className="absolute top-20 left-20 w-125 h-125 bg-sky-400/30 rounded-full blur-glow-lg"
          aria-hidden="true"
        />
        <div
          className="absolute bottom-20 right-20 w-100 h-100 bg-sky-400/30 rounded-full blur-glow"
          aria-hidden="true"
        />

        <div className="container mx-auto px-4 relative z-10">
          <div className="max-w-4xl mx-auto text-center animate-in fade-in slide-in-from-bottom-8 duration-700">
            <h2 className="text-5xl md:text-6xl font-bold text-white mb-8 leading-tight">
              {t("cta.title")}
            </h2>
            <p className="text-2xl md:text-3xl text-sky-100 leading-relaxed mb-12 max-w-3xl mx-auto">
              {t("cta.description")}
            </p>
            <Link
              href="/contact"
              className="inline-flex items-center gap-4 bg-white text-sky-800 px-14 py-6 rounded-3xl hover:bg-sky-50 transition-all duration-300 shadow-2xl hover:shadow-white/30 hover:-translate-y-2 font-bold text-xl animate-in fade-in duration-700 delay-300 hover:scale-105"
            >
              {t("cta.button")}
              <ArrowRight className="w-8 h-8" />
            </Link>
          </div>
        </div>
      </section>
    </main>
  );
}
