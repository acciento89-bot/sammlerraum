import { z } from "zod";
const clean = (value: string) => !/[\p{Cc}]/u.test(value.replace(/[\n\t]/gu, ""));
const email = z
  .string()
  .trim()
  .email()
  .max(254)
  .refine((v) => !/[\p{Cc},;]/u.test(v));
export const dsaNoticeSchema = z
  .strictObject({
    requestKey: z.uuid(),
    locale: z.enum(["de", "en"]),
    url: z.url().max(1800),
    reason: z.string().trim().min(20).max(2500).refine(clean),
    name: z.string().trim().max(160).refine(clean),
    email: z.union([email, z.literal("")]),
    contactException: z.boolean(),
    goodFaith: z.literal(true),
  })
  .refine((v) => v.contactException || Boolean(v.name && v.email), {
    message: "Contact required unless statutory exception applies",
  });
export type DsaNotice = z.infer<typeof dsaNoticeSchema>;
export function isOwnedNoticeUrl(value: string, appOrigin: string) {
  const url = new URL(value);
  return (
    (url.origin === new URL(appOrigin).origin || url.origin === "https://sammlerraum.de") &&
    !url.username &&
    !url.password &&
    url.pathname !== "/"
  );
}
export const dsaDecisionSchema = z
  .strictObject({
    id: z.uuid(),
    action: z.enum(["RESTRICTED", "NO_ACTION", "RESTORED"]),
    basis: z.enum(["TERMS", "LAW", "NONE"]),
    basisDetail: z.string().trim().min(12).max(1000).refine(clean),
    facts: z.string().trim().min(12).max(1500).refine(clean),
    measure: z.string().trim().min(8).max(600).refine(clean),
    scope: z.string().trim().min(2).max(200).refine(clean),
    duration: z.string().trim().min(2).max(200).refine(clean),
    source: z.enum(["NOTICE", "OWN_INITIATIVE"]),
    automation: z.enum(["NONE", "USED"]),
    automatedDetail: z.string().trim().max(1000).refine(clean),
    affectedEmail: z.union([email, z.literal("")]),
  })
  .refine((v) => v.action !== "RESTRICTED" || (v.basis !== "NONE" && Boolean(v.affectedEmail)), {
    message: "Restriction requires basis and verified recipient",
  })
  .refine((v) => v.automation === "NONE" || v.automatedDetail.length >= 12, {
    message: "Describe automated means",
  });
