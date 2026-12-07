import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import {
  FILE_SIZE_LIMITS,
  generateJoinCode,
  type FormAnswerValue,
  type FormQuestion,
  type FormUploadAnswer,
} from "./workshop-types";
import { recipientIdsSchema, validateMaterialRecipients } from "./material-recipients";
import type { Json } from "@/integrations/supabase/types";
import { attendanceTotals } from "./attendance-totals";
import { clubAudienceSchema, requireClubDivisions } from "./session-audience";

function generateAccessToken(): string {
  const bytes = new Uint8Array(18);
  crypto.getRandomValues(bytes);
  return Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");
}

export const getFacilitatorAccess = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const email = (context.claims.email ?? "").toLowerCase();
    if (!email) return { allowed: false, isSuperAdmin: false, email: "" };
    const { data } = await context.supabase
      .from("facilitator_allowlist")
      .select("email, is_super_admin")
      .ilike("email", email)
      .maybeSingle();
    return {
      allowed: Boolean(data),
      isSuperAdmin: Boolean(data?.is_super_admin),
      email,
    };
  });

export const listFacilitators = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { data, error } = await context.supabase
      .from("facilitator_allowlist")
      .select("id, email, is_super_admin, added_by, created_at")
      .order("is_super_admin", { ascending: false })
      .order("created_at", { ascending: true });
    if (error) throw new Error(error.message);
    return data ?? [];
  });

export const addFacilitatorEmail = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) =>
    z.object({ email: z.string().trim().email("Please enter a valid email address").max(200) }).parse(input),
  )
  .handler(async ({ data, context }) => {
    const { data: created, error } = await context.supabase
      .from("facilitator_allowlist")
      .insert({
        email: data.email.toLowerCase(),
        is_super_admin: false,
        added_by: context.claims.email ?? null,
      })
      .select()
      .single();
    if (error) {
      if (error.code === "23505") throw new Error("This email already has facilitator access.");
      throw new Error(error.message);
    }
    return created;
  });

export const removeFacilitatorEmail = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => z.object({ id: z.string().uuid() }).parse(input))
  .handler(async ({ data, context }) => {
    const { error } = await context.supabase
      .from("facilitator_allowlist")
      .delete()
      .eq("id", data.id);
    if (error) throw new Error(error.message);
    return { ok: true };
  });

export const listSessions = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { supabase } = context;
    const { data: sessions, error } = await supabase
      .from("workshop_sessions")
      .select("id, title, audience_type, session_date, location, join_code, status, created_at, men_divisions, women_divisions")
      .order("session_date", { ascending: false })
      .order("created_at", { ascending: false });
    if (error) throw new Error(error.message);

    const { data: attendees, error: attErr } = await supabase
      .from("session_attendees")
      .select("session_id, presence_confirmed, attendance_status, attendee_group");
    if (attErr) throw new Error(attErr.message);

    const grouped = new Map<string, NonNullable<typeof attendees>>();
    for (const a of attendees ?? []) {
      const rows = grouped.get(a.session_id) ?? [];
      rows.push(a);
      grouped.set(a.session_id, rows);
    }

    return (sessions ?? []).map((s) => ({
      ...s,
      counts: attendanceTotals(grouped.get(s.id) ?? []),
      employeeCount: (grouped.get(s.id) ?? []).filter((a) => a.attendee_group === "employees").length,
      clubCount: (grouped.get(s.id) ?? []).filter((a) => a.attendee_group === "clubs").length,
    }));
  });

export const createSession = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) =>
    z
      .object({
        title: z.string().trim().min(2, "Session title is required").max(160),
        audienceType: z.enum(["employees", "clubs"]),
        sessionDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Valid date required"),
        location: z.string().trim().max(160).optional(),
      })
      .extend(clubAudienceSchema.shape)
      .parse(input),
  )
  .handler(async ({ data, context }) => {
    const { supabase, userId } = context;
    requireClubDivisions(data.audienceType, data.menDivisions, data.womenDivisions);
    const joinCode = generateJoinCode();
    const { data: created, error } = await supabase
      .from("workshop_sessions")
      .insert({
        facilitator_id: userId,
        title: data.title,
        audience_type: data.audienceType,
        session_date: data.sessionDate,
        location: data.location || null,
        join_code: joinCode,
        men_divisions: data.audienceType === "clubs" ? data.menDivisions : [],
        women_divisions: data.audienceType === "clubs" ? data.womenDivisions : [],
      })
      .select()
      .single();
    if (error) throw new Error(error.message);
    return created;
  });

export const deleteSession = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => z.object({ sessionId: z.string().uuid() }).parse(input))
  .handler(async ({ data, context }) => {
    const { error } = await context.supabase
      .from("workshop_sessions")
      .delete()
      .eq("id", data.sessionId);
    if (error) throw new Error(error.message);
    return { ok: true };
  });

