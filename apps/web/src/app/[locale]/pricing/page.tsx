import { StructuredData } from "../../../components/seo/structured-data";
import { websiteJsonLd } from "../../../seo/structured-data";
import { siteOrigin } from "../../../seo/page-metadata";
import Link from "next/link";
import { notFound } from "next/navigation";
import { marketingMetadata } from "../../../seo/page-metadata";
import { isPublicLocale } from "../../../seo/public-pages";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { publicBillingCatalog } from "../../../lib/billing-ui-runtime";
import {
  consumerPublicBusinessPhone,
  consumerCheckoutAvailable,
} from "@sammlerraum/config/consumer-rights";
import { PricePlans } from "../../../components/billing/price-plans";
export const dynamic = "force-dynamic";
export const revalidate = 0;
export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  if (!isPublicLocale(locale)) notFound();
  return {
    ...marketingMetadata("pricing", locale),
    robots: { index: locale === "en", follow: true },
  };
}
export default async function PricingPage({
  params,
}: {
  params: Promise<{ locale: "de" | "en" }>;
}) {
  const { locale } = await params;
  setRequestLocale(locale);
  const [t, catalog] = await Promise.all([getTranslations("Billing"), publicBillingCatalog()]);
  return (
    <section className="account-shell billing-shell">
      <StructuredData value={websiteJsonLd(siteOrigin().origin)} />
      <p className="eyebrow">{t("eyebrow")}</p>
      <h1>{t("pricingTitle")}</h1>
      <p className="form-intro">{t("pricingIntro")}</p>
      <section
        className="management-card"
        aria-label={locale === "de" ? "Vertragsinformationen" : "Contract information"}
      >
        <h2>{locale === "de" ? "Vor dem Kauf" : "Before purchase"}</h2>
        <p>
          Piotr Kaminski – Kamilunavo, Otto-Braun-Straße 14, 40595 Düsseldorf ·{" "}
          <a href="mailto:contact@kamilunavo.com">contact@kamilunavo.com</a>
          {" · "}
          <a href={consumerPublicBusinessPhone.href}>{consumerPublicBusinessPhone.display}</a>
        </p>
        <p>
          {locale === "de"
            ? "Digitale Dienstleistung, kein Versand. Gesamtpreis einschließlich Steuern und Zahlungsbedingungen werden vor einer zahlungspflichtigen Bestellung in Stripe angezeigt. Gesetzliche Mängel- und Widerrufsrechte bleiben unberührt."
            : "Digital service, no shipping. Total including taxes and payment terms are shown before a paid order in Stripe. Statutory defect and withdrawal rights remain unaffected."}
        </p>
        {!consumerCheckoutAvailable(process.env, "MONTHLY") && (
          <p role="status">
            {locale === "de"
              ? "Neue direkte Premium-Abschlüsse sind vorübergehend nicht verfügbar. Bestehende Verträge bleiben verwaltbar."
              : "New direct Premium purchases are temporarily unavailable. Existing subscriptions remain manageable."}
          </p>
        )}
        <div className="consumer-rights-links">
          <Link href={`/legal/${locale}/terms`}>
            {locale === "de" ? "Vertragsinformationen" : "Contract information"}
          </Link>
          <Link href={`/legal/${locale}/withdrawal`}>
            {locale === "de" ? "Widerrufsbelehrung" : "Withdrawal information"}
          </Link>
          <Link href={`/${locale}/consumer-rights/cancel`}>
            {locale === "de" ? "Verträge hier kündigen" : "Cancel contracts here"}
          </Link>
          <Link href={`/${locale}/consumer-rights/withdraw`}>
            {locale === "de" ? "Vertrag widerrufen" : "Withdraw from contract"}
          </Link>
        </div>
      </section>
      <PricePlans locale={locale} policy={catalog.policy} offers={catalog.offers} />
      <p>
        <Link href={`/${locale}/account/billing`}>{t("viewAccount")}</Link>
      </p>
    </section>
  );
}
