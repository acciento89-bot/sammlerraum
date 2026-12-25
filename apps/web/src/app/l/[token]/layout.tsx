import type { Metadata } from "next";
import type { ReactNode } from "react";
import "../../globals.css";
import "../../museum-archive.css";

export const metadata: Metadata = {
  robots: { index: false, follow: false },
  referrer: "no-referrer",
};

export default function ScanLayout({ children }: { children: ReactNode }) {
  return (
    <html>
      <body data-sammlerraum-theme="museum">{children}</body>
    </html>
  );
}
