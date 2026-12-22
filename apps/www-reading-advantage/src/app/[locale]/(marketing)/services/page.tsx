import { Link } from "@/locales/navigation";
import Image from "next/image";
import { ArrowRight, Calendar, CheckCircle, Zap } from "lucide-react";
import { getScopedI18n } from "@/locales/server";
import HeroSection from "@/components/marketing/hero-section";
import { Button } from "@/components/ui/button";
import { buildMarketingMetadata } from "@/lib/seo";
import type { Metadata } from "next";

type ServiceConfigList = readonly [
  {
    serviceIndex: 0;
    featureIndexes: readonly [0, 1, 2, 3, 4, 5];
    statusTone: "upcoming";
  },
  {
    serviceIndex: 1;
    featureIndexes: readonly [0, 1, 2, 3, 4, 5];
    statusTone: "roadmap";
  },
  {
    serviceIndex: 2;
    featureIndexes: readonly [0, 1, 2, 3, 4, 5];
    statusTone: "active";
  },
  {
    serviceIndex: 3;
    featureIndexes: readonly [0, 1, 2, 3];
    statusTone: "active";
  },
];

/**
 * Builds metadata for the public services route.
 * @param props The locale route parameters.
 * @returns The services route metadata.
 */
export async function generateMetadata(props: {
  params: Promise<{ locale: string }>;
}): Promise<Metadata> {
  const { locale } = await props.params;
  const t = await getScopedI18n("pages.services");
  const title = t("hero.title");
  const description = t("hero.description");

  return buildMarketingMetadata({
    description,
    locale,
    path: "/services",
    title,
  });
}

/**
 * Renders the public services page.
 * @returns The rendered services page.
 */
