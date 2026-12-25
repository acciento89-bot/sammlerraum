import { consumerPublicBusinessPhone } from "@sammlerraum/config/consumer-rights";
import { isPublicLocale } from "./public-pages";
export { legalHref, legalLocaleHref, type LegalDocumentKind } from "./legal-routes";

type OptionalIntegrations = { ai: boolean; billing: boolean; market: boolean };
type LegalSection = {
  id: string;
  title: string;
  paragraphs: string[];
  links?: { label: string; href: string }[];
};
export type LegalDocument = {
  title: string;
  updated: string;
  sections: LegalSection[];
};

const email = { label: "contact@kamilunavo.com", href: "mailto:contact@kamilunavo.com" };
const controller = (de: boolean): LegalSection => ({
  id: "controller",
  title: de ? "Verantwortlicher und Kontakt" : "Controller and contact",
  paragraphs: [
    "Piotr Kaminski – Kamilunavo",
    de
      ? "Einzelunternehmen · Otto-Braun-Straße 14 · 40595 Düsseldorf · Deutschland"
      : "Sole proprietorship · Otto-Braun-Straße 14 · 40595 Düsseldorf · Germany",
  ],
  links: [email],
});

function optionalSection(de: boolean, flags: OptionalIntegrations): LegalSection {
  return {
    id: "optional",
    title: de ? "Optionale externe Funktionen" : "Optional external features",
    paragraphs: de
      ? [
          flags.ai
            ? "Wenn du eine KI-Bildanalyse ausdrücklich startest, werden das ausgewählte verarbeitete Bild und begrenzte Erkennungshinweise an OpenAI übermittelt. Das Projekt verwendet globale Verarbeitung; eine Verarbeitung in den USA ist möglich. Wir fordern keine Speicherung der Analyseantworten an (store: false); dies schließt die Sicherheitsaufbewahrung des Anbieters nicht aus. Das Ergebnis ist ein Vorschlag; Änderungen an deiner Sammlung bestätigst du selbst. Lade dafür keine unnötigen personenbezogenen Angaben hoch."
            : "Die optionale OpenAI-Bildanalyse ist derzeit nicht aktiviert. Es werden dafür keine Sammlungsbilder automatisch an OpenAI gesendet.",
          flags.billing
            ? "Wenn du einen angebotenen Premium-Kauf oder die Zahlungsverwaltung startest, verarbeitet Stripe die dafür erforderlichen Kunden-, Zahlungs- und Abonnementdaten. Zahlungsdetails gibst du bei Stripe ein; Sammlerraum erhält Zuordnungen und Zahlungs-/Tarifstatus, keine vollständigen Kartendaten."
            : "Die Zahlungsabwicklung über Stripe ist derzeit nicht aktiviert. Diese Datenschutzhinweise lösen keinen Kauf und kein Abonnement aus.",
          flags.market
            ? "Freigeschaltete Marktpreisfunktionen fragen aktivierte Anbieter anhand produktbezogener Kennungen ab. Persönliche Notizen und private Dokumente werden nicht für Marktpreisabfragen übertragen. Die jeweilige Quelle wird am Ergebnis angegeben."
            : "Externe Marktpreisabfragen sind derzeit nicht aktiviert. Persönliche Sammlungsinhalte werden dafür nicht automatisch an Marktanbieter übertragen.",
        ]
      : [
          flags.ai
            ? "When you explicitly start image analysis, the selected processed image and limited identification context are sent to OpenAI. The project uses global processing, which may take place in the USA. We request no storage of analysis responses (store: false); this does not exclude provider security retention. Results are suggestions; you approve changes to your collection. Do not upload unnecessary personal information for analysis."
            : "Optional OpenAI image analysis is not enabled. Collection images are not automatically sent to OpenAI for this feature.",
          flags.billing
            ? "When you start an available Premium purchase or payment-management flow, Stripe processes the necessary customer, payment and subscription information. Payment details are entered with Stripe; Sammlerraum receives references and payment/plan status, not complete card details."
            : "Stripe payment processing is not enabled. This privacy notice does not start a purchase or subscription.",
          flags.market
            ? "Enabled market-price features query activated providers using product identifiers. Personal notes and private documents are not sent with market-price queries. The source is identified with the result."
            : "External market-price queries are not enabled. Private collection content is not automatically sent to market providers for this feature.",
        ],
    links: [
      { label: "OpenAI privacy", href: "https://openai.com/policies/privacy-policy/" },
      { label: "Stripe privacy", href: "https://stripe.com/privacy" },
    ],
  };
}

