import { getScopedI18n } from "@/locales/server";
import { Link } from "@/locales/navigation";
import React from "react";
import Image from "next/image";
import { contactDetails } from "@/config/contact";

export default async function Footer() {
  const t = await getScopedI18n("components.common.footer");
  return (
    <footer className="bg-sky-50 text-slate-700 py-12 border-t border-sky-100">
      <div className="container mx-auto px-4">
        <div className="bg-white rounded-panel border border-sky-100 p-8 md:p-12 shadow-xl">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
            <div>
              <h3 className=" font-semibold text-lg mb-4">{t("heading")}</h3>
              <p className="text-site-body ">{t("description")}</p>
            </div>
            <div>
              <h3 className=" font-semibold text-lg mb-4">
                {t("quickLinks.title")}
              </h3>
              <ul className="space-y-2">
                <li>
                  <Link
                    href="/about"
                    className="text-site-body hover:text-black transition-colors "
                  >
                    {t("quickLinks.links.about")}
                  </Link>
                </li>
                <li>
                  <Link
                    href="/products"
                    className="text-site-body hover:text-black transition-colors "
                  >
                    {t("quickLinks.links.products")}
                  </Link>
                </li>
                <li>
                  <Link
                    href="/services"
                    className="text-site-body hover:text-black transition-colors "
                  >
                    {t("quickLinks.links.services")}
                  </Link>
                </li>
                <li>
                  <Link
                    href="/case-studies"
                    className="text-site-body hover:text-black transition-colors "
                  >
                    {t("quickLinks.links.caseStudies")}
                  </Link>
                </li>
                <li>
                  <Link
                    href="/contact"
                    className="text-site-body hover:text-black transition-colors "
                  >
                    {t("quickLinks.links.contact")}
                  </Link>
                </li>
                {t("quickLinks.links.privacy") ? (
                  <li>
                    <Link
                      href="/privacy"
                      className="text-site-body hover:text-black transition-colors "
                    >
                      {t("quickLinks.links.privacy")}
                    </Link>
                  </li>
                ) : null}
              </ul>
            </div>
            <div>
              <h3 className=" font-semibold text-lg mb-4">
                {t("contactUs.title")}
              </h3>
              <ul className="space-y-2 text-site-body ">
                <li>
                  {t("contactUs.email")}: {contactDetails.supportEmail}
                </li>
                <li>
                  {t("contactUs.phone")}: {contactDetails.phoneNumber}
                </li>
                <li>
                  {t("contactUs.location")} <br />
                  {contactDetails.tiktokLabel}
                </li>
                <li>
                  <a
                    href={contactDetails.lineUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-block"
                  >
                    <Image
                      src={contactDetails.lineQrSrc}
                      width={100}
                      height={100}
                      alt={contactDetails.lineQrAlt}
                      className="rounded-lg"
                    />
                  </a>
                </li>
              </ul>
            </div>
          </div>
          <div className="border-t border-sky-100 mt-8 pt-8 text-center text-site-body ">
            <p>
              &copy; {new Date().getFullYear()} Reading Advantage Thailand. All
              rights reserved.
            </p>
          </div>
        </div>
      </div>
    </footer>
  );
}
