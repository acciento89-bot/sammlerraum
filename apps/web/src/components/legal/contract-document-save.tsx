"use client";
export function ContractDocumentSave({
  locale,
  receipt,
  reference,
}: {
  locale: "de" | "en";
  receipt: string;
  reference: string;
}) {
  function save() {
    const url = URL.createObjectURL(new Blob([receipt], { type: "text/plain;charset=utf-8" }));
    const a = document.createElement("a");
    a.href = url;
    a.download = "sammlerraum-vertrag-" + reference + ".txt";
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }
  return (
    <button type="button" onClick={save}>
      {locale === "de" ? "Vertragsbestätigung speichern" : "Save contract confirmation"}
    </button>
  );
}
