import { it, expect } from "vitest";
import { consumerTestDatabase, consumerIntegrationEnabled } from "./consumer-rights-fixture";
it("runs all consumer DB cases under the existing native CI contract without a private opt-in", () => {
  const env = {
    NODE_ENV: "test",
    RUN_DATABASE_INTEGRATION: "1",
    DATABASE_URL: "postgresql://test:test@localhost:5432/sammlerraum_test",
  };
  expect(consumerIntegrationEnabled(env)).toBe(true);
  expect(consumerTestDatabase(env)).toBe(env.DATABASE_URL);
  expect(consumerIntegrationEnabled({ NODE_ENV: "test" })).toBe(false);
  expect(() => consumerTestDatabase({ ...env, NODE_ENV: "production" })).toThrow();
  expect(() =>
    consumerTestDatabase({
      ...env,
      DATABASE_URL: "postgresql://test:test@production.example/sammlerraum_test",
    }),
  ).toThrow();
  expect(() =>
    consumerTestDatabase({ ...env, DATABASE_URL: "postgresql://test:test@localhost/sammlerraum" }),
  ).toThrow();
});