export const updateClubAudience = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => clubAudienceSchema.extend({ sessionId: z.string().uuid() }).parse(input))
  .handler(async ({ data, context }) => {
    requireClubDivisions("clubs", data.menDivisions, data.womenDivisions);
    const { data: updated, error } = await context.supabase.from("workshop_sessions")
      .update({ men_divisions: data.menDivisions, women_divisions: data.womenDivisions })
      .eq("id", data.sessionId).eq("audience_type", "clubs").select("id").single();
    if (error || !updated) throw new Error("Could not update this club session.");
    return { ok: true };
  });

export const getSessionDetail = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => z.object({ sessionId: z.string().uuid() }).parse(input))
  .handler(async ({ data, context }) => {
    const { supabase } = context;
    const { data: session, error } = await supabase
      .from("workshop_sessions")
      .select("*")
      .eq("id", data.sessionId)
      .single();
    if (error || !session) throw new Error("Workshop session not found");

    const [attendeesRes, linksRes, filesRes, formsRes, responsesRes] = await Promise.all([
      supabase
        .from("session_attendees")
        .select("*")
        .eq("session_id", data.sessionId)
        .order("created_at", { ascending: true }),
      supabase
        .from("session_links")
        .select("*")
        .eq("session_id", data.sessionId)
        .order("created_at", { ascending: false }),
      supabase
        .from("session_files")
        .select("*")
        .eq("session_id", data.sessionId)
        .order("created_at", { ascending: false }),
      supabase
        .from("session_forms")
        .select("*")
        .eq("session_id", data.sessionId)
        .order("created_at", { ascending: false }),
      supabase
        .from("form_responses")
        .select("*")
        .eq("session_id", data.sessionId)
        .order("submitted_at", { ascending: false }),
    ]);

    if (attendeesRes.error) throw new Error(attendeesRes.error.message);
    if (linksRes.error) throw new Error(linksRes.error.message);
    if (filesRes.error) throw new Error(filesRes.error.message);
    if (formsRes.error) throw new Error(formsRes.error.message);
    if (responsesRes.error) throw new Error(responsesRes.error.message);

    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");

    const filesWithUrls = await Promise.all(
      (filesRes.data ?? []).map(async (f) => {
        const { data: signed } = await supabaseAdmin.storage
          .from("workshop-files")
          .createSignedUrl(f.storage_path, 3600);
        return { ...f, signedUrl: signed?.signedUrl ?? "" };
      }),
    );

    const responsesWithUrls = await Promise.all(
      (responsesRes.data ?? []).map(async (r) => {
        const rawAnswers = (r.answers ?? {}) as Record<string, FormAnswerValue>;
        const resolved: Record<string, FormAnswerValue> = { ...rawAnswers };
        for (const [k, v] of Object.entries(rawAnswers)) {
          if (v && typeof v === "object" && "storagePath" in v) {
            const upload = v as FormUploadAnswer;
            const { data: signed } = await supabaseAdmin.storage
              .from("workshop-files")
              .createSignedUrl(upload.storagePath, 3600);
            resolved[k] = { ...upload, signedUrl: signed?.signedUrl ?? "" };
          }
        }
        return { ...r, answers: resolved };
      }),
    );

    return {
      session,
      attendees: attendeesRes.data ?? [],
      links: linksRes.data ?? [],
      files: filesWithUrls,
      forms: (formsRes.data ?? []).map((f) => ({
        ...f,
        questions: (Array.isArray(f.questions) ? f.questions : []) as unknown as FormQuestion[],
      })),
      responses: responsesWithUrls,
    };
  });

export const addAttendees = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) =>
    z
      .object({
        sessionId: z.string().uuid(),
        attendees: z
          .array(
            z.object({
              fullName: z.string().trim().min(1, "Name is required").max(120),
              email: z.string().trim().email("Valid email is required").max(200),
            }),
          )
          .min(1),
        attendeeGroup: z.enum(["employees", "clubs"]).optional(),
      })
      .parse(input),
  )
  .handler(async ({ data, context }) => {
    const { data: session, error: sessionError } = await context.supabase.from("workshop_sessions")
      .select("audience_type").eq("id", data.sessionId).single();
    if (sessionError || !session) throw new Error("Workshop session not found.");
    const rows = data.attendees.map((a) => ({
      session_id: data.sessionId,
      full_name: a.fullName,
      email: a.email.toLowerCase(),
      access_token: generateAccessToken(),
      attendee_group: data.attendeeGroup ?? session.audience_type,
    }));
    const { data: inserted, error } = await context.supabase
      .from("session_attendees")
      .upsert(rows, { onConflict: "session_id,email", ignoreDuplicates: true })
      .select();
    if (error) throw new Error(error.message);
    return inserted ?? [];
  });

