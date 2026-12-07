import { z } from "zod";

export async function serveWorkshopFile(request: Request, fileId: string): Promise<Response> {
  const url = new URL(request.url);
  const input = z.object({ fileId: z.string().uuid(), token: z.string().min(10) }).safeParse({ fileId: fileId, token: url.searchParams.get("token") });
  const headers = { "Cache-Control": "private, no-store", "Referrer-Policy": "no-referrer" };
  if (!input.success) return new Response("Invalid file request.", { status: 400, headers });
  const { getWorkshopPass } = await import("./workshop-access.server");
  const { canReceiveMaterial } = await import("./material-recipients");
  let pass;
  try { pass = await getWorkshopPass(input.data.token); }
  catch { return new Response("Invalid workshop pass.", { status: 401, headers }); }
  if (pass.accessState !== "active") return new Response("Workshop access has ended.", { status: 403, headers });
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const { data: file, error } = await supabaseAdmin.from("session_files")
    .select("storage_path, recipient_ids, is_downloadable, mime_type")
    .eq("id", input.data.fileId).eq("session_id", pass.attendee.session_id).maybeSingle();
  if (error || !file || !canReceiveMaterial(file.recipient_ids, pass.attendee.id)) return new Response("File not available.", { status: 404, headers });
  const download = url.searchParams.get("download") === "1";
  if (download && !file.is_downloadable) return new Response("Downloads are disabled for this file.", { status: 403, headers });
  const { data: signed } = await supabaseAdmin.storage.from("workshop-files").createSignedUrl(file.storage_path, 60);
  if (!signed) return new Response("File unavailable.", { status: 502, headers });
  const range = request.headers.get("range");
  const upstream = await fetch(signed.signedUrl, { headers: range ? { Range: range } : {} });
  if (!upstream.ok && upstream.status !== 206) return new Response("File unavailable.", { status: upstream.status, headers });
  const responseHeaders = new Headers(headers);
  responseHeaders.set("Content-Type", file.mime_type);
  responseHeaders.set("X-Content-Type-Options", "nosniff");
  const name = (file.storage_path.split("/").pop() ?? "workshop-file").replace(/[^a-zA-Z0-9._-]/g, "_");
  responseHeaders.set("Content-Disposition", `${download ? "attachment" : "inline"}; filename="${name}"`);
  for (const key of ["content-range", "accept-ranges"]) {
    const value = upstream.headers.get(key);
    if (value) responseHeaders.set(key, value);
  }
  return new Response(upstream.body, { status: upstream.status, headers: responseHeaders });
}
