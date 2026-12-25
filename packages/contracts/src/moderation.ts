import { z } from "zod";
import { validUnicode } from "./search-parser";
import { CommunityListQuerySchema } from "./community";
export class ModerationError extends Error {
  constructor(
    readonly code:
      | "MODERATION_INVALID"
      | "MODERATION_FORBIDDEN"
      | "MODERATION_NOT_FOUND"
      | "MODERATION_CONFLICT",
  ) {
    super(code);
    this.name = "ModerationError";
  }
}
export const ModerationReasonSchema = z
  .object({ reason: z.string().trim().min(1).max(2000).refine(validUnicode) })
  .strict();
export const ResolveCommunityReportSchema = ModerationReasonSchema.extend({
  outcome: z.enum(["RESOLVED", "DISMISSED"]),
}).strict();
export const ModerationReportQuerySchema = CommunityListQuerySchema.extend({
  status: z.enum(["OPEN", "RESOLVED", "DISMISSED"]).default("OPEN"),
}).strict();
export const ModerationIdSchema = z.uuid().transform((v) => v.toLowerCase());
export const ModerationStatementSchema = z.strictObject({
  basis: z.enum(["TERMS", "LAW"]),
  basisDetail: z.string().trim().min(12).max(1000).refine(validUnicode),
  facts: z.string().trim().min(12).max(1500).refine(validUnicode),
});
export const ModerationVisibilitySchema = ModerationReasonSchema.extend({
  statement: ModerationStatementSchema,
}).strict();
export const ModerationContentActionSchema = ModerationVisibilitySchema.extend({
  action: z.enum(["HIDE", "RESTORE"]),
}).strict();
