type Env = Record<string, string | undefined>;
export function consumerBusinessPhone(env: Env): string | null {
  const value = env.CONSUMER_BUSINESS_PHONE?.trim();
  return value && /^\+[1-9][0-9]{6,14}$/u.test(value) ? value : null;
}
export function consumerOperatorEmail(env: Env): string | null {
  const value = env.CONSUMER_OPERATOR_EMAIL?.trim();
  return value && /^[^\s@<>]+@[^\s@<>]+\.[^\s@<>]+$/u.test(value) ? value : null;
}
export function consumerCheckoutAvailable(env: Env, cadence: "MONTHLY" | "YEARLY"): boolean {
  // Current annual Stripe price recurs annually. Do not start new annual B2C subscriptions
  // until a reviewed contract + compliant renewal and prorated cancellation implementation exists.
  return (
    cadence === "MONTHLY" &&
    env.CONSUMER_RIGHTS_DELIVERY_READY === "true" &&
    env.CONSUMER_TERMS_REVIEWED === "true" &&
    !!consumerBusinessPhone(env) &&
    !!consumerOperatorEmail(env)
  );
}
