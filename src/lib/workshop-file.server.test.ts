import { beforeEach, afterEach, describe, expect, it, vi } from "vitest";
import { serveWorkshopFile } from "./workshop-file.server";

const mocks = vi.hoisted(() => ({ pass: vi.fn(), file: vi.fn(), sign: vi.fn(), fetch: vi.fn() }));
vi.mock("./workshop-access.server", () => ({ getWorkshopPass: mocks.pass }));
vi.mock("@/integrations/supabase/client.server", () => ({
  supabaseAdmin: {
    from: () => {
      const chain = { select: () => chain, eq: () => chain, maybeSingle: mocks.file };
      return chain;
    },
    storage: { from: () => ({ createSignedUrl: mocks.sign }) },
  },
}));
const fileId = "00000000-0000-4000-8000-000000000001";
const request = (download = false) => new Request(`http://localhost/api/workshop-file/${fileId}?token=test-workshop-pass${download ? "&download=1" : ""}`);

beforeEach(() => {
  vi.resetAllMocks();
  mocks.pass.mockResolvedValue({ accessState: "active", attendee: { id: "attendee-one", session_id: "session-one" } });
  mocks.file.mockResolvedValue({ data: { storage_path: "owner/session/guide.pdf", recipient_ids: null, is_downloadable: true, mime_type: "application/pdf" }, error: null });
  mocks.sign.mockResolvedValue({ data: { signedUrl: "https://example.test/file" } });
  mocks.fetch.mockImplementation(async () => new Response("test file bytes", { headers: { "Content-Type": "application/pdf" } }));
  vi.stubGlobal("fetch", mocks.fetch);
});
afterEach(() => vi.unstubAllGlobals());

describe("access-checked workshop file delivery", () => {
  for (const accessState of ["completed", "revoked"]) {
    it(`rejects both viewing and downloading when access is ${accessState}`, async () => {
      mocks.pass.mockResolvedValue({ accessState, attendee: { id: "attendee-one", session_id: "session-one" } });
      expect((await serveWorkshopFile(request(), fileId)).status).toBe(403);
      expect((await serveWorkshopFile(request(true), fileId)).status).toBe(403);
      expect(mocks.file).not.toHaveBeenCalled();
      expect(mocks.fetch).not.toHaveBeenCalled();
    });
  }
  it("requires a valid workshop pass", async () => {
    mocks.pass.mockRejectedValue(new Error("Invalid pass"));
    expect((await serveWorkshopFile(request(), fileId)).status).toBe(401);
    expect(mocks.fetch).not.toHaveBeenCalled();
  });
  it("restricts files to selected recipients", async () => {
    mocks.file.mockResolvedValue({ data: { recipient_ids: ["another-attendee"], is_downloadable: true }, error: null });
    expect((await serveWorkshopFile(request(), fileId)).status).toBe(404);
    expect(mocks.fetch).not.toHaveBeenCalled();
  });
  it("blocks download requests for view-only files", async () => {
    mocks.file.mockResolvedValue({ data: { recipient_ids: null, is_downloadable: false }, error: null });
    expect((await serveWorkshopFile(request(true), fileId)).status).toBe(403);
    expect(mocks.fetch).not.toHaveBeenCalled();
  });
  it("streams an attachment for an allowed download without caching it", async () => {
    const response = await serveWorkshopFile(request(true), fileId);
    expect(response.status).toBe(200);
    expect(response.headers.get("Content-Disposition")).toBe('attachment; filename="guide.pdf"');
    expect(response.headers.get("Cache-Control")).toBe("private, no-store");
    expect(await response.text()).toBe("test file bytes");
  });
  it("keeps video range requests working", async () => {
    mocks.fetch.mockImplementation(async () => new Response("part", { status: 206, headers: { "Content-Range": "bytes 0-3/10", "Accept-Ranges": "bytes" } }));
    const rangedRequest = new Request(request().url, { headers: { Range: "bytes=0-3" } });
    const response = await serveWorkshopFile(rangedRequest, fileId);
    expect(mocks.fetch).toHaveBeenCalledWith("https://example.test/file", { headers: { Range: "bytes=0-3" } });
    expect(response.status).toBe(206);
    expect(response.headers.get("Content-Range")).toBe("bytes 0-3/10");
  });
});