import { randomUUID } from "node:crypto";
import { test, expect, type APIRequestContext } from "@playwright/test";
import { createPrismaClient } from "@sammlerraum/db/create-client";
import { createNotificationService } from "@sammlerraum/domain/notifications/notification-service";
import { createItemService } from "@sammlerraum/domain/items/item-service";
import { hashPassword } from "better-auth/crypto";
import { credentialRateLimitFixture } from "./support/credential-rate-limit-fixture";
const enabled = process.env.RUN_AUTH_E2E === "1",
  databaseUrl = process.env.DATABASE_URL ?? "",
  origin = "http://localhost:3000";
if (enabled && !new URL(databaseUrl).pathname.endsWith("_test"))
  throw Error("Owned community browser database required");
test("compiled community endpoints bind real cookies, enforce current public visibility and block cleanup", async ({
  playwright,
}) => {
  test.skip(!enabled, "Owned local auth fixtures only");
  const db = createPrismaClient(databaseUrl),
    ids: [string, string] = [randomUUID(), randomUUID()],
    contexts: APIRequestContext[] = [],
    addresses: Awaited<ReturnType<typeof credentialRateLimitFixture>>[] = [],
    password = "own-community-cookie-test-password";
  try {
    for (const id of ids) {
      await db.user.create({
        data: {
          id,
          name: "Own community cookie fixture",
          email: `${id}@example.invalid`,
          emailVerified: true,
          profile: {
            create: {
              handle: `u_${id.replaceAll("-", "").slice(0, 20)}`,
              displayName: "Community cookie display",
            },
          },
          accounts: {
            create: {
              id: randomUUID(),
              accountId: id,
              providerId: "credential",
              password: await hashPassword(password),
            },
          },
        },
      });
      const context = await playwright.request.newContext({
          baseURL: origin,
          extraHTTPHeaders: { origin },
        }),
        address = await credentialRateLimitFixture(db);
      contexts.push(context);
      addresses.push(address);
      expect(
        (
          await context.post("/api/auth/sign-in/email", {
            headers: { "x-forwarded-for": address.ip },
            data: { email: `${id}@example.invalid`, password },
          })
        ).status(),
      ).toBe(200);
    }
    const actor = contexts[0]!,
      owner = contexts[1]!,
      c = await db.collection.create({
        data: { ownerId: ids[1]!, name: "Own public cookie collection", visibility: "PUBLIC" },
      }),
      item = await createItemService(db, ids[1]!).createItem({
        collectionId: c.id,
        title: "Visible cookie community item",
        visibility: "PUBLIC",
        privateNotes: "never-cookie-community-private",
      });
    expect(
      (await actor.post("/api/v1/community/follows", { data: { userId: ids[1] } })).status(),
    ).toBe(200);
    expect(
      (
        await actor.post("/api/v1/community/favorites", { data: { type: "ITEM", id: item.id } })
      ).status(),
    ).toBe(200);
    expect(
      (
        await actor.post("/api/v1/community/favorites", {
          data: { type: "ITEM", id: item.id, actorId: ids[1] },
        })
      ).status(),
    ).toBe(400);
    const response = await actor.get("/api/v1/community/favorites");
    expect(response.status()).toBe(200);
    expect(response.headers()["cache-control"]).toBe("no-store");
    const listing = await response.json();
    expect(listing.favorites).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ id: item.id, title: "Visible cookie community item" }),
      ]),
    );
    expect(JSON.stringify(listing)).not.toMatch(
      /never-cookie-community-private|privateNotes|purchaseAmountMinor|@example.invalid/,
    );
    expect((await owner.get("/api/v1/community/favorites")).status()).toBe(200);
    expect((await (await owner.get("/api/v1/community/favorites")).json()).favorites).toEqual([]);
    const notice = await createNotificationService(db).createNotificationOnce({
      recipientId: ids[1]!,
      eventKey: randomUUID(),
      type: "SECURITY_ALERT",
      target: { type: "ACCOUNT", id: ids[1]! },
    });
    expect(notice.id).toBeTruthy();
    const noticeListing = await owner.get("/api/v1/notifications");
    expect(noticeListing.status()).toBe(200);
    expect(noticeListing.headers()["cache-control"]).toBe("no-store");
    expect((await noticeListing.json()).notifications).toEqual(
      expect.arrayContaining([expect.objectContaining({ id: notice.id })]),
    );
    expect(
      (await actor.post(`/api/v1/notifications/${notice.id}/read`, { data: {} })).status(),
    ).toBe(404);
    expect(
      (await owner.post(`/api/v1/notifications/${notice.id}/read`, { data: {} })).status(),
    ).toBe(200);
    const preferences = await owner.patch("/api/v1/notifications/preferences", {
      data: {
        locale: "en",
        preferences: [{ category: "SECURITY", channel: "EMAIL", enabled: false }],
      },
    });
    expect(preferences.status()).toBe(200);
    expect((await preferences.json()).preferences).toContainEqual({
      category: "SECURITY",
      channel: "EMAIL",
      enabled: true,
    });
    expect(
      (
        await actor.patch("/api/v1/notifications/preferences", {
          data: { userId: ids[1], preferences: [] },
        })
      ).status(),
    ).toBe(400);
    const pendingNotices = await (await owner.get("/api/v1/notifications")).json();
    expect(pendingNotices.unreadCount).toBe(2);
    expect(
      pendingNotices.notifications
        .filter((n: { readAt: string | null }) => n.readAt === null)
        .map((n: { type: string }) => n.type)
        .sort(),
    ).toEqual(["FAVORITE_RECEIVED", "FOLLOW_RECEIVED"]);
    const commentTarget = { type: "ITEM", id: item.id };
    const createdComment = await actor.post("/api/v1/community/comments", {
      data: { target: commentTarget, body: "Own compiled cookie comment" },
    });
    expect(createdComment.status()).toBe(200);
    const comment = await createdComment.json();
    expect(comment.author.userId).toBe(ids[0]);
    const commentsUrl = `/api/v1/community/comments?type=ITEM&id=${item.id}`;
    expect((await (await owner.get(commentsUrl)).json()).comments).toHaveLength(1);
    expect(
      (
        await owner.patch(`/api/v1/community/comments/${comment.id}`, { data: { hidden: true } })
      ).status(),
    ).toBe(200);
    expect((await (await actor.get(commentsUrl)).json()).comments).toHaveLength(0);
    expect((await actor.get(`${commentsUrl}&includeOwnerHidden=true`)).status()).toBe(404);
    expect((await owner.get(`${commentsUrl}&includeOwnerHidden=maybe`)).status()).toBe(400);
    expect(
      (await (await owner.get(`${commentsUrl}&includeOwnerHidden=true`)).json()).comments[0],
    ).toMatchObject({ id: comment.id, ownerHidden: true, canReply: false });
    expect(
      (
        await owner.patch(`/api/v1/community/comments/${comment.id}`, { data: { hidden: false } })
      ).status(),
    ).toBe(200);
    expect((await (await actor.get(commentsUrl)).json()).comments).toHaveLength(1);

    expect(
      (
        await actor.post("/api/v1/community/comments/policy", {
          data: { scope: "ITEM", targetId: item.id, enabled: false },
        })
      ).status(),
    ).toBe(404);
    expect(
      (
        await owner.post("/api/v1/community/comments/policy", {
          data: { scope: "ITEM", targetId: item.id, enabled: false },
        })
      ).status(),
    ).toBe(200);
    expect(
      (
        await actor.post("/api/v1/community/comments", {
          data: { target: commentTarget, body: "Must be rejected" },
        })
      ).status(),
    ).toBe(403);
    const report = await owner.post("/api/v1/community/reports", {
      data: {
        type: "COMMENT",
        commentId: comment.id,
        category: "SPAM",
        reason: "Own browser test report",
      },
    });
    expect(report.status()).toBe(200);
    const reportReceipt = await report.json();
    expect((await owner.get("/api/v1/moderation/reports")).status()).toBe(403);
    expect((await owner.get(`/api/v1/moderation/comments/${comment.id}`)).status()).toBe(403);
    await db.applicationRoleGrant.create({
      data: {
        userId: ids[0]!,
        role: "MODERATOR",
        grantedBy: "owned-cookie-test",
        reason: "Synthetic browser moderation fixture",
      },
    });
    const moderationListing = await actor.get("/api/v1/moderation/reports");
    expect(moderationListing.status()).toBe(200);
    expect(moderationListing.headers()["cache-control"]).toBe("no-store");
    expect((await moderationListing.json()).reports).toEqual(
      expect.arrayContaining([expect.objectContaining({ id: reportReceipt.id })]),
    );
    const moderationUrl = `/api/v1/moderation/comments/${comment.id}`;
    const hideStatement = {
      basis: "TERMS",
      basisDetail: "Synthetic published community rule against spam",
      facts: "Synthetic reviewed comment was reported as spam",
    };
    const restoreStatement = {
      basis: "TERMS",
      basisDetail: "Synthetic published community appeal rule",
      facts: "Synthetic reviewed comment was cleared after review",
    };
    expect(
      (
        await actor.post(moderationUrl, {
          data: { action: "HIDE", reason: "Owned browser review" },
        })
      ).status(),
    ).toBe(400);
    expect((await (await owner.get(commentsUrl)).json()).comments).toHaveLength(1);
    expect(
      await db.consumerRightsRequest.count({ where: { kind: "DSA_MOD", affectedUserId: ids[0] } }),
    ).toBe(0);
    expect(
      (
        await actor.post(moderationUrl, {
          data: { action: "HIDE", reason: "Owned browser review", statement: hideStatement },
        })
      ).status(),
    ).toBe(200);
    expect((await (await owner.get(commentsUrl)).json()).comments).toEqual([]);
    expect((await (await actor.get(`/api/v1/moderation/comments/${comment.id}`)).json()).body).toBe(
      "Own compiled cookie comment",
    );
    expect(
      (
        await actor.post(moderationUrl, {
          data: { action: "RESTORE", reason: "Owned restriction lifted" },
        })
      ).status(),
    ).toBe(400);
    expect((await (await owner.get(commentsUrl)).json()).comments).toEqual([]);
    expect(
      (
        await actor.post(moderationUrl, {
          data: {
            action: "RESTORE",
            reason: "Owned restriction lifted",
            statement: restoreStatement,
          },
        })
      ).status(),
    ).toBe(200);
    expect((await (await owner.get(commentsUrl)).json()).comments).toHaveLength(1);
    const statements = await db.consumerRightsRequest.findMany({
      where: { kind: "DSA_MOD", affectedUserId: ids[0] },
      include: { deliveries: true },
    });
    expect(statements).toHaveLength(2);
    for (const [action, statement] of [
      ["RESTRICTED", hideStatement],
      ["RESTORED", restoreStatement],
    ] as const) {
      const record = statements.find((row) => row.receipt.includes(statement.basisDetail));
      if (!record) throw new Error(`Missing persisted moderation statement for ${action}`);
      expect(record.declaration).toMatchObject({ commentId: comment.id, action, ...statement });
      expect(record.receipt).toContain(statement.facts);
      expect(record.receipt).not.toContain("Own browser test report");
      expect(record.deliveries).toEqual(
        expect.arrayContaining([
          expect.objectContaining({ kind: "OPERATOR" }),
          expect.objectContaining({
            kind: "STATEMENT",
            targetEmail: `${ids[0]}@example.invalid`,
            messageText: record.receipt,
          }),
        ]),
      );
    }

    expect(
      (await db.communityReport.findFirstOrThrow({ where: { commentId: comment.id } })).reporterId,
    ).toBe(ids[1]);
    expect(
      (
        await actor.patch(`/api/v1/community/comments/${comment.id}`, { data: { hidden: true } })
      ).status(),
    ).toBe(404);
    expect(
      (
        await owner.patch(`/api/v1/community/comments/${comment.id}`, { data: { hidden: true } })
      ).status(),
    ).toBe(200);
    expect((await (await actor.get(commentsUrl)).json()).comments).toEqual([]);
    expect((await actor.delete(`/api/v1/community/comments/${comment.id}`)).status()).toBe(200);
    expect(
      (await db.communityComment.findUniqueOrThrow({ where: { id: comment.id } })).deletedAt,
    ).not.toBeNull();
    expect(
      (
        await actor.post(`/api/v1/moderation/reports/${reportReceipt.id}`, {
          data: { outcome: "RESOLVED", reason: "Owned report reviewed" },
        })
      ).status(),
    ).toBe(200);
    expect(
      await db.communityModerationEvent.count({
        where: { reportId: reportReceipt.id, source: "MODERATION", action: "REPORT_RESOLVED" },
      }),
    ).toBe(1);
    expect((await db.communityComment.findUniqueOrThrow({ where: { id: comment.id } })).body).toBe(
      "",
    );
    await db.applicationRoleGrant.delete({ where: { userId: ids[0]! } });
    expect((await actor.get("/api/v1/moderation/reports")).status()).toBe(403);
    await createItemService(db, ids[1]!).updateItem(item.id, { visibility: "PRIVATE" });
    expect((await (await actor.get("/api/v1/community/favorites")).json()).favorites).toEqual([]);
    expect(
      (
        await actor.delete("/api/v1/community/favorites", { data: { type: "ITEM", id: item.id } })
      ).status(),
    ).toBe(200);
    await createItemService(db, ids[1]!).updateItem(item.id, { visibility: "PUBLIC" });
    expect(
      (
        await actor.post("/api/v1/community/favorites", { data: { type: "ITEM", id: item.id } })
      ).status(),
    ).toBe(200);
    expect(
      (await owner.post("/api/v1/community/blocks", { data: { userId: ids[0] } })).status(),
    ).toBe(200);
    expect(
      (await actor.delete("/api/v1/community/blocks", { data: { userId: ids[1] } })).status(),
    ).toBe(200);
    expect(await db.userBlock.count({ where: { blockerId: ids[1]!, blockedId: ids[0]! } })).toBe(1);
    expect(
      (await actor.post("/api/v1/community/follows", { data: { userId: ids[1] } })).status(),
    ).toBe(403);
    expect(
      (
        await actor.post("/api/v1/community/favorites", { data: { type: "ITEM", id: item.id } })
      ).status(),
    ).toBe(403);
    expect((await (await actor.get("/api/v1/community/favorites")).json()).favorites).toEqual([]);
    expect((await (await actor.get("/api/v1/community/follows")).json()).follows).toEqual([]);
  } finally {
    for (const context of contexts) await context.dispose();
    await db.applicationRoleGrant.deleteMany({ where: { userId: { in: ids } } });
    await db.communityReport.deleteMany({ where: { reporterId: { in: ids } } });
    await db.user.deleteMany({ where: { id: { in: ids } } });
    for (const address of addresses) await address.cleanup();
    await db.$disconnect();
  }
});
