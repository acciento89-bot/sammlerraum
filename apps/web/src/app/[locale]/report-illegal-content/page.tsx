import { notFound } from "next/navigation";
import { setRequestLocale } from "next-intl/server";
import { DsaNoticeForm } from "../../../components/legal/dsa-notice-form";
export const dynamic = "force-dynamic";
export const metadata = { robots: { index: false, follow: true } };
export default async function ReportPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  if (locale !== "de" && locale !== "en") notFound();
  setRequestLocale(locale);
  return (
    <section className="account-shell consumer-rights-shell">
      <DsaNoticeForm locale={locale} />
    </section>
  );
}
