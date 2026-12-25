import { randomUUID } from "node:crypto";
import { expect, it } from "vitest";
import { createTestDatabaseClient } from "@sammlerraum/db/test-database";
import { createConsumerRightsService } from "@sammlerraum/domain/consumer/consumer-rights";
import { EmailSendError, type EmailMessage } from "@sammlerraum/email/types";
import { createConsumerRightsMailDispatcher } from "./consumer-rights-mail";
const databaseUrl = process.env.SAMMLERRAUM_CONSUMER_TEST_DATABASE_URL;
const test = it.runIf(Boolean(databaseUrl));
test("durably records exactly one declaration & two mail jobs, dispatches receipt and minimal operator alert", async () => {
  const db = createTestDatabaseClient({ databaseUrl: databaseUrl! });
  const input = {
    requestKey: randomUUID(),
    locale: "de" as const,
    kind: "CANCEL" as const,
    name: "Test Person",
    contract: "Sammlerraum test agreement",
    email: "fixture@example.test",
    cancellationType: "ORDINARY" as const,
    reason: "",
    desiredEnd: "",
  };
  try {
    const service = createConsumerRightsService(db, { hmacKey: Buffer.alloc(32, 7) });
    const [first, repeat] = await Promise.all([service.submit(input), service.submit(input)]);
    expect(first).toEqual(repeat);
    expect(first.receipt).toContain("frühestmöglichen");
    await expect(service.submit({ ...input, contract: "changed" })).rejects.toMatchObject({
      status: 409,
    });
    expect(await db.consumerRightsMail.count({ where: { requestId: first.id } })).toBe(2);
    const delivered: EmailMessage[] = [];
    const dispatch = createConsumerRightsMailDispatcher(
      db,
      {
        send: async (m) => {
          delivered.push(m);
          return { providerMessageId: m.messageId };
        },
      },
      { operatorEmail: "operator@example.test", appOrigin: "http://localhost:3121" },
      console,
    );
    await Promise.all([dispatch.dispatchOnce(), dispatch.dispatchOnce()]);
    expect(delivered).toHaveLength(2);
    expect(delivered.find((m) => m.to === input.email)?.text).toBe(first.receipt);
    const operator = delivered.find((m) => m.to === "operator@example.test")!;
    expect(operator.text).toContain(first.id);
    expect(operator.text).not.toContain(input.name);
    expect(operator.text).not.toContain(input.email);
    expect(
      await db.consumerRightsMail.count({ where: { requestId: first.id, status: "SENT" } }),
    ).toBe(2);
  } finally {
    await db.consumerRightsMail.deleteMany({
      where: { request: { requestKey: input.requestKey } },
    });
    await db.consumerRightsRequest.deleteMany({ where: { requestKey: input.requestKey } });
    await db.$disconnect();
  }
});
test("keeps ambiguous SMTP outcomes in durable review rather than silently marking sent", async () => {
  const db = createTestDatabaseClient({ databaseUrl: databaseUrl! });
  const key = randomUUID();
  try {
    const first = await createConsumerRightsService(db, { hmacKey: Buffer.alloc(32, 7) }).submit({
      requestKey: key,
      locale: "en",
      kind: "WITHDRAW",
      name: "Test Person",
      contract: "Test only",
      email: "fixture@example.test",
    });
    const dispatch = createConsumerRightsMailDispatcher(
      db,
      {
        send: async () => {
          throw new EmailSendError("UNKNOWN");
        },
      },
      { operatorEmail: "operator@example.test", appOrigin: "http://localhost:3121" },
      console,
    );
    await dispatch.dispatchOnce();
    expect(
      await db.consumerRightsMail.count({ where: { requestId: first.id, status: "REVIEW" } }),
    ).toBe(2);
  } finally {
    await db.consumerRightsMail.deleteMany({ where: { request: { requestKey: key } } });
    await db.consumerRightsRequest.deleteMany({ where: { requestKey: key } });
    await db.$disconnect();
  }
});
