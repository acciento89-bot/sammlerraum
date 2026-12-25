import { expect, it, vi } from "vitest";
import { createDsaNoticePost } from "./dsa-notice-route";
const base = {
  requestKey: "3e43d36c-b6f7-4a9d-b25a-daeada5b9210",
  locale: "de",
  url: "https://sammlerraum.de/de/example/collection",
  reason: "The public entry contains potentially unlawful material, exact URL as provided.",
  name: "Synthetic Reporter",
  email: "fixture@example.test",
  contactException: false,
  goodFaith: true,
};
const req = (body: unknown, origin = "https://sammlerraum.de") =>
  new Request("https://sammlerraum.de/api/v1/dsa/notices", {
    method: "POST",
    headers: { origin, "content-type": "application/json" },
    body: JSON.stringify(body),
  });
it("accepts a precise unauthenticated notice and rejects foreign URLs, missing contact or declaration before persistence", async () => {
  const submit = vi.fn(async () => ({
    id: base.requestKey,
    receivedAt: "2026-12-25T10:00:00Z",
    receipt: "Notice acknowledged",
  }));
  const post = createDsaNoticePost({ appOrigin: "https://sammlerraum.de", submit });
  expect((await post(req(base, "https://other.example"))).status).toBe(403);
  for (const bad of [
    { url: "https://unrelated.example/item" },
    { url: "https://sammlerraum.de/" },
    { goodFaith: false },
    { email: "" },
    { name: "" },
    { url: "https://a:b@sammlerraum.de/de/item" },
  ])
    expect((await post(req({ ...base, ...bad }))).status).toBe(400);
  expect(submit).not.toHaveBeenCalled();
  const response = await post(req(base));
  expect(response.status).toBe(201);
  expect(response.headers.get("cache-control")).toContain("no-store");
  expect(submit).toHaveBeenCalledTimes(1);
});
it("permits statutory contact-information exception with a durable on-screen receipt", async () => {
  const submit = vi.fn(async () => ({
    id: base.requestKey,
    receivedAt: "2026-12-25T10:00:00Z",
    receipt: "Notice acknowledged",
  }));
  const post = createDsaNoticePost({ appOrigin: "https://sammlerraum.de", submit });
  expect((await post(req({ ...base, name: "", email: "", contactException: true }))).status).toBe(
    201,
  );
  expect(submit).toHaveBeenCalledTimes(1);
});
