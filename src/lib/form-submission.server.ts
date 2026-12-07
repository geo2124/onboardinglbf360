import type { Json } from "@/integrations/supabase/types";
import { requireEditableResponse } from "./form-submission";

export async function getEditableResponse(formId: string, attendeeId: string) {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const { data, error } = await supabaseAdmin.from("form_responses")
    .select("id, reopened_at").eq("form_id", formId).eq("attendee_id", attendeeId).maybeSingle();
  if (error) throw new Error("Could not check form submission.");
  requireEditableResponse(data);
  return data;
}

export async function saveFormSubmission(formId: string, attendeeId: string, sessionId: string, answers: NonNullable<Json>) {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const existing = await getEditableResponse(formId, attendeeId);
  const values = { answers, submitted_at: new Date().toISOString(), reopened_at: null };
  // Conditional update consumes exactly one reopening; unique inserts reject simultaneous first submissions.
  const query = existing
    ? supabaseAdmin.from("form_responses").update(values).eq("id", existing.id).eq("reopened_at", existing.reopened_at!)
    : supabaseAdmin.from("form_responses").insert({ ...values, form_id: formId, attendee_id: attendeeId, session_id: sessionId });
  const { data, error } = await query.select().single();
  if (error || !data) throw new Error("This form could not be submitted. Refresh to check whether it is already submitted.");
  return data;
}