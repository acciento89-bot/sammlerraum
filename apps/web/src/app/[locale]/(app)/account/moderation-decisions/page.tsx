import { headers } from "next/headers";
import { redirect, notFound } from "next/navigation";
import { setRequestLocale } from "next-intl/server";
import { auth } from "../../../../../lib/auth";
import { prisma } from "@sammlerraum/db/client";
import { AccountNav } from "../../../../../components/account/account-nav";
export const dynamic = "force-dynamic";
export const revalidate = 0;
export const metadata = { robots: { index: false, follow: false } };
export default async function AccountDecisions({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  if (locale !== "de" && locale !== "en") notFound();
  setRequestLocale(locale);
  const session = await auth.api.getSession({
    headers: await headers(),
    query: { disableCookieCache: true, disableRefresh: true },
  });
  if (!session) redirect("/" + locale + "/login");
  const own = await prisma.consumerRightsRequest.findMany({
    where: { kind: "DSA_MOD", affectedUserId: session.user.id },
    select: { id: true, receipt: true },
    orderBy: { receivedAt: "desc" },
    take: 100,
  });
  return (
    <section className="account-shell consumer-rights-shell">
      <AccountNav locale={locale} />
      <h1>{locale === "de" ? "Meine Moderationsentscheidungen" : "My moderation decisions"}</h1>
      <p>
        {locale === "de"
          ? "Begründungen zu tatsächlichen Plattformmaßnahmen. Überprüfung beantragen: contact@kamilunavo.com."
          : "Reasons for actual platform measures. Request review: contact@kamilunavo.com."}
      </p>
      {!own.length && (
        <p>{locale === "de" ? "Keine Entscheidungen vorhanden." : "No decisions."}</p>
      )}
      {own.map((row) => (
        <article key={row.id} className="settings-card">
          <pre className="consumer-receipt">{row.receipt}</pre>
        </article>
      ))}
    </section>
  );
}
