"use client";
import { useState, useRef, type FormEvent } from "react";
export function DsaNoticeForm({ locale }: { locale: "de" | "en" }) {
  const de = locale === "de";
  const [exception, setException] = useState(false),
    [busy, setBusy] = useState(false),
    [error, setError] = useState(false),
    [receipt, setReceipt] = useState<string | null>(null);
  const requestKey = useRef<string | null>(null),
    lastPayload = useRef("");
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    setBusy(true);
    setError(false);
    const form = new FormData(event.currentTarget);
    const value = {
      locale,
      url: String(form.get("url") ?? ""),
      reason: String(form.get("reason") ?? ""),
      name: String(form.get("name") ?? ""),
      email: String(form.get("email") ?? ""),
      contactException: exception,
      goodFaith: form.get("goodFaith") === "on",
    };
    const canonical = JSON.stringify(value);
    if (!requestKey.current || lastPayload.current !== canonical) {
      requestKey.current = crypto.randomUUID();
      lastPayload.current = canonical;
    }
    try {
      const response = await fetch("/api/v1/dsa/notices", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ ...value, requestKey: requestKey.current }),
      });
      if (!response.ok) throw Error("Notice could not be submitted");
      const result = await response.json();
      setReceipt(result.receipt);
    } catch {
      setError(true);
    } finally {
      setBusy(false);
    }
  }
  function download() {
    if (!receipt) return;
    const url = URL.createObjectURL(new Blob([receipt], { type: "text/plain;charset=utf-8" }));
    const a = document.createElement("a");
    a.href = url;
    a.download = "sammlerraum-meldung.txt";
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }
  return (
    <section className="settings-card consumer-rights-card">
      <h1>{de ? "Rechtswidrige Inhalte melden" : "Report illegal content"}</h1>
      <p>
        {de
          ? "Melde eine konkrete öffentlich zugängliche Sammlerraum-Seite, ohne dich anzumelden. Beschreibe, warum du den Inhalt für rechtswidrig hältst. Keine Passwörter oder Zahlungsdaten angeben."
          : "Report an exact public Sammlerraum page without signing in. Explain why you believe the content is illegal. Do not enter passwords or payment details."}
      </p>
      <a href={"/legal/" + locale + "/platform"}>
        {de ? "Kontakt und Moderation" : "Contact and moderation"}
      </a>
      {receipt ? (
        <>
          <pre className="consumer-receipt" role="status">
            {receipt}
          </pre>
          <button onClick={download}>
            {de ? "Bestätigung speichern" : "Save acknowledgement"}
          </button>
        </>
      ) : (
        <form className="consumer-rights-form" onSubmit={submit}>
          <label>
            {de ? "Genaue URL des beanstandeten Inhalts" : "Exact URL of the reported content"}
            <input
              name="url"
              type="url"
              maxLength={1800}
              placeholder="https://sammlerraum.de/…"
              required
            />
          </label>
          <label>
            {de
              ? "Begründung (ggf. weitere Angaben zur Fundstelle)"
              : "Explanation (including further location details if needed)"}
            <textarea name="reason" minLength={20} maxLength={2500} required />
          </label>
          <label>
            <input
              type="checkbox"
              checked={exception}
              onChange={(event) => setException(event.target.checked)}
            />
            {de
              ? "Gesetzliche Ausnahme: Die Meldung betrifft Straftaten gemäß Art. 3–7 Richtlinie 2011/93/EU; Name und E-Mail sind nicht erforderlich."
              : "Statutory exception: the notice concerns offences in Articles 3–7 of Directive 2011/93/EU; name and email are not required."}
          </label>
          <label>
            {de ? "Name" : "Name"}
            <input name="name" required={!exception} maxLength={160} />
          </label>
          <label>
            {de ? "E-Mail für Empfang und Entscheidung" : "Email for acknowledgement and decision"}
            <input type="email" name="email" required={!exception} maxLength={254} />
          </label>
          <label>
            <input type="checkbox" name="goodFaith" required />
            {de
              ? "Ich bin in gutem Glauben überzeugt, dass meine Angaben und Ausführungen richtig und vollständig sind."
              : "I believe in good faith that the information and allegations contained in this notice are accurate and complete."}
          </label>
          {error && (
            <p role="alert">
              {de
                ? "Meldung nicht bestätigt. Bitte erneut versuchen oder per E-Mail an contact@kamilunavo.com melden."
                : "Notice not confirmed. Retry or report via contact@kamilunavo.com."}
            </p>
          )}
          <button type="submit" disabled={busy}>
            {de ? "Meldung absenden" : "Submit notice"}
          </button>
        </form>
      )}
    </section>
  );
}
