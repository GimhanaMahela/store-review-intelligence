import { z } from "zod";

export const decisionSchema = z.discriminatedUnion("decision", [
  z.object({ decision: z.literal("approve"), reason: z.string().trim().max(500).optional() }),
  z.object({ decision: z.literal("reject"), reason: z.string().trim().max(500).optional() }),
  z.object({ decision: z.literal("fixed"), reason: z.string().trim().max(500).optional() }),
  z.object({
    decision: z.literal("edit"),
    reason: z.string().trim().max(500).optional(),
    problem: z.string().trim().min(10).max(300),
    action: z.string().trim().min(10).max(300),
  }),
]);
export type Decision = z.infer<typeof decisionSchema>;
export type InsightStatus = "draft" | "approved" | "rejected" | "fixed";

/** Status after a decision, or an error message if the change is not allowed. */
export function nextStatus(current: InsightStatus, decision: Decision["decision"]): InsightStatus | { error: string } {
  switch (decision) {
    case "approve":
      return current === "draft" || current === "rejected" ? "approved" : { error: `Cannot approve a ${current} insight` };
    case "reject":
      return current === "draft" || current === "approved" ? "rejected" : { error: `Cannot reject a ${current} insight` };
    case "fixed":
      return current === "approved" ? "fixed" : { error: "Only approved insights can be marked fixed" };
    case "edit":
      return current === "fixed" ? { error: "Fixed insights cannot be edited" } : current;
  }
}
