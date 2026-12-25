import { notFound } from "next/navigation";
import { setRequestLocale } from "next-intl/server";
import { ConsumerRightsForm } from "../../../../components/legal/consumer-rights-form";
export const dynamic = "force-dynamic";
export const metadata = { robots: { index: false, follow: true } };
export default async function ConsumerRightsPage({
  params,
}: {
  params: Promise<{ locale: string; kind: string }>;
}) {
  const { locale, kind } = await params;
  if ((locale !== "de" && locale !== "en") || (kind !== "cancel" && kind !== "withdraw"))
    notFound();
  setRequestLocale(locale);
  return (
    <section className="account-shell consumer-rights-shell">
      <ConsumerRightsForm locale={locale} kind={kind} />
    </section>
  );
}