export const removeAttendee = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => z.object({ attendeeId: z.string().uuid() }).parse(input))
  .handler(async ({ data, context }) => {
    const { error } = await context.supabase
      .from("session_attendees")
      .delete()
      .eq("id", data.attendeeId);
    if (error) throw new Error(error.message);
    return { ok: true };
  });

export const updateAttendeeGroup = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => z.object({ attendeeId: z.string().uuid(), sessionId: z.string().uuid(), attendeeGroup: z.enum(["employees", "clubs"]) }).parse(input))
  .handler(async ({ data, context }) => {
    const { data: updated, error } = await context.supabase.from("session_attendees")
      .update({ attendee_group: data.attendeeGroup }).eq("id", data.attendeeId).eq("session_id", data.sessionId).select("id").single();
    if (error || !updated) throw new Error("Could not update this attendee's group.");
    return { ok: true };
  });

export const updateAttendance = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) =>
    z
      .object({
        attendeeId: z.string().uuid(),
        status: z.enum(["pending", "present", "left_early", "absent"]),
        note: z.string().trim().max(240).optional(),
      })
      .parse(input),
  )
  .handler(async ({ data, context }) => {
    const { error } = await context.supabase
      .from("session_attendees")
      .update({
        attendance_status: data.status,
        attendance_note: data.note ?? null,
      })
      .eq("id", data.attendeeId);
    if (error) throw new Error(error.message);
    return { ok: true };
  });

export const addSessionLink = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) =>
    z
      .object({
        sessionId: z.string().uuid(),
        title: z.string().trim().min(1).max(160),
        url: z.string().trim().url("Please enter a valid URL (including https://)"),
        description: z.string().trim().max(300).optional(),
        recipientIds: recipientIdsSchema,
      })
      .parse(input),
  )
  .handler(async ({ data, context }) => {
    const { data: sessionAttendees, error: recipientsError } = await context.supabase
      .from("session_attendees")
      .select("id")
      .eq("session_id", data.sessionId);
    if (recipientsError) throw new Error(recipientsError.message);
    const recipientIds = validateMaterialRecipients(data.recipientIds, (sessionAttendees ?? []).map((a) => a.id));

    const { data: created, error } = await context.supabase
      .from("session_links")
      .insert({
        session_id: data.sessionId,
        title: data.title,
        url: data.url,
        description: data.description || null,
        recipient_ids: recipientIds,
      })
      .select()
      .single();
    if (error) throw new Error(error.message);
    return created;
  });

export const deleteSessionLink = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => z.object({ linkId: z.string().uuid() }).parse(input))
  .handler(async ({ data, context }) => {
    const { error } = await context.supabase
      .from("session_links")
      .delete()
      .eq("id", data.linkId);
    if (error) throw new Error(error.message);
    return { ok: true };
  });

export const registerSessionFile = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) =>
    z
      .object({
        sessionId: z.string().uuid(),
        title: z.string().trim().min(1).max(160),
        fileType: z.enum(["pdf", "video", "photo"]),
        storagePath: z.string().min(1),
        fileSizeBytes: z.number().int().positive(),
        mimeType: z.string().min(1),
        recipientIds: recipientIdsSchema,
        isDownloadable: z.boolean().default(true),
      })
      .parse(input),
  )
  .handler(async ({ data, context }) => {
    const maxBytes = FILE_SIZE_LIMITS[data.fileType];
    if (data.fileSizeBytes > maxBytes) {
      throw new Error(`File exceeds maximum size for ${data.fileType}.`);
    }
    const { data: sessionAttendees, error: recipientsError } = await context.supabase
      .from("session_attendees")
      .select("id")
      .eq("session_id", data.sessionId);
    if (recipientsError) throw new Error(recipientsError.message);
    const recipientIds = validateMaterialRecipients(data.recipientIds, (sessionAttendees ?? []).map((a) => a.id));

    const { data: created, error } = await context.supabase
      .from("session_files")
      .insert({
        session_id: data.sessionId,
        title: data.title,
        file_type: data.fileType,
        storage_path: data.storagePath,
        public_url: data.storagePath,
        file_size_bytes: data.fileSizeBytes,
        mime_type: data.mimeType,
        recipient_ids: recipientIds,
        is_downloadable: data.isDownloadable,
      })
      .select()
      .single();
    if (error) throw new Error(error.message);
    return created;
  });

export const deleteSessionFile = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) =>
    z.object({ fileId: z.string().uuid(), storagePath: z.string().min(1) }).parse(input),
  )
  .handler(async ({ data, context }) => {
    const { error } = await context.supabase
      .from("session_files")
      .delete()
      .eq("id", data.fileId);
    if (error) throw new Error(error.message);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    await supabaseAdmin.storage.from("workshop-files").remove([data.storagePath]);
    return { ok: true };
  });

