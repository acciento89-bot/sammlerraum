"use client";
import { useState, useRef } from "react";
import type { ConsumerReceipt } from "@sammlerraum/contracts/consumer-rights";
export function ConsumerRightsForm({
  kind,
  locale,
}: {
  kind: "cancel" | "withdraw";
  locale: "de" | "en";
}) {
  const de = locale === "de",
    cancel = kind === "cancel";
  const [mode, setMode] = useState<"ORDINARY" | "EXTRAORDINARY">("ORDINARY");
  const [busy, setBusy] = useState(false),
    [error, setError] = useState(""),
    [receipt, setReceipt] = useState<ConsumerReceipt | null>(null);
  const requestKey = useRef<string | null>(null);
  const submittedBody = useRef<string | null>(null);
  const flight = useRef(false);
  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (flight.current) return;
    flight.current = true;
    setBusy(true);
    setError("");
    const form = new FormData(event.currentTarget);
    const fields = {
      locale,
      kind: cancel ? "CANCEL" : "WITHDRAW",
      name: String(form.get("name") ?? ""),
      contract: String(form.get("contract") ?? ""),
      email: String(form.get("email") ?? ""),
      ...(cancel
        ? {
            cancellationType: mode,
            reason: mode === "EXTRAORDINARY" ? String(form.get("reason") ?? "") : "",
            desiredEnd: String(form.get("desiredEnd") ?? ""),
          }
        : {}),
    };
    const bodyKey = JSON.stringify(fields);
    if (!requestKey.current || submittedBody.current !== bodyKey) {
      requestKey.current = crypto.randomUUID();
      submittedBody.current = bodyKey;
    }
    try {
      const response = await fetch("/api/v1/consumer-rights", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ ...fields, requestKey: requestKey.current }),
        cache: "no-store",
      });
      if (!response.ok) throw Error();
      const value = (await response.json()) as ConsumerReceipt;
      if (!value.id || !value.receipt || !value.receivedAt) throw Error();
      setReceipt(value);
    } catch {
      setError(
        de
          ? "Die Übermittlung konnte nicht bestätigt werden. Bitte versuche es erneut oder sende deine Erklärung direkt an contact@kamilunavo.com. Behalte deine Angaben."
          : "We could not confirm submission. Please retry or send your declaration directly to contact@kamilunavo.com. Keep your details.",
      );
    } finally {
      flight.current = false;
      setBusy(false);
    }
  }
  function download() {
    if (!receipt) return;
    const url = URL.createObjectURL(
      new Blob([receipt.receipt], { type: "text/plain;charset=utf-8" }),
    );
    const link = document.createElement("a");
    link.href = url;
    link.download = "Sammlerraum-" + receipt.id + ".txt";
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }
  if (receipt)
    return (
      <article className="settings-card consumer-receipt" role="status">
        <h2>{de ? "Erklärung eingegangen" : "Declaration received"}</h2>
        <p>
          {de
            ? "Bitte speichere deine Eingangsbestätigung. Die elektronische Bestätigung wurde zur Zustellung an deine angegebene Adresse vorgemerkt. Ein bestehender Vertrag wird nicht ungeprüft verändert."
            : "Save your acknowledgement. An electronic acknowledgement has been queued for delivery to the address you supplied. Existing agreements are not changed without verification."}
        </p>
        <pre>{receipt.receipt}</pre>
        <button type="button" onClick={download}>
          {de
            ? "Eingangsbestätigung als Textdatei speichern"
            : "Save acknowledgement as a text file"}
        </button>
      </article>
    );
  const title = cancel
    ? de
      ? "Verträge hier kündigen"
      : "Cancel contracts here"
    : de
      ? "Vertrag widerrufen"
      : "Withdraw from contract";
  return (
    <section className="settings-card consumer-rights-card">
      <h1>{title}</h1>
      <p>
        {de
          ? "Dieses Formular ist ohne Anmeldung nutzbar. Es übermittelt deine Erklärung an Sammlerraum. Gib nur die zur Zuordnung erforderlichen Informationen an; keine Passwörter oder Zahlungsdaten."
          : "This form is available without signing in. It sends your declaration to Sammlerraum. Provide only the information needed to identify the agreement; no passwords or payment details."}
      </p>
      <form className="consumer-rights-form" onSubmit={submit}>
        {cancel && (
          <label>
            {de ? "Art der Kündigung" : "Type of cancellation"}
            <select
              value={mode}
              onChange={(event) =>
                setMode(event.target.value === "EXTRAORDINARY" ? "EXTRAORDINARY" : "ORDINARY")
              }
            >
              <option value="ORDINARY">
                {de ? "Ordentliche Kündigung" : "Ordinary cancellation"}
              </option>
              <option value="EXTRAORDINARY">
                {de ? "Außerordentliche Kündigung" : "Extraordinary cancellation"}
              </option>
            </select>
          </label>
        )}
        {cancel && mode === "EXTRAORDINARY" && (
          <label>
            {de ? "Kündigungsgrund" : "Reason for extraordinary cancellation"}
            <textarea required name="reason" maxLength={1200} rows={3} />
          </label>
        )}
        <label>
          {de ? "Vor- und Nachname" : "Full name"}
          <input name="name" autoComplete="name" required maxLength={160} />
        </label>
        <label>
          {de
            ? "Vertrag oder Vertragsnummer (z. B. Abo und Konto-E-Mail)"
            : "Agreement or reference (e.g. subscription and account email)"}
          <textarea name="contract" required maxLength={600} rows={3} />
        </label>
        {cancel && (
          <label>
            {de
              ? "Gewünschtes Vertragsende (leer = frühestmöglich)"
              : "Requested termination date (blank = earliest possible)"}
            <input name="desiredEnd" type="date" />
          </label>
        )}
        <label>
          {de ? "E-Mail für die Eingangsbestätigung" : "Email for acknowledgement"}
          <input name="email" type="email" autoComplete="email" required maxLength={254} />
        </label>
        <p>
          {de
            ? "Mit der folgenden Schaltfläche übermittelst du die oben bezeichnete Erklärung."
            : "Use the button below to submit the declaration specified above."}
        </p>
        <button type="submit" disabled={busy}>
          {cancel
            ? de
              ? "jetzt kündigen"
              : "cancel now"
            : de
              ? "Widerruf bestätigen"
              : "confirm withdrawal"}
        </button>
        {busy && <p role="status">{de ? "Wird übermittelt …" : "Submitting …"}</p>}
        {error && <p role="alert">{error}</p>}
      </form>
      <p>
        <a href="mailto:contact@kamilunavo.com">
          {de ? "Kontakt bei Fragen" : "Contact for questions"}
        </a>{" "}
        · <a href={"/legal/" + locale + "/privacy"}>{de ? "Datenschutz" : "Privacy"}</a>
      </p>
      <noscript>
        <p>
          {de
            ? "Falls die Online-Übermittlung nicht verfügbar ist, sende deine Erklärung an contact@kamilunavo.com."
            : "If online submission is unavailable, contact contact@kamilunavo.com with your declaration."}
        </p>
      </noscript>
    </section>
  );
}
