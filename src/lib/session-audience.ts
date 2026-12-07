import { z } from "zod";

export const MEN_DIVISIONS = ["D1", "D2", "D3", "D4", "D5"] as const;
export const WOMEN_DIVISIONS = ["D1", "D2", "D3"] as const;
export const clubAudienceSchema = z.object({
  menDivisions: z.array(z.enum(MEN_DIVISIONS)).transform((v) => [...new Set(v)]).default([]),
  womenDivisions: z.array(z.enum(WOMEN_DIVISIONS)).transform((v) => [...new Set(v)]).default([]),
});
export function requireClubDivisions(audience: string, men: string[], women: string[]) {
  if (audience === "clubs" && men.length + women.length === 0) throw new Error("Select at least one gender and division for this club session.");
}
export function clubAudienceLabel(men: readonly string[] = [], women: readonly string[] = []) {
  return [men.length ? `Men: ${men.join(", ")}` : "", women.length ? `Women: ${women.join(", ")}` : ""].filter(Boolean).join(" • ");
}