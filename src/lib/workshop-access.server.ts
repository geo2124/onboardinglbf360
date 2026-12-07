import { workshopAccessState } from "./workshop-access";

export async function getWorkshopPass(token: string) {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const { data: attendee, error } = await supabaseAdmin
    .from("session_attendees")
    .select("id, session_id, full_name, email, presence_confirmed, presence_confirmed_at, attendance_status, access_revoked")
    .eq("access_token", token)
    .maybeSingle();
  if (error || !attendee) throw new Error("Invalid or expired workshop pass.");
  const { data: session, error: sessionError } = await supabaseAdmin
    .from("workshop_sessions")
    .select("id, title, audience_type, session_date, location, join_code, status")
    .eq("id", attendee.session_id)
    .single();
  if (sessionError || !session) throw new Error("Workshop session not found.");
  return { attendee, session, accessState: workshopAccessState(session.status, attendee.access_revoked) };
}