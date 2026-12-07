import { z } from "zod";

// Null broadcasts to everyone; an empty selected list must never broadcast.
export const recipientIdsSchema = z.array(z.string().uuid()).min(1, "Select at least one attendee.").nullable().default(null);

export function canReceiveMaterial(recipientIds: string[] | null, attendeeId: string): boolean {
  return recipientIds === null || recipientIds.includes(attendeeId);
}

export function validateMaterialRecipients(recipientIds: string[] | null, sessionAttendeeIds: string[]): string[] | null {
  if (recipientIds === null) return null;
  const unique = [...new Set(recipientIds)];
  if (!unique.length) throw new Error("Select at least one attendee.");
  if (unique.some((id) => !sessionAttendeeIds.includes(id))) {
    throw new Error("Selected attendees must belong to this session.");
  }
  return unique;
}

export function recipientLabel(recipientIds: string[] | null, attendees: Array<{ id: string; full_name: string }>): string {
  if (recipientIds === null) return "All attendees";
  return `Only: ${recipientIds.map((id) => attendees.find((a) => a.id === id)?.full_name ?? "Removed attendee").join(", ")}`;
}
export function canDownloadMaterial(isDownloadable: boolean, recipientIds: string[] | null, attendeeId: string): boolean {
  return isDownloadable && canReceiveMaterial(recipientIds, attendeeId);
}