export function legalDocument(
  locale: string,
  kind: string,
  flags: OptionalIntegrations = { ai: false, billing: false, market: false },
): LegalDocument | null {
  if (
    !isPublicLocale(locale) ||
    !["privacy", "imprint", "terms", "withdrawal", "platform"].includes(kind)
  )
    return null;
  const de = locale === "de";
  const phone = {
    label: (de ? "Telefon: " : "Phone: ") + consumerPublicBusinessPhone.display,
    href: consumerPublicBusinessPhone.href,
  };
  if (kind === "platform")
    return {
      title: de ? "Kontaktstelle und Inhaltsmoderation" : "Contact point and content moderation",
      updated: "2026-12-25",
      sections: [
        controller(de),
        {
          id: "contact-point",
          title: de ? "Behörden- und Nutzerkontaktstelle" : "Authority and user contact point",
          paragraphs: de
            ? [
                "Elektronische Kontaktstelle für Nutzer, Behörden der Mitgliedstaaten, Europäische Kommission und Europäisches Gremium für digitale Dienste: contact@kamilunavo.com. Kommunikation ist auf Deutsch und Englisch möglich. Anfragen werden von Menschen bearbeitet; die Kontaktaufnahme ist nicht ausschließlich automatisiert.",
              ]
            : [
                "Electronic contact point for recipients, Member State authorities, the European Commission and the European Board for Digital Services: contact@kamilunavo.com. Communication is possible in German and English. Requests are handled by people; contact is not exclusively automated.",
              ],
          links: [email],
        },
        {
          id: "rules",
          title: de ? "Regeln und Prüfung" : "Rules and review",
          paragraphs: de
            ? [
                "Öffentlich geteilte Sammlungsinhalte, Profile und Kommentare dürfen keine rechtswidrigen Inhalte, Belästigung oder Spam enthalten. Meldungen werden geprüft; berechtigte Beschränkungen werden einzeln begründet. Beschränkungen müssen angemessen und verhältnismäßig sein; berechtigte Interessen und Grundrechte aller Beteiligten sind zu berücksichtigen. Entscheidungen werden nicht allein aufgrund einer Meldung automatisch getroffen.",
              ]
            : [
                "Publicly shared collection content, profiles and comments must not contain illegal content, harassment or spam. Notices are reviewed; justified restrictions receive individualized reasons. Restrictions must be appropriate and proportionate, taking account of the legitimate interests and fundamental rights of all parties. A report alone does not trigger an automatic decision.",
              ],
        },
        {
          id: "notice",
          title: de ? "Melden und Überprüfung beantragen" : "Report and request review",
          paragraphs: de
            ? [
                "Meldungen sind ohne Konto über das öffentliche Formular möglich. Wir bestätigen den Eingang und teilen, sofern eine Kontaktadresse vorliegt, die Entscheidung mit. Betroffene können über die Kontaktstelle eine manuelle Überprüfung beantragen. Weitere gesetzliche und gerichtliche Rechtsbehelfe sowie eine Beschwerde nach Art. 53 DSA bei der zuständigen Koordinierungsstelle bleiben unberührt.",
              ]
            : [
                "Anyone may report without an account using the public form. We acknowledge receipt and communicate the decision where contact information is available. Affected users may request manual review via the contact point. Other statutory and judicial remedies and an Article 53 DSA complaint to the competent Digital Services Coordinator remain available.",
              ],
          links: [
            {
              label: de ? "Rechtswidrige Inhalte melden" : "Report illegal content",
              href: "/" + locale + "/report-illegal-content",
            },
            email,
          ],
        },
        {
          id: "data",
          title: de ? "Daten von Meldungen" : "Notice data",
          paragraphs: de
            ? [
                "Wir verarbeiten Meldungsdaten, Fundstelle, Begründung, Kontakt, Eingangszeit und Entscheidung für Prüfung, gesetzliche Pflichten und Rechtsbehelfe. Rechtsgrundlage: Art. 6 Abs. 1 lit. c DSGVO, soweit gesetzlich erforderlich, sonst lit. f bei berechtigtem Interesse an sicheren Diensten und Rechtsverteidigung. Kein Versand vertraulicher Angaben an unbeteiligte Personen. Speicherung nur für erforderliche Dauer.",
              ]
            : [
                "We process notice details, location, reasons, contact, receipt time and decision for review, statutory duties and legal remedies. Legal basis: Article 6(1)(c) GDPR where legally required, otherwise (f) for legitimate interests in safe services and legal defence. No disclosure of confidential details to uninvolved persons. Retention only as needed.",
              ],
        },
      ],
    };
  if (kind === "terms" || kind === "withdrawal") {
    const rightsLinks = [
      {
        label: de ? "Verträge hier kündigen" : "Cancel contracts here",
        href: `/${locale}/consumer-rights/cancel`,
      },
      {
        label: de ? "Vertrag widerrufen" : "Withdraw from contract",
        href: `/${locale}/consumer-rights/withdraw`,
      },
      { label: de ? "Preise und Funktionen" : "Prices and features", href: `/${locale}/pricing` },
      email,
    ];
    const provider = controller(de);
    provider.links = [...(provider.links ?? []), phone];
    if (kind === "withdrawal")
      return {
        title: de ? "Widerrufsbelehrung" : "Withdrawal information",
        updated: "2026-12-25",
        sections: [
          provider,
          {
            id: "withdraw-right",
            title: de ? "Widerrufsrecht" : "Right of withdrawal",
            paragraphs: de
              ? [
                  "Verbraucher haben bei einem online abgeschlossenen Fernabsatzvertrag grundsätzlich das Recht, binnen vierzehn Tagen ohne Angabe von Gründen zu widerrufen. Die Frist beträgt bei Dienstleistungen grundsätzlich vierzehn Tage ab Vertragsschluss.",
                  "Um dein Widerrufsrecht auszuüben, musst du uns (Piotr Kaminski – Kamilunavo, Otto-Braun-Straße 14, 40595 Düsseldorf, Deutschland, contact@kamilunavo.com) durch eine eindeutige Erklärung (z. B. Brief oder E-Mail) informieren. Du kannst auch die elektronische Widerrufsfunktion nutzen. Die rechtzeitige Absendung genügt zur Fristwahrung.",
                ]
              : [
                  "Consumers generally have fourteen days to withdraw from an online distance contract without giving a reason. For services, the period generally begins when the contract is concluded.",
                  "To exercise your right, inform us (Piotr Kaminski – Kamilunavo, Otto-Braun-Straße 14, 40595 Düsseldorf, Germany, contact@kamilunavo.com) by a clear declaration, for example by post or email. You may also use the electronic withdrawal function. Sending your declaration in time preserves the deadline.",
                ],
            links: rightsLinks,
          },
          {
            id: "consequences",
            title: de ? "Folgen des Widerrufs" : "Effects of withdrawal",
            paragraphs: de
              ? [
                  "Bei wirksamem Widerruf erstatten wir die erhaltenen Zahlungen grundsätzlich unverzüglich und spätestens binnen vierzehn Tagen ab Eingang der Erklärung. Wir verwenden grundsätzlich dasselbe Zahlungsmittel, sofern nichts anderes ausdrücklich vereinbart wurde, und berechnen dafür keine Entgelte. Wurde ein vorzeitiger Leistungsbeginn ausdrücklich verlangt, kann bei Vorliegen der gesetzlichen Voraussetzungen ein angemessener Betrag für die bis zum Widerruf erbrachte Leistung anfallen. Zwingende gesetzliche Rechte bleiben unberührt.",
                ]
              : [
                  "For a valid withdrawal, we generally refund payments without undue delay and no later than fourteen days after receipt of the declaration, using the same payment method unless expressly agreed otherwise, without fees. Where early performance was expressly requested, a proportionate amount may be owed for services already supplied if all statutory conditions are met. Mandatory statutory rights remain unaffected.",
                ],
          },
          {
            id: "model-form",
            title: de
              ? "Muster-Widerrufsformular (freiwillig)"
              : "Model withdrawal form (optional)",
            paragraphs: de
              ? [
                  "An: Piotr Kaminski – Kamilunavo, Otto-Braun-Straße 14, 40595 Düsseldorf, Deutschland, contact@kamilunavo.com.",
                  "Hiermit widerrufe ich den von mir abgeschlossenen Vertrag über folgende Dienstleistung: [Bezeichnung]; bestellt am: [Datum]; Name und Anschrift; Datum; Unterschrift (nur bei Mitteilung auf Papier).",
                ]
              : [
                  "To: Piotr Kaminski – Kamilunavo, Otto-Braun-Straße 14, 40595 Düsseldorf, Germany, contact@kamilunavo.com.",
                  "I hereby withdraw from my contract for the following service: [description]; ordered on: [date]; name and address; date; signature (paper notices only).",
                ],
            links: rightsLinks,
          },
        ],
      };
    return {
      title: de
        ? "Nutzungsbedingungen und Vertragsinformationen"
        : "Terms and contract information",
      updated: "2026-12-25",
      sections: [
        provider,
        {
          id: "service",
          title: de ? "Dienst und Zugang" : "Service and access",
          paragraphs: de
            ? [
                "Sammlerraum ist eine browserbasierte digitale Dienstleistung zum Verwalten, Dokumentieren und Teilen von Sammlungen. Die aktuellen Free- und Premium-Leistungen sowie Limits stehen auf der Preisseite. Für kontogebundene Funktionen sind ein Konto, Internetzugang und ein unterstützter aktueller Browser erforderlich. Premium-Zugriff wird nach bestätigter Zahlung freigeschaltet.",
              ]
            : [
                "Sammlerraum is a browser-based digital service for managing, documenting and sharing collections. Current Free and Premium features and limits are on the pricing page. Account functions require an account, internet access and a supported current browser. Premium access is activated following confirmed payment.",
              ],
          links: [rightsLinks[2]!],
        },
        {
          id: "pricing",
          title: de
            ? "Preis, Vertragsabschluss und Zahlungen"
            : "Price, contract conclusion and payment",
          paragraphs: de
            ? [
                "Beim direkten Webkauf wird die Abrechnung über Stripe abgewickelt. Die Preisseite zeigt die verfügbaren Tarife und ihre Abrechnungszeiträume; vor der zahlungspflichtigen Bestellung müssen Gesamtpreis einschließlich Steuern, Zahlungsart und Vertragsbedingungen im Checkout angezeigt werden. Die Auswahl eines Tarifs allein löst keine Zahlung aus. Kein Versand, keine zusätzlichen Lieferkosten.",
              ]
            : [
                "Direct web purchases use Stripe billing. Available plans and billing periods are displayed on the pricing page; the checkout must show the total including taxes, payment method and terms before a binding paid order. Selecting a plan alone does not charge you. No shipping or additional delivery cost.",
              ],
        },
        {
          id: "duration",
          title: de ? "Laufzeit, Verlängerung und Beendigung" : "Term, renewal and termination",
          paragraphs: de
            ? [
                "Bei neu angebotenen monatlichen Direktabonnements ist der Vertrag auf laufende Nutzung mit monatlicher Abrechnung und Kündigung spätestens zum Ende des laufenden Abrechnungszeitraums ausgelegt. Eine Jahrespreisoption allein ist kein neuer Jahresvertrag; der direkte Neukauf eines jährlich automatisch verlängernden Tarifs bleibt bis zur Prüfung der Vertrags- und Abrechnungsbedingungen gesperrt. Für bereits abgeschlossene Verträge bleiben der konkrete Vertrag und die zwingenden gesetzlichen Rechte maßgeblich; insbesondere bei einer stillschweigenden Verlängerung sind die gesetzlichen Kündigungsrechte zu beachten.",
                "Du kannst die Kündigungsfunktion ohne Anmeldung nutzen. Die Erklärung wird sofort gespeichert und elektronisch bestätigt. Bei fehlendem Enddatum gilt grundsätzlich der frühestmögliche Zeitpunkt. Wir prüfen die Vertragszuordnung; die Erklärung selbst geht mit Übermittlung zu.",
              ]
            : [
                "New monthly direct subscriptions are intended for ongoing use with monthly billing and cancellation no later than the end of the current billing period. Displaying an annual price does not create a contract; new direct purchases of annually renewing plans remain disabled until contract and billing terms are reviewed. Existing agreements and mandatory statutory rights remain applicable, including statutory cancellation rights following automatic renewal.",
                "Use the cancellation function without signing in. The declaration is recorded immediately and acknowledged electronically. If no end date is provided, the earliest possible date generally applies. We check the matching agreement; the declaration is received upon submission.",
              ],
          links: rightsLinks,
        },
        {
          id: "consumer",
          title: de ? "Verbraucherrechte und Beschwerden" : "Consumer rights and complaints",
          paragraphs: de
            ? [
                "Gesetzliche Mängelrechte für digitale Inhalte und Dienstleistungen einschließlich gesetzlich erforderlicher Aktualisierungen bleiben unberührt. Für Fragen zu Funktion, Zahlungen, Kündigung oder Widerruf ist der oben genannte Geschäftskontakt erreichbar. Zusätzliche Garantien werden hier nicht zugesagt.",
              ]
            : [
                "Statutory remedies for defects in digital content and services, including legally required updates, remain unaffected. The business contact above handles service questions, payment concerns, cancellation and withdrawal. No additional guarantee is promised here.",
              ],
          links: [
            {
              label: de ? "Widerrufsbelehrung" : "Withdrawal information",
              href: `/legal/${locale}/withdrawal`,
            },
            email,
          ],
        },
      ],
    };
  }
  if (kind === "imprint") {
    return {
      title: de ? "Impressum" : "Legal notice",
      updated: "2026-12-25",
      sections: [
        controller(de),
        {
          id: "supplier",
          title: de ? "Angaben zum Diensteanbieter" : "Service provider information",
          paragraphs: [
            de
              ? "Angaben gemäß § 5 Digitale-Dienste-Gesetz (DDG)."
              : "Provider information under section 5 of the German Digital Services Act (DDG).",
            de
              ? "Wirtschafts-Identifikationsnummer: DE464473083-00001"
              : "German economic identification number: DE464473083-00001",
            de
              ? "Wir sind weder bereit noch verpflichtet, an Streitbeilegungsverfahren vor einer Verbraucherschlichtungsstelle teilzunehmen."
              : "We are neither willing nor obliged to participate in dispute-resolution proceedings before a consumer arbitration board.",
          ],
          links: [phone],
        },
      ],
    };
  }
  return {
    title: de ? "Datenschutzerklärung" : "Privacy notice",
    updated: "2026-12-25",
    sections: [
      { ...controller(de), links: [email, phone] },
      {
        id: "account",
        title: de ? "Konto, Anmeldung und Sicherheit" : "Account, sign-in and security",
        paragraphs: de
          ? [
              "Für dein Konto verarbeiten wir Name, E-Mail-Adresse, Profilangaben und die von dir gewählte Anmeldemethode. Passwörter werden als Hash verarbeitet. Bei Google- oder Apple-Anmeldung erhalten wir die zur Anmeldung erforderliche Anbieterkennung und freigegebene Basisprofil-/E-Mail-Angaben; Apple kann eine Weiterleitungsadresse bereitstellen. Diese Anmeldung ist freiwillig. Bei Passkeys verarbeiten wir den öffentlichen Schlüssel; die biometrische Prüfung erfolgt auf deinem Gerät.",
              "Technisch erforderliche Sitzungsdaten, Browser-/Geräteangaben, Verbindungsdaten und Sicherheitsereignisse dienen Anmeldung, Missbrauchsschutz und der Verwaltung deiner Sitzungen. Sicherheits- und Bestätigungslinks sind zeitlich begrenzt; Bestätigungs- und Passwort-Reset-Links gelten höchstens eine Stunde. Die Spracheinstellung wird bei Auswahl der Startsprache bis zu einem Jahr gespeichert. Wir setzen keine eigenen Werbe- oder Analyse-Tracker ein.",
              "Die Verarbeitung zur Bereitstellung des angeforderten Kontos und seiner Funktionen erfolgt nach Art. 6 Abs. 1 lit. b DSGVO, Sicherheits- und Betriebsmaßnahmen nach Art. 6 Abs. 1 lit. f DSGVO. Erforderliche Anmeldedaten werden für die Kontonutzung benötigt; zusätzliche Profilangaben sind freiwillig.",
            ]
          : [
              "We process your name, email address, profile information and chosen sign-in method for your account. Passwords are processed as hashes. Google or Apple sign-in provides the identifier and permitted basic profile/email information needed for sign-in; Apple may provide a relay address. Social sign-in is optional. For passkeys we process the public key; biometric checks take place on your device.",
              "Necessary session data, browser/device information, connection data and security events support sign-in, abuse prevention and session management. Security links expire; verification and password-reset links are valid for no more than one hour. The language preference selected on a localized home page is stored for up to one year. We do not use our own advertising or analytics trackers.",
              "Account functionality you request is processed under Article 6(1)(b) GDPR; security and operational measures under Article 6(1)(f). Required sign-in data is necessary to use an account; additional profile details are voluntary.",
            ],
        links: [
          { label: "Google privacy", href: "https://policies.google.com/privacy" },
          { label: "Apple privacy", href: "https://www.apple.com/legal/privacy/" },
        ],
      },
      {
        id: "collections",
        title: de
          ? "Sammlungen, Freigaben und Öffentlichkeit"
          : "Collections, sharing and public content",
        paragraphs: de
          ? [
              "Wir speichern die von dir angelegten Sammlungen, Objekte, Bilder, Dokumente, Werte, Notizen, Kommentare und weiteren Eingaben, um die gewählten Verwaltungs-, Such-, Import-/Export- und Gemeinschaftsfunktionen bereitzustellen. Dateien können eigene Metadaten enthalten. Bitte lade nur Daten hoch, für deren Verarbeitung und Freigabe du berechtigt bist.",
              "Private Inhalte werden nicht allein durch die Registrierung öffentlich. Eingeladene Mitwirkende und Freigabe-Empfänger erhalten die von dir eingeräumten Zugriffe. Öffentliche Profile und ausdrücklich öffentliche Inhalte können auch ohne Konto gelesen und kopiert werden. Die Aufnahme geeigneter öffentlicher Inhalte in unsere Suchmaschinen-Sitemaps setzt eine gesonderte, standardmäßig ausgeschaltete Einstellung voraus. Ein Widerruf kann bereits entstandene fremde Kopien oder Suchmaschinen-Caches nicht sofort entfernen.",
              "Benachrichtigungen, Meldungen, Moderationsentscheidungen und Bearbeitungshistorien werden für Zusammenarbeit, Nachvollziehbarkeit und Missbrauchsschutz verarbeitet. Kontofunktionen beruhen auf Art. 6 Abs. 1 lit. b, Sicherheits-/Moderationsinteressen auf lit. f; eine gesonderte Suchmaschinen-Einwilligung auf lit. a DSGVO. Du kannst diese Einwilligung in den Profileinstellungen widerrufen.",
            ]
          : [
              "We store collections, items, images, documents, values, notes, comments and other information you enter to provide the management, search, import/export and community features you choose. Files may contain metadata. Only upload information you are entitled to process and share.",
              "Registering does not itself make private content public. Invited collaborators and share recipients receive the access you grant. Public profiles and explicitly public content can be read and copied without an account. Including eligible public content in our search-engine sitemaps requires a separate setting that is off by default. Withdrawal cannot immediately remove copies or search-engine caches already held by others.",
              "Notifications, reports, moderation decisions and change history support collaboration, accountability and abuse prevention. Requested account features rely on Article 6(1)(b), security/moderation interests on (f), and separate search-engine consent on (a) GDPR. You can withdraw that consent in profile settings.",
            ],
      },
      {
        id: "processors",
        title: de
          ? "Hosting, Konto-E-Mails und Übermittlungen"
          : "Hosting, account email and transfers",
        paragraphs: de
          ? [
              "Sammlerraum läuft auf eigener Server-Infrastruktur bei Hetzner Online GmbH. Dabei werden notwendige Verbindungs-, Betriebs- und gespeicherte Anwendungsdaten verarbeitet. Domain und DNS werden über one.com verwaltet.",
              "Konto-Bestätigungen und Passwort-Reset-E-Mails werden über Resend (Plus Five Five, Inc., USA) versendet. Der Dienst erhält dafür Empfängeradresse, Nachrichteninhalt einschließlich des jeweiligen Anmeldelinks sowie Zustellinformationen, keine Sammlungsbilder oder privaten Dokumente. Die Übermittlung erfolgt verschlüsselt; wir verwenden einen gesonderten Versandzugang. Der Resend-Auftragsverarbeitungsvertrag enthält Regelungen zu Unterauftragnehmern und EU-Standardvertragsklauseln für einschlägige Drittlandübermittlungen.",
              "Bei freiwilliger Google-/Apple-Anmeldung stellen die Anbieter eigene Anmeldedienste bereit. Anbieter können Daten auch außerhalb des EWR verarbeiten. Die unten verlinkten Informationen erläutern ihre Verarbeitung und Übermittlungsmechanismen. Für Auskünfte zu unseren konkreten Dienstleistervereinbarungen wende dich an den oben genannten Kontakt.",
            ]
          : [
              "Sammlerraum runs on our server infrastructure at Hetzner Online GmbH, processing necessary connection, operational and stored application data. Domain and DNS administration use one.com.",
              "Account-verification and password-reset emails use Resend (Plus Five Five, Inc., USA). It receives the recipient address, message content including the relevant account link, and delivery information, not collection images or private documents. Transport is encrypted and uses a separate sending credential. Resend's processing addendum includes subprocessors and EU standard contractual clauses for applicable third-country transfers.",
              "Optional Google/Apple sign-in uses their own authentication services. Providers may process data outside the EEA. Their linked notices describe their processing and transfer mechanisms. Contact us above for information about our particular service-provider arrangements.",
            ],
        links: [
          { label: "Hetzner privacy", href: "https://www.hetzner.com/legal/privacy-policy/" },
          { label: "Resend privacy", href: "https://resend.com/legal/privacy-policy" },
          { label: "Resend DPA", href: "https://resend.com/legal/dpa" },
        ],
      },
      {
        id: "phone-ai",
        title: de
          ? "Telefonischer Kontakt und KI-Telefonassistenz"
          : "Telephone contact and AI call assistance",
        paragraphs: de
          ? [
              "Eingehende Anrufe an unser Geschäftstelefon können durch die KI-Telefonassistenz sipgate sona bearbeitet werden. Zu Beginn des Gesprächs weisen wir auf die KI hin. Sie dient der Entgegennahme, Einordnung und Weiterleitung deiner Anfrage zur anschließenden Bearbeitung. Alternativ erreichst du uns zur menschlichen Bearbeitung per E-Mail unter contact@kamilunavo.com.",
              "Dabei können Rufnummer, Zeitpunkt und Dauer des Anrufs, technische Verbindungsdaten sowie die von dir genannten Kontakt- und Anliegendaten verarbeitet werden. Gesprochene Inhalte können in Text (Transkripte) umgewandelt und zur Erstellung einer Gesprächszusammenfassung sowie einer passenden Rückmeldung verarbeitet werden. Die Zusammenfassung wird für die Bearbeitung im sipgate-Konto bereitgestellt. Bitte übermittle keine Passwörter, Zahlungsdaten oder unnötigen sensiblen Angaben.",
              "Rechtsgrundlage ist Art. 6 Abs. 1 lit. b DSGVO bei vertraglichen oder vorvertraglichen Anfragen; für sonstige Anliegen Art. 6 Abs. 1 lit. f DSGVO (berechtigtes Interesse an erreichbarer und effizienter Anfragebearbeitung). Die KI trifft keine ausschließlich automatisierten Entscheidungen mit rechtlicher oder ähnlich erheblicher Wirkung. Es besteht eine alternative Kontaktmöglichkeit per E-Mail.",
              "Für den KI-Telefondienst ist sipgate GmbH, Gladbacher Str. 74, 40219 Düsseldorf, Auftragsverarbeiter. Nach Angaben von sipgate werden Anrufdaten in der EU bzw. im EWR verarbeitet; die eingesetzten Unterauftragnehmer und deren Aufgaben sind in der veröffentlichten Liste aufgeführt. sipgate verwendet die Gesprächsinhalte nach eigenen Angaben nicht zum Training von KI-Modellen. Weitere Informationen findest du unter den nachstehenden Links.",
              "Gesprächsdaten und Gesprächszusammenfassungen dienen der Bearbeitung des Anliegens. Die Speicherdauer richtet sich nach diesem Zweck und gegebenenfalls gesetzlichen Aufbewahrungspflichten bzw. erforderlicher Rechtsverfolgung. Zur Auskunft oder Löschung und für weitere Informationen zur konkreten Verarbeitung wende dich an contact@kamilunavo.com.",
            ]
          : [
              "Incoming calls to our business telephone may be handled by the sipgate sona AI telephone assistant. We identify the AI at the start of the call. It receives, classifies and forwards your enquiry for follow-up. Alternatively, you can email contact@kamilunavo.com for human handling.",
              "The service may process caller number, call time and duration, technical connection data and the contact and enquiry details you provide. Speech may be converted into text (transcripts) and processed to generate a call summary and an appropriate response. The summary is made available in the sipgate account for follow-up. Please do not disclose passwords, payment information or unnecessary sensitive details.",
              "The legal basis is Article 6(1)(b) GDPR for contractual or pre-contractual enquiries and Article 6(1)(f) GDPR for other enquiries (our legitimate interest in reachable and efficient enquiry handling). The AI does not make solely automated decisions producing legal or similarly significant effects. Email remains an alternative contact method.",
              "For the AI telephone service, sipgate GmbH, Gladbacher Str. 74, 40219 Düsseldorf, is a processor. According to sipgate, call data is processed in the EU or EEA; its published list identifies the relevant subprocessors and their tasks. Sipgate states that customer conversations are not used to train AI models. Further information is available from the links below.",
              "Call data and call summaries are used for enquiry handling. Retention depends on that purpose and, where applicable, statutory retention duties or the need to pursue legal claims. For access, erasure or further information about the particular processing, contact contact@kamilunavo.com.",
            ],
        links: [
          {
            label: de ? "sipgate sona Datenschutz" : "sipgate sona data protection",
            href: "https://sona.sipgate.de/dsgvo-ki-telefonie/",
          },
          {
            label: de ? "sipgate Unterauftragnehmer" : "sipgate subprocessors",
            href: "https://sona.sipgate.de/unterauftragnehmer/",
          },
        ],
      },
      optionalSection(de, flags),
      {
        id: "advertising",
        title: de
          ? "Freiwillige Werbemessung mit Google Ads"
          : "Optional Google Ads advertising measurement",
        paragraphs: de
          ? [
              "Nur nach deiner ausdrücklichen Einwilligung laden wir das Google-Ads-Tag (Google Ireland Limited). Es misst, ob ein über unsere gekennzeichnete Kampagne neu angelegtes Konto bestätigt wurde und ob danach ein erstes Sammlerstück angelegt wurde. Unsere Server prüfen diese Ereignisse; eigene, technische und privilegierte Konten sowie bereits bestehende Konten werden nicht als neue Registrierungen gezählt.",
              "Google verarbeitet hierfür Werbe-Klickkennungen, Cookie-Kennungen, IP-Adresse, Browser-/Verbindungsdaten und die beiden Ereignisse mit einer nicht rückrechenbaren Ereigniskennung. Wir senden keine Namen, E-Mail-Adressen, Passwörter oder Sammlungsinhalte und aktivieren keine erweiterten Conversions, Analytics oder personalisierte Werbung. Trotz dieser Begrenzung kann Google die Daten mit vorhandenen Werbeinformationen verknüpfen. Eine Verarbeitung in den USA ist möglich.",
              "Rechtsgrundlage ist deine freiwillige Einwilligung nach Art. 6 Abs. 1 lit. a DSGVO und § 25 Abs. 1 TDDDG. Deine Auswahl und die Kampagnenzuordnung werden bis zu 30 Tage lokal gespeichert; Google-Werbecookies werden auf 30 Tage begrenzt. Ohne Zustimmung laden wir das Tag nicht, senden keine Messereignisse an Google und speichern keine Kampagnenzuordnung. Registrierung und Nutzung bleiben möglich.",
              "Über ‚Werbemessung verwalten‘ am Seitenende kannst du die Auswahl jederzeit ändern oder für die Zukunft widerrufen. Dabei löschen wir die lokale Kampagnenzuordnung und die von unserer Domain erreichbaren Google-Werbecookies. Bereits rechtmäßig an Google übermittelte Daten werden dadurch nicht rückwirkend gelöscht; weitere Informationen und Löschmöglichkeiten findest du bei Google. Ablehnung und Zustimmung sind gleich einfach zugänglich.",
            ]
          : [
              "Only with your explicit consent do we load the Google Ads tag (Google Ireland Limited). It measures confirmed new accounts and first created items following our marked campaign. Our server verifies these events; existing, internal, technical and privileged accounts are excluded from new registrations.",
              "Google processes advertising click and cookie identifiers, IP address, browser/connection information and the two events with opaque one-way event identifiers. We send no names, email addresses, passwords or collection contents, and enable no enhanced conversions, Analytics or personalized advertising. Google may still associate measurement with existing advertising information. Processing in the USA is possible.",
              "The basis is your voluntary consent under Article 6(1)(a) GDPR and section 25(1) TDDDG. Your choice and campaign association are stored locally for up to 30 days; Google advertising cookies are limited to 30 days. Without consent no Google tag loads, no measurement events are sent and no campaign association is stored. Registration and use remain available.",
              "Use ‚Advertising measurement‘ at the bottom of the page to change your choice or withdraw future consent at any time. We clear local campaign association and accessible Google advertising cookies from our domain. Withdrawal does not retroactively erase data already lawfully sent to Google; see Google's information for further controls. Accepting and declining are equally accessible.",
            ],
        links: [
          { label: "Google privacy", href: "https://policies.google.com/privacy" },
          { label: "Google advertising data", href: "https://business.safety.google/privacy/" },
        ],
      },
      {
        id: "retention",
        title: de ? "Aufbewahrung und Löschanfragen" : "Retention and erasure requests",
        paragraphs: de
          ? [
              "Konten und Sammlungsinhalte werden für die von dir genutzte Verwaltung aufbewahrt. Ein Papierkorb-/Soft-Delete-Vorgang ist noch keine endgültige Löschung sämtlicher Daten. Erforderliche Sicherheits-, Streitfall- und gesetzliche Nachweise können nach Zweck und geltenden Pflichten länger aufbewahrt werden. Sicherungen sind getrennt und zugriffsbeschränkt; bei Wiederherstellungen müssen bereits bestätigte Löschungen berücksichtigt werden.",
              "Auskunfts-, Export- oder Löschanfragen einschließlich der Schließung deines Kontos kannst du an contact@kamilunavo.com richten. Wir prüfen die Zuordnung zum Konto und die betroffenen Daten und bearbeiten den Antrag nach den gesetzlichen Vorgaben.",
            ]
          : [
              "Accounts and collection content are retained to provide the management you use. Moving an entry to trash/soft-deleting it does not permanently erase all related data. Necessary security, dispute and statutory records may be retained longer according to their purpose and applicable duties. Backups are separate and access-controlled; confirmed erasure requests must be respected when restoring them.",
              "You can request access, export or erasure, including account closure, at contact@kamilunavo.com. We check account ownership and affected data and handle requests under the applicable legal requirements.",
            ],
      },
      {
        id: "consumer-declarations",
        title: de ? "Kündigungen und Widerrufe" : "Cancellations and withdrawals",
        paragraphs: de
          ? [
              "Bei Nutzung der öffentlichen Kündigungs- oder Widerrufsfunktion verarbeiten wir Name, Vertragsbezeichnung, E-Mail, gegebenenfalls Kündigungsart, Grund, gewünschten Zeitpunkt und Eingangszeit zur Dokumentation und Bearbeitung deiner Erklärung. Wir speichern den Eingangsbeleg und übermitteln ihn an die angegebene Adresse. Eine interne Bearbeitungsnachricht enthält nur die Fallreferenz; vor Änderungen des Vertrags prüfen wir die Zuordnung. Rechtsgrundlagen sind Art. 6 Abs. 1 lit. b und c DSGVO; Nachweise werden nur solange aufbewahrt, wie sie für Bearbeitung, gesetzliche Pflichten oder Rechtsansprüche erforderlich sind.",
            ]
          : [
              "When you use public cancellation or withdrawal, we process your name, agreement reference, email and, where applicable, cancellation type, reason, requested date and receipt timestamp to record and process your declaration. We store and email your acknowledgement. An internal handling alert contains only the case reference; contract changes require verification. The legal bases are Article 6(1)(b) and (c) GDPR; records are retained only as long as needed for processing, legal obligations or legal claims.",
            ],
      },
      {
        id: "rights",
        title: de ? "Deine Rechte" : "Your rights",
        paragraphs: de
          ? [
              "Unter den gesetzlichen Voraussetzungen hast du Rechte auf Auskunft, Berichtigung, Löschung, Einschränkung, Datenübertragbarkeit und Widerspruch gegen Verarbeitungen auf Grundlage berechtigter Interessen. Eine Einwilligung kannst du mit Wirkung für die Zukunft widerrufen. Zudem kannst du dich bei einer Datenschutzaufsichtsbehörde beschweren, insbesondere bei der Landesbeauftragten für Datenschutz und Informationsfreiheit Nordrhein-Westfalen.",
              "Sammlerraum trifft keine ausschließlich automatisierten Entscheidungen mit rechtlicher oder ähnlich erheblicher Wirkung über dich. Eine optionale Bilderkennung ist eine von dir zu prüfende Hilfestellung.",
            ]
          : [
              "Subject to the applicable legal conditions, you have rights of access, rectification, erasure, restriction, portability and objection to processing based on legitimate interests. You can withdraw consent for the future. You may complain to a data-protection supervisory authority, including the authority for North Rhine-Westphalia.",
              "Sammlerraum does not make solely automated decisions producing legal or similarly significant effects about you. Optional image recognition provides suggestions for you to review.",
            ],
        links: [{ label: "LDI Nordrhein-Westfalen", href: "https://www.ldi.nrw.de/" }],
      },
    ],
  };
}
