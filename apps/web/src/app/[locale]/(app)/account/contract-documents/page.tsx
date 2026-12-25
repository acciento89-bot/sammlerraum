import { headers } from "next/headers";
import { redirect, notFound } from "next/navigation";
import { setRequestLocale } from "next-intl/server";
import { auth } from "../../../../../lib/auth";
import { prisma } from "@sammlerraum/db/client";
import { AccountNav } from "../../../../../components/account/account-nav";
import { ContractDocumentSave } from "../../../../../components/legal/contract-document-save";
export const dynamic = "force-dynamic";
export const revalidate = 0;
export const metadata = { robots: { index: false, follow: false } };
export default async function AccountContractDocuments({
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
    where: { kind: "CONTRACT", affectedUserId: session.user.id },
    select: { id: true, receipt: true },
    orderBy: { receivedAt: "desc" },
    take: 100,
  });
  return (
    <section className="account-shell consumer-rights-shell">
      <AccountNav locale={locale} />
      <h1>{locale === "de" ? "Meine Vertragsbestätigungen" : "My contract confirmations"}</h1>
      <p>
        {locale === "de"
          ? "Bestätigungen neuer, überprüfter Direktverträge. Frühere Abonnements bleiben unverändert."
          : "Confirmations of new verified direct contracts. Earlier subscriptions remain unchanged."}
      </p>
      {!own.length && (
        <p>
          {locale === "de"
            ? "Keine neuen Vertragsbestätigungen vorhanden."
            : "No new contract confirmations."}
        </p>
      )}
      {own.map((row) => (
        <article key={row.id} className="settings-card">
          <pre className="consumer-receipt">{row.receipt}</pre>
          <ContractDocumentSave locale={locale} receipt={row.receipt} reference={row.id} />
        </article>
      ))}
    </section>
  );
}
