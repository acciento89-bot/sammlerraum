import { NextIntlClientProvider } from "next-intl";
import { getMessages } from "next-intl/server";
import type { Metadata } from "next";
import type { ReactNode } from "react";
import { headers } from "next/headers";
import { selectLocale } from "../../i18n/routing";
import "../globals.css";
import "../collector-design.css";
import "../collector-hub.css";
import "../museum-archive.css";
export const metadata: Metadata = {
  title: "Sammlerraum · Geteilte Auswahl",
  robots: { index: false, follow: false },
  referrer: "no-referrer",
};
export default async function ShareLayout({ children }: { children: ReactNode }) {
  const h = await headers(),
    cookie = h.get("cookie")?.match(/(?:^|;\s*)NEXT_LOCALE=(de|en)(?:;|$)/)?.[1];
  const locale = selectLocale(cookie, h.get("accept-language"));
  const messages = await getMessages({ locale });
  return (
    <html lang={locale}>
      <body data-sammlerraum-theme="museum">
        <NextIntlClientProvider locale={locale} messages={messages}>
          {children}
        </NextIntlClientProvider>
      </body>
    </html>
  );
}
