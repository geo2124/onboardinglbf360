import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { FORM_UPLOAD_MAX_BYTES, type FormQuestion } from "./workshop-types";
import { canReceiveMaterial, canDownloadMaterial } from "./material-recipients";
import type { Json } from "@/integrations/supabase/types";

export const attendeeSignInByEmail = createServerFn({ method: "POST" })
  .inputValidator((input: unknown) =>
    z
      .object({
        email: z.string().trim().email("Please enter a valid email address"),
        joinCode: z.string().trim().max(12).optional(),
      })
      .parse(input),
  )
  .handler(async ({ data }) => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const email = data.email.toLowerCase();
    const code = data.joinCode ? data.joinCode.toUpperCase() : "";

    const { data: rows, error } = await supabaseAdmin
      .from("session_attendees")
      .select(
        "id, full_name, email, access_token, presence_confirmed, session_id, workshop_sessions!inner(id, title, audience_type, session_date, location, join_code, status)",
      )
      .eq("email", email)
      .order("created_at", { ascending: false });

    if (error) throw new Error(error.message);

    const matches = (rows ?? []).filter((r) => {
      const sess = r.workshop_sessions as unknown as { join_code: string; status: string };
      if (code && sess.join_code.toUpperCase() !== code) return false;
      return true;
    });

    if (matches.length === 0) {
      throw new Error(
        code
          ? "No workshop pass found for that email and session code. Ask your facilitator to add your email."
          : "No workshop pass found for that email. Ask your facilitator to add your email to the session.",
      );
    }

    if (matches.length === 1) {
      const m = matches[0]!;
      return {
        mode: "single" as const,
        token: m.access_token,
      };
    }

    return {
      mode: "choose" as const,
      options: matches.map((m) => {
        const sess = m.workshop_sessions as unknown as {
          id: string;
          title: string;
          audience_type: string;
          session_date: string;
          join_code: string;
        };
        return {
          token: m.access_token,
          sessionTitle: sess.title,
          audienceType: sess.audience_type,
          sessionDate: sess.session_date,
          joinCode: sess.join_code,
        };
      }),
    };
  });

export const getAttendeeHub = createServerFn({ method: "GET" })
  .inputValidator((input: unknown) => z.object({ token: z.string().min(10) }).parse(input))
  .handler(async ({ data }) => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: attendee, error } = await supabaseAdmin
      .from("session_attendees")
      .select(
        "id, session_id, full_name, email, presence_confirmed, presence_confirmed_at, attendance_status",
      )
      .eq("access_token", data.token)
      .maybeSingle();

    if (error || !attendee) {
      throw new Error("Invalid or expired workshop pass. Please sign in again with your email.");
    }

    const [sessionRes, linksRes, filesRes, formsRes, responsesRes] = await Promise.all([
      supabaseAdmin
        .from("workshop_sessions")
        .select("id, title, audience_type, session_date, location, join_code, status")
        .eq("id", attendee.session_id)
        .single(),
      supabaseAdmin
        .from("session_links")
        .select("id, title, url, description, recipient_ids, created_at")
        .eq("session_id", attendee.session_id)
        .or(`recipient_ids.is.null,recipient_ids.cs.{${attendee.id}}`)
        .order("created_at", { ascending: false }),
      supabaseAdmin
        .from("session_files")
        .select("id, title, file_type, storage_path, file_size_bytes, mime_type, recipient_ids, is_downloadable, created_at")
        .eq("session_id", attendee.session_id)
        .or(`recipient_ids.is.null,recipient_ids.cs.{${attendee.id}}`)
        .order("created_at", { ascending: false }),
      supabaseAdmin
        .from("session_forms")
        .select("id, title, description, questions, recipient_ids, created_at")
        .eq("session_id", attendee.session_id)
        .eq("is_published", true)
        .or(`recipient_ids.is.null,recipient_ids.cs.{${attendee.id}}`)
        .order("created_at", { ascending: false }),
      supabaseAdmin
        .from("form_responses")
        .select("id, form_id, answers, submitted_at")
        .eq("attendee_id", attendee.id),
    ]);

    if (sessionRes.error || !sessionRes.data) throw new Error("Workshop session not found");

    const filesWithUrls = await Promise.all(
      (filesRes.data ?? []).map(async (f) => {
        const { data: signed } = await supabaseAdmin.storage
          .from("workshop-files")
          .createSignedUrl(f.storage_path, 3600);
        let downloadUrl = "";
        if (canDownloadMaterial(f.is_downloadable, f.recipient_ids, attendee.id)) {
          const filename = f.storage_path.split("/").pop() ?? "workshop-file";
          const { data: download } = await supabaseAdmin.storage
            .from("workshop-files")
            .createSignedUrl(f.storage_path, 300, { download: filename });
          downloadUrl = download?.signedUrl ?? "";
        }
        return { ...f, signedUrl: signed?.signedUrl ?? "", downloadUrl };
      }),
    );

    return {
      attendee,
      session: sessionRes.data,
      links: linksRes.data ?? [],
      files: filesWithUrls,
      forms: (formsRes.data ?? []).map((f) => ({
        ...f,
        questions: (Array.isArray(f.questions) ? f.questions : []) as unknown as FormQuestion[],
      })),
      responses: responsesRes.data ?? [],
    };
  });

