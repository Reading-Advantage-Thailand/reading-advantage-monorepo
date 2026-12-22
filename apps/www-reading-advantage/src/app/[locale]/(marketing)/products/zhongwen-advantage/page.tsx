import { Metadata } from "next";
import Image from "next/image";
import { Link } from "@/locales/navigation";
import {
  BookOpen,
  Bot,
  PenTool,
  MessageCircle,
  Users,
  BarChart3,
  FileText,
  ArrowRight,
  Globe,
  Sparkles,
} from "lucide-react";
import { getScopedI18n } from "@/locales/server";
import { buildMarketingMetadata } from "@/lib/seo";
import { siteLogos } from "@/lib/site-assets";
import { LargeImageBreak } from "@/components/ui/large-image-break";
import { FAQAccordion } from "@/components/ui/faq-accordion";
import type { Locale } from "@/config/locale-config";

/**
 * Builds metadata for the localized Zhongwen Advantage route.
 * @param params The locale route parameters.
 * @returns The localized route metadata.
 */
export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string }>;
}): Promise<Metadata> {
  const { locale } = await params;
  const t = await getScopedI18n("pages.products.zhongwenAdvantage");
  const title = t("hero.title");
  const description = t("hero.description");

  return buildMarketingMetadata({
    description,
    locale,
    path: "/products/zhongwen-advantage",
    title,
  });
}

/**
 * Renders the localized Zhongwen Advantage marketing page.
 * @param params The locale route parameters.
 * @returns The localized Zhongwen Advantage page.
 */
export default async function ZhongwenAdvantage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  const t = await getScopedI18n("pages.products.zhongwenAdvantage");
  const h = await getScopedI18n("components.common.header");

  const interactiveFeatures = [PenTool, MessageCircle].map((icon, i) => ({
    icon,
    title: t(`interactiveLearning.features.${i}.title` as "interactiveLearning.features.0.title"),
    description: t(`interactiveLearning.features.${i}.description` as "interactiveLearning.features.0.description"),
  }));

  const educatorFeatures = [Users, BarChart3, FileText].map((icon, i) => ({
    icon,
    title: t(`forEducators.features.${i}.title` as "forEducators.features.0.title"),
    description: t(`forEducators.features.${i}.description` as "forEducators.features.0.description"),
  }));

  const faqItems = [0, 1].map((i) => ({
    question: t(`faq.items.${i}.question` as "faq.items.0.question"),
    answer: t(`faq.items.${i}.answer` as "faq.items.0.answer"),
  }));

  return (
    <main className="overflow-x-hidden">
      {/* Hero Section - Inline with fuchsia gradient */}
      <section className="relative min-h-hero flex items-center overflow-hidden">
        <Image
          src="/images/hero-zhongwen-advantage.jpg"
          alt={t("hero.alt")}
          fill
          sizes="100vw"
          className="object-cover"
          priority
        />
        <div className="absolute inset-0 bg-gradient-to-br from-fuchsia-300 to-fuchsia-800 opacity-90" />
        <div className="absolute inset-0 bg-grid-pattern opacity-10" />
        <div className="container relative z-10 px-4 sm:px-6 lg:px-8 mx-auto max-w-7xl py-24">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 items-center">
            <div className="lg:col-span-7">
              <div className="inline-flex items-center gap-2 bg-fuchsia-100 text-fuchsia-800 px-4 py-2 rounded-full text-sm font-bold mb-6">
                <Sparkles className="w-4 h-4" />
                {t("hero.badge")}
              </div>
              <h1 className="text-5xl md:text-6xl lg:text-7xl font-bold text-white mb-6 leading-tight">
                {t("hero.title")}
              </h1>
              <p className="text-xl md:text-2xl leading-relaxed mb-4 text-fuchsia-50">
                {t("hero.subtitle")}
              </p>
              <p className="text-lg md:text-xl leading-relaxed mb-8 text-fuchsia-100">
                {t("hero.description")}
              </p>
              <Link
                href="/contact"
                className="inline-flex items-center gap-2 bg-white text-fuchsia-800 px-10 py-5 rounded-2xl font-bold text-lg transition-all duration-300 hover:-translate-y-1 hover:shadow-xl shadow-lg hover:bg-fuchsia-50"
              >
                {t("hero.ctaButton")}
                <ArrowRight className="w-5 h-5" />
              </Link>
            </div>
            <div className="lg:col-span-5 flex justify-center">
              <Image
                src={siteLogos.zhongwen.square}
                alt="Zhongwen Advantage"
                width={400}
                height={400}
                className="rounded-2xl shadow-2xl"
                priority
              />
            </div>
          </div>
        </div>
      </section>

      {/* Adaptive Learning Path */}
      <section className="py-24 bg-white border-y border-site-border">
        <div className="container mx-auto px-4 max-w-6xl">
          <div className="max-w-3xl mx-auto text-center">
            <span className="uppercase tracking-widest text-xs font-semibold text-fuchsia-800 mb-4 block">
              {t("adaptiveEngine.eyebrow")}
            </span>
            <h2 className="text-3xl md:text-4xl font-bold text-slate-900 mb-4">
              {t("adaptiveEngine.heading")}
            </h2>
            <p className="text-base md:text-lg leading-relaxed text-site-body">
              {t("adaptiveEngine.description")}
            </p>
          </div>
        </div>
      </section>

      {/* Large Image Break */}
      <LargeImageBreak
        data-testid="image-break"
        src="/images/zhongwen-advantage-hero.jpg"
        alt={t("levelMapping.alt")}
        overlayText={
          <div>
            <h3 className="text-3xl md:text-4xl font-bold text-white mb-4">
              {t("levelMapping.confidence")}
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 mt-6">
              <div className="bg-white/10 backdrop-blur-sm rounded-2xl p-4 border border-white/20">
                <BookOpen className="w-6 h-6 text-fuchsia-300 mb-2" />
                <p className="text-white font-medium text-sm">
                  {t("levelMapping.readingLibrary")}
                </p>
              </div>
              <div className="bg-white/10 backdrop-blur-sm rounded-2xl p-4 border border-white/20">
                <Bot className="w-6 h-6 text-fuchsia-300 mb-2" />
                <p className="text-white font-medium text-sm">
                  {t("levelMapping.aiTutoring")}
                </p>
              </div>
              <div className="bg-white/10 backdrop-blur-sm rounded-2xl p-4 border border-white/20">
                <Globe className="w-6 h-6 text-fuchsia-300 mb-2" />
                <p className="text-white font-medium text-sm">
                  {t("levelMapping.culturalImmersion")}
                </p>
              </div>
            </div>
          </div>
        }
        overlayPosition="bottom-left"
      />

      {/* Asymmetric 7/5 - Interactive Learning */}
      <section className="bg-white py-24">
        <div className="container mx-auto px-4">
          <div className="max-w-6xl mx-auto">
            <span className="uppercase tracking-widest text-xs font-semibold text-fuchsia-800 mb-4 block">
              {t("eyebrows.interactiveLearning")}
            </span>
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 items-center">
              <div className="lg:col-span-7">
                <h2 className="text-4xl md:text-5xl font-bold mb-8 text-slate-900">
                  {t("interactiveLearning.heading")}
                </h2>
                <p className="text-lg text-site-body leading-relaxed">
                  {t("interactiveLearning.description")}
                </p>
              </div>
              <div className="lg:col-span-5 space-y-6">
                {interactiveFeatures.map((feature) => (
                  <div
                    key={feature.title}
                    data-testid="editorial-card"
                    className="bg-gradient-to-br from-fuchsia-50 to-white rounded-panel p-10 border border-fuchsia-100 shadow-lg hover:shadow-xl transition-all duration-300 hover:-translate-y-1"
                  >
                    <div className="w-14 h-14 bg-gradient-to-br from-fuchsia-400 to-fuchsia-600 rounded-2xl flex items-center justify-center mb-6 shadow-md">
                      <feature.icon
                        className="w-7 h-7 text-white"
                        strokeWidth={2}
                      />
                    </div>
                    <h3 className="text-2xl font-bold mb-4 text-slate-900">
                      {feature.title}
                    </h3>
                    <p className="text-site-body leading-relaxed">
                      {feature.description}
                    </p>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Teacher Features - 3-column grid */}
      <section className="bg-gradient-to-br from-fuchsia-50 via-fuchsia-50 to-white py-24">
        <div className="container mx-auto px-4">
          <div className="max-w-6xl mx-auto">
            <span className="uppercase tracking-widest text-xs font-semibold text-fuchsia-800 mb-4 block text-center">
              {t("eyebrows.forEducators")}
            </span>
            <h2 className="text-4xl md:text-5xl font-bold text-center mb-16 text-slate-900">
              {t("forEducators.heading")}
            </h2>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
              {educatorFeatures.map((feature) => (
                <div
                  key={feature.title}
                  className="bg-white rounded-3xl p-10 border border-fuchsia-100 shadow-lg hover:shadow-2xl transition-all duration-300 hover:-translate-y-1 min-h-80 flex flex-col"
                >
                  <div className="w-14 h-14 bg-gradient-to-br from-fuchsia-400 to-fuchsia-600 rounded-2xl flex items-center justify-center mb-6 shadow-md mx-auto">
                    <feature.icon
                      className="w-7 h-7 text-white"
                      strokeWidth={2}
                    />
                  </div>
                  <h3 className="text-xl font-bold mb-4 text-center text-slate-900">
                    {feature.title}
                  </h3>
                  <p className="text-site-body leading-relaxed text-center flex-1">
                    {feature.description}
                  </p>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* FAQ + Waitlist - Combined section */}
      <section className="bg-white py-24">
        <div className="container mx-auto px-4 max-w-3xl">
          <div data-testid="combined-faq-waitlist" className="space-y-16">
            <div>
              <span className="uppercase tracking-widest text-xs font-semibold text-fuchsia-800 mb-4 block text-center">
                {t("eyebrows.questions")}
              </span>
              <h2 className="text-4xl md:text-5xl font-bold text-center mb-12 text-slate-900">
                {t("faq.heading")}
              </h2>
              <FAQAccordion variant="fuchsia" items={faqItems} />
            </div>

            <div className="bg-gradient-to-br from-fuchsia-50 to-white rounded-3xl p-10 border border-fuchsia-100">
              <h3 className="text-2xl font-bold text-center mb-4 text-slate-900">
                {t("waitlist.joinWaitlist")}
              </h3>
              <p className="text-site-body text-center mb-8">
                {t("waitlist.description")}
              </p>
              <div className="flex justify-center">
                <Link
                  href="/contact"
                  className="inline-flex items-center justify-center gap-2 bg-fuchsia-600 text-white px-8 py-4 rounded-2xl font-bold transition-all duration-300 hover:bg-fuchsia-800 hover:-translate-y-1 shadow-lg"
                >
                  {h("contactUs")}
                  <ArrowRight className="w-5 h-5" />
                </Link>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Final CTA */}
      <section className="bg-gradient-to-br from-fuchsia-600 via-fuchsia-600 to-fuchsia-600 text-white py-24">
        <div className="container mx-auto px-4 text-center">
          <div className="max-w-4xl mx-auto">
            <span className="uppercase tracking-widest text-xs font-semibold text-fuchsia-100 mb-4 block">
              {t("eyebrows.getStarted")}
            </span>
            <h2 className="text-5xl md:text-6xl font-bold mb-6">
              {t("cta.heading")}
            </h2>
            <p className="text-2xl mb-12 text-fuchsia-100 max-w-2xl mx-auto">
              {t("cta.description")}
            </p>
            <div className="flex flex-col sm:flex-row justify-center gap-4">
              <Link
                href="/contact"
                className="inline-flex items-center justify-center gap-2 bg-white text-fuchsia-800 px-10 py-5 rounded-2xl font-bold text-lg transition-all duration-300 hover:-translate-y-1 hover:shadow-xl shadow-lg"
              >
                {t("cta.buttons.joinWaitlist")}
                <ArrowRight className="w-5 h-5" />
              </Link>
              <Link
                href="/contact"
                className="inline-flex items-center justify-center gap-2 border-2 border-white text-white px-10 py-5 rounded-2xl font-bold text-lg transition-all duration-300 hover:bg-white hover:text-fuchsia-800"
              >
                {t("cta.buttons.learnMore")}
              </Link>
            </div>
          </div>
        </div>
      </section>
    </main>
  );
}