export default async function Services() {
  const t = await getScopedI18n("pages.services");
  const serviceConfigs: ServiceConfigList = [
    {
      serviceIndex: 0,
      featureIndexes: [0, 1, 2, 3, 4, 5],
      statusTone: "upcoming",
    },
    {
      serviceIndex: 1,
      featureIndexes: [0, 1, 2, 3, 4, 5],
      statusTone: "roadmap",
    },
    {
      serviceIndex: 2,
      featureIndexes: [0, 1, 2, 3, 4, 5],
      statusTone: "active",
    },
    {
      serviceIndex: 3,
      featureIndexes: [0, 1, 2, 3],
      statusTone: "active",
    },
  ];
  const services = serviceConfigs.map((serviceConfig) => ({
    name: t(`services.${serviceConfig.serviceIndex}.name`),
    status: t(`services.${serviceConfig.serviceIndex}.status`),
    statusBadge: t(`services.${serviceConfig.serviceIndex}.statusBadge`),
    statusTone: serviceConfig.statusTone,
    description: t(`services.${serviceConfig.serviceIndex}.description`),
    features:
      serviceConfig.serviceIndex === 3
        ? serviceConfig.featureIndexes.map((featureIndex) =>
            t(`services.3.features.${featureIndex}`),
          )
        : serviceConfig.featureIndexes.map((featureIndex) =>
            t(
              `services.${serviceConfig.serviceIndex}.features.${featureIndex}`,
            ),
          ),
    cta: t(`services.${serviceConfig.serviceIndex}.cta`),
    href: t(`services.${serviceConfig.serviceIndex}.href`),
    image: t(`services.${serviceConfig.serviceIndex}.image`),
  }));

  return (
    <main className="overflow-x-hidden">
      {/* Hero Section */}
      <HeroSection
        title={t("hero.title")}
        badge={{
          text: t("hero.subtitle"),
          variant: "sky",
        }}
        description={t("hero.description")}
        ctaButton={{
          text: t("cta.button"),
          href: "/contact",
          variant: "primary",
          icon: <ArrowRight className="w-5 h-5" />,
        }}
        height="medium"
      />

      {/* Services Grid */}
      <section className="relative py-24 bg-white">
        <div className="container mx-auto px-4">
          <div className="max-w-6xl mx-auto">
            <div className="text-center mb-16">
              <span className="uppercase tracking-widest text-xs font-semibold text-sky-800 mb-4 block">
                {t("hero.heading")}
              </span>
              <h2 className="text-4xl font-bold text-sky-800 tracking-tight">
                {t("hero.subheading")}
              </h2>
            </div>

            <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-8">
              {services.map((service, index) => (
                <div
                  key={service.name}
                  className="group relative bg-gradient-to-br from-white to-sky-50 rounded-3xl overflow-hidden shadow-lg hover:shadow-2xl transition-all duration-300 hover:-translate-y-2 animate-in fade-in slide-in-from-bottom-8"
                  style={{ "--delay": `${index * 100}ms` }}
                >
                  {/* Status Badge */}
                  {service.statusBadge ? (
                    <div className="absolute top-4 right-4 z-10">
                      <div
                        className={`px-3 py-1 rounded-full text-xs font-bold ${
                          service.statusTone === "active"
                            ? "bg-emerald-100 text-emerald-800"
                            : service.statusTone === "upcoming"
                              ? "bg-amber-100 text-amber-800"
                              : "bg-site-border text-slate-700"
                        }`}
                      >
                        {service.statusBadge}
                      </div>
                    </div>
                  ) : null}

                  {/* Image */}
                  <div className="relative aspect-video overflow-hidden">
                    <Image
                      src={service.image}
                      alt={service.image.includes("thai-classroom-teacher") ? "" : service.name}
                      fill
                      sizes="(max-width: 768px) 100vw, 33vw"
                      className="object-cover group-hover:scale-110 transition-transform duration-500"
                    />
                    <div className="absolute inset-0 bg-gradient-to-t from-black/50 via-transparent to-transparent" />
                  </div>

                  {/* Content */}
                  <div className="p-8">
                    {service.status && service.statusBadge ? (
                      <div className="inline-flex items-center gap-2 bg-sky-100 text-sky-800 px-3 py-1 rounded-full text-sm font-bold mb-4">
                        <Calendar className="w-4 h-4" />
                        {service.status}
                      </div>
                    ) : null}

                    <h3 className="text-2xl font-bold text-slate-900 mb-4 whitespace-pre-line">
                      {service.name}
                    </h3>

                    {/* A benefit line is a sentence, so it gets no status pill. */}
                    {service.status && !service.statusBadge ? (
                      <p className="mb-4 font-semibold leading-relaxed text-sky-800">
                        {service.status}
                      </p>
                    ) : null}

                    <p className="text-site-body mb-6 leading-relaxed">
                      {service.description}
                    </p>

                    {/* Features */}
                    <ul className="space-y-3 mb-6">
                      {service.features.map((feature, i) => (
                        <li key={i} className="flex items-start gap-3">
                          <CheckCircle className="w-5 h-5 text-sky-800 flex-shrink-0 mt-0.5" />
                          <span className="text-slate-700 text-sm leading-relaxed">
                            {feature}
                          </span>
                        </li>
                      ))}
                    </ul>

                    <Button className="w-full group/btn" asChild>
                      <Link href={service.href}>
                        {service.cta}
                        <ArrowRight className="w-5 h-5 group-hover/btn:translate-x-1 transition-transform" />
                      </Link>
                    </Button>
                  </div>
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
          <div className="max-w-4xl mx-auto text-center animate-in fade-in slide-in-from-bottom-8">
            <h2 className="text-5xl md:text-6xl font-bold text-white mb-8 leading-tight">
              {t("cta.title")}
            </h2>
            <p className="text-2xl md:text-3xl text-sky-100 leading-relaxed mb-12 max-w-3xl mx-auto">
              {t("cta.description")}
            </p>
            <Button
              variant="white"
              size="lg"
              className="text-xl px-14 py-6 rounded-3xl shadow-2xl hover:shadow-white/30 hover:-translate-y-2 font-bold animate-in fade-in delay-300"
              asChild
            >
              <Link href="/contact">
                <Zap className="w-8 h-8" />
                {t("cta.button")}
                <ArrowRight className="w-8 h-8" />
              </Link>
            </Button>
          </div>
        </div>
      </section>
    </main>
  );
}
