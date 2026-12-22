import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Fragment } from "react";
import {
  getPrivacyContent,
  isPrivacyLocale,
  privacyDescription,
  privacyTitle,
  type PrivacyBlock,
} from "@/content/privacy";
import { contactDetails } from "@/config/contact";
import { buildMarketingMetadata } from "@/lib/seo";

const PHONE_TEXT = "099-005-8038";

type PrivacyPageProps = {
  params: Promise<{ locale: string }>;
};

/**
 * Escapes a string for use in a regular expression.
 * @param value The literal text.
 * @returns The text with every regular expression character escaped.
 */
function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

const LINK_PATTERN = new RegExp(
  `(${escapeRegExp(contactDetails.supportEmail)}|${escapeRegExp(PHONE_TEXT)})`,
);

/**
 * Renders one text with the email address and the phone number as links.
 * @param props.text The fixed source text.
 * @returns The text, with links where it names the email or the phone.
 */
function PrivacyText({ text }: { text: string }) {
  return (
    <>
      {text.split(LINK_PATTERN).map((part, index) => {
        if (part === contactDetails.supportEmail) {
          return (
            <a key={index} href={`mailto:${contactDetails.supportEmail}`}>
              {part}
            </a>
          );
        }
        if (part === PHONE_TEXT) {
          return (
            <a key={index} href={contactDetails.phoneHref}>
              {part}
            </a>
          );
        }
        return <Fragment key={index}>{part}</Fragment>;
      })}
    </>
  );
}

/**
 * Renders one block of the privacy page.
 * @param props.block The block to render.
 * @returns The heading or the paragraph.
 */
function PrivacyBlockView({ block }: { block: PrivacyBlock }) {
  if (block.kind === "title") {
    return (
      <h1 className="text-4xl md:text-5xl font-bold tracking-tight text-sky-800 mb-6">
        {block.text}
      </h1>
    );
  }
  if (block.kind === "heading") {
    return (
      <h2 className="text-2xl md:text-3xl font-bold text-sky-800 mt-10 mb-4">
        {block.text}
      </h2>
    );
  }
  return (
    <p className="text-site-body leading-relaxed mb-4 break-words">
      <PrivacyText text={block.text} />
    </p>
  );
}

/**
 * Builds metadata for the public privacy route.
 *
 * The page has English and Thai text only, so it has no Chinese canonical and
 * no Chinese alternate. An unknown locale gets no metadata and a 404.
 *
 * @param props The locale route parameters.
 * @returns The privacy route metadata.
 */
export async function generateMetadata({
  params,
}: PrivacyPageProps): Promise<Metadata> {
  const { locale } = await params;
  if (!isPrivacyLocale(locale)) {
    return {};
  }
  const page = getPrivacyContent(locale);
  return buildMarketingMetadata({
    alternateLocales: ["en", "th"],
    description: privacyDescription(page),
    locale,
    path: "/privacy",
    title: privacyTitle(page),
  });
}

/**
 * Renders the public privacy page for English and Thai.
 *
 * This text must stay true for the site. Before a release, tell PR when the
 * site sets a new cookie, adds a form that stores data, or adds visitor
 * counting, or when the game demo starts to send its local save (key
 * chibi-quest) or to store a name, an email address or answers. The page then
 * needs a new line and the owner's approval.
 *
 * A locale without page text gets a 404, never a translation.
 *
 * @param props The locale route parameters.
 * @returns The rendered privacy page.
 */
export default async function PrivacyPage({ params }: PrivacyPageProps) {
  const { locale } = await params;
  if (!isPrivacyLocale(locale)) {
    notFound();
  }
  const page = getPrivacyContent(locale);
  return (
    <main className="overflow-x-hidden">
      <section className="pt-24 pb-16 md:pt-28 md:pb-24 bg-white">
        <div className="container mx-auto px-4">
          <article className="max-w-3xl mx-auto">
            {page.blocks.map((block, index) => (
              <PrivacyBlockView key={index} block={block} />
            ))}
          </article>
        </div>
      </section>
    </main>
  );
}
