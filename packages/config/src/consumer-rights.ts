/** Public contact line approved for the services. Do not expose a private fallback. */
export const consumerPublicBusinessPhone = Object.freeze({
  display: "+49 211 97533316",
  e164: "+4921197533316",
  href: "tel:+4921197533316",
});
type Env = Record<string, string | undefined>;
export function consumerBusinessPhone(env: Env): string | null {
  const value = env.CONSUMER_BUSINESS_PHONE?.trim();
  return value && /^\+[1-9][0-9]{6,14}$/u.test(value) ? value : null;
}
export function consumerOperatorEmail(env: Env): string | null {
  const value = env.CONSUMER_OPERATOR_EMAIL?.trim();
  return value && /^[^\s@<>,;]+@[^\s@<>,;]+\.[^\s@<>,;]+$/u.test(value) ? value : null;
}
export function consumerCheckoutAvailable(_env: Env, _cadence: "MONTHLY" | "YEARLY"): boolean {
  // Both cadences require a verified complete contract snapshot and durable confirmation
  // plus explicit consent/evidence for early performance. No flag can bypass this gate.
  return false;
}