const QuestionSchema = z.object({
  id: z.string().min(1),
  label: z.string().trim().min(1).max(300),
  type: z.enum(["text", "radio", "buttons", "checkbox", "scale", "boolean", "upload"]),
  required: z.boolean(),
  options: z.array(z.string().trim().min(1)).optional(),
  scaleMin: z.number().int().optional(),
  scaleMax: z.number().int().optional(),
  scaleMinLabel: z.string().max(60).optional(),
  scaleMaxLabel: z.string().max(60).optional(),
});

export const createSessionForm = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) =>
    z
      .object({
        sessionId: z.string().uuid(),
        title: z.string().trim().min(1).max(160),
        description: z.string().trim().max(400).optional(),
        questions: z.array(QuestionSchema).min(1, "Add at least one question"),
        recipientIds: recipientIdsSchema,
      })
      .parse(input),
  )
  .handler(async ({ data, context }) => {
    const { data: sessionAttendees, error: recipientsError } = await context.supabase
      .from("session_attendees")
      .select("id")
      .eq("session_id", data.sessionId);
    if (recipientsError) throw new Error(recipientsError.message);
    const recipientIds = validateMaterialRecipients(data.recipientIds, (sessionAttendees ?? []).map((a) => a.id));

    const { data: created, error } = await context.supabase
      .from("session_forms")
      .insert({
        session_id: data.sessionId,
        title: data.title,
        description: data.description || null,
        questions: data.questions as unknown as NonNullable<Json>,
        is_published: true,
        recipient_ids: recipientIds,
      })
      .select()
      .single();
    if (error) throw new Error(error.message);
    return created;
  });

export const deleteSessionForm = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => z.object({ formId: z.string().uuid() }).parse(input))
  .handler(async ({ data, context }) => {
    const { error } = await context.supabase
      .from("session_forms")
      .delete()
      .eq("id", data.formId);
    if (error) throw new Error(error.message);
    return { ok: true };
  });

export const reopenAttendeeForm = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => z.object({ responseId: z.string().uuid(), sessionId: z.string().uuid() }).parse(input))
  .handler(async ({ data, context }) => {
    const { data: session } = await context.supabase.from("workshop_sessions")
      .select("id, status").eq("id", data.sessionId).eq("facilitator_id", context.userId).maybeSingle();
    if (!session || session.status !== "active") throw new Error("This active workshop is not available to you.");
    const { data: response } = await context.supabase.from("form_responses")
      .select("id, attendee_id").eq("id", data.responseId).eq("session_id", session.id).maybeSingle();
    if (!response) throw new Error("Form submission not found.");
    const { data: attendee } = await context.supabase.from("session_attendees")
      .select("access_revoked").eq("id", response.attendee_id).eq("session_id", session.id).maybeSingle();
    if (!attendee || attendee.access_revoked) throw new Error("This attendee no longer has workshop access.");
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: updated, error } = await supabaseAdmin.from("form_responses")
      .update({ reopened_at: new Date().toISOString() }).eq("id", response.id).eq("session_id", session.id)
      .is("reopened_at", null).select("id").single();
    if (error || !updated) throw new Error("This form is already reopened or could not be reopened.");
    return { ok: true };
  });

export const updateSessionFileDownload = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => z.object({ fileId: z.string().uuid(), isDownloadable: z.boolean() }).parse(input))
  .handler(async ({ data, context }) => {
    const { data: updated, error } = await context.supabase
      .from("session_files")
      .update({ is_downloadable: data.isDownloadable })
      .eq("id", data.fileId)
      .select("id")
      .single();
    if (error || !updated) throw new Error("Could not update this file's download setting.");
    return { ok: true };
  });


export const terminateSession = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => z.object({ sessionId: z.string().uuid() }).parse(input))
  .handler(async ({ data, context }) => {
    const { data: updated, error } = await context.supabase.from("workshop_sessions")
      .update({ status: "completed" }).eq("id", data.sessionId).select("id").single();
    if (error || !updated) throw new Error("Could not terminate this session.");
    return { ok: true };
  });

export const terminateAttendeeAccess = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => z.object({ attendeeId: z.string().uuid(), sessionId: z.string().uuid() }).parse(input))
  .handler(async ({ data, context }) => {
    const { data: updated, error } = await context.supabase.from("session_attendees")
      .update({ access_revoked: true }).eq("id", data.attendeeId).eq("session_id", data.sessionId).select("id").single();
    if (error || !updated) throw new Error("Could not terminate this attendee's access.");
    return { ok: true };
  });
