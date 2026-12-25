import { createLegacyMoneyTestSchema } from "./legacy-money-schema";
import { createTestDatabaseClient } from "../test-database";
type Env = Record<string, string | undefined>;
export function consumerIntegrationEnabled(env: Env = process.env) {
  return (
    env.RUN_DATABASE_INTEGRATION === "1" || Boolean(env.SAMMLERRAUM_CONSUMER_TEST_DATABASE_URL)
  );
}
export function consumerTestDatabase(env: Env = process.env): string {
  if (env.NODE_ENV !== "test" || !consumerIntegrationEnabled(env))
    throw Error("Consumer test integration not enabled");
  const base = env.SAMMLERRAUM_CONSUMER_TEST_DATABASE_URL ?? env.DATABASE_URL;
  if (!base) throw Error("Owned synthetic consumer test database required");
  const url = new URL(base);
  if (
    !["localhost", "127.0.0.1", "[::1]"].includes(url.hostname) ||
    !url.pathname.endsWith("_test") ||
    !["postgres:", "postgresql:"].includes(url.protocol)
  )
    throw Error("Owned loopback _test database required");
  return base;
}
/** Native integration contract: use the CI test database unless an explicit guarded local test database is supplied. Every case owns a migrated random schema. */
export async function createConsumerTestFixture() {
  const isolated = await createLegacyMoneyTestSchema(undefined, consumerTestDatabase());
  try {
    const db = createTestDatabaseClient({
      databaseUrl: isolated.databaseUrl,
      schema: isolated.schema,
    });
    return {
      db,
      async cleanup() {
        try {
          await db.$disconnect();
        } finally {
          await isolated.cleanup();
        }
      },
    };
  } catch (error) {
    await isolated.cleanup();
    throw error;
  }
}