export const confirmAttendeePresence = createServerFn({ method: "POST" })
  .inputValidator((input: unknown) => z.object({ token: z.string().min(10) }).parse(input))
  .handler(async ({ data }) => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: attendee, error: findErr } = await supabaseAdmin
      .from("session_attendees")
      .select("id, attendance_status")
      .eq("access_token", data.token)
      .maybeSingle();
    if (findErr || !attendee) throw new Error("Invalid workshop pass.");

    const nextStatus = attendee.attendance_status === "pending" ? "present" : attendee.attendance_status;
    const { data: updated, error } = await supabaseAdmin
      .from("session_attendees")
      .update({
        presence_confirmed: true,
        presence_confirmed_at: new Date().toISOString(),
        attendance_status: nextStatus,
      })
      .eq("id", attendee.id)
      .select("presence_confirmed, presence_confirmed_at, attendance_status")
      .single();
    if (error) throw new Error(error.message);
    return updated;
  });

export const createAttendeeUploadUrl = createServerFn({ method: "POST" })
  .inputValidator((input: unknown) =>
    z
      .object({
        token: z.string().min(10),
        formId: z.string().uuid(),
        questionId: z.string().min(1),
        fileName: z.string().min(1).max(200),
        mimeType: z.string().min(1),
        sizeBytes: z.number().int().positive(),
      })
      .parse(input),
  )
  .handler(async ({ data }) => {
    if (data.sizeBytes > FORM_UPLOAD_MAX_BYTES) {
      throw new Error("Upload exceeds the 15 MB limit.");
    }
    if (data.mimeType !== "application/pdf" && !data.mimeType.startsWith("image/")) {
      throw new Error("Only photos or PDF files are allowed.");
    }
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: attendee } = await supabaseAdmin
      .from("session_attendees")
      .select("id, session_id")
      .eq("access_token", data.token)
      .maybeSingle();
    if (!attendee) throw new Error("Invalid workshop pass.");

    const { data: form, error: formError } = await supabaseAdmin
      .from("session_forms")
      .select("recipient_ids, questions")
      .eq("id", data.formId)
      .eq("session_id", attendee.session_id)
      .eq("is_published", true)
      .maybeSingle();
    if (formError || !form || !canReceiveMaterial(form.recipient_ids, attendee.id)) {
      throw new Error("This form is not available to you.");
    }
    const questions = (Array.isArray(form.questions) ? form.questions : []) as unknown as FormQuestion[];
    if (!questions.some((q) => q.id === data.questionId && q.type === "upload")) {
      throw new Error("This upload question is not available.");
    }


    const safeName = data.fileName.replace(/[^a-zA-Z0-9._-]/g, "_");
    const storagePath = `${attendee.session_id}/form-uploads/${data.formId}/${attendee.id}/${Date.now()}-${safeName}`;

    const { data: signed, error } = await supabaseAdmin.storage
      .from("workshop-files")
      .createSignedUploadUrl(storagePath);
    if (error || !signed) throw new Error(error?.message ?? "Could not prepare upload");

    return {
      storagePath,
      signedUrl: signed.signedUrl,
      uploadToken: signed.token,
    };
  });

export const submitAttendeeForm = createServerFn({ method: "POST" })
  .inputValidator((input: unknown) =>
    z
      .object({
        token: z.string().min(10),
        formId: z.string().uuid(),
        answers: z.record(z.string(), z.unknown()),
      })
      .parse(input),
  )
  .handler(async ({ data }) => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: attendee } = await supabaseAdmin
      .from("session_attendees")
      .select("id, session_id")
      .eq("access_token", data.token)
      .maybeSingle();
    if (!attendee) throw new Error("Invalid workshop pass.");

    const { data: form, error: formError } = await supabaseAdmin
      .from("session_forms")
      .select("recipient_ids, questions")
      .eq("id", data.formId)
      .eq("session_id", attendee.session_id)
      .eq("is_published", true)
      .maybeSingle();
    if (formError || !form || !canReceiveMaterial(form.recipient_ids, attendee.id)) {
      throw new Error("This form is not available to you.");
    }


    const { data: saved, error } = await supabaseAdmin
      .from("form_responses")
      .upsert(
        {
          form_id: data.formId,
          session_id: attendee.session_id,
          attendee_id: attendee.id,
          answers: data.answers as unknown as NonNullable<Json>,
          submitted_at: new Date().toISOString(),
        },
        { onConflict: "form_id,attendee_id" },
      )
      .select()
      .single();
    if (error) throw new Error(error.message);
    return saved;
  });