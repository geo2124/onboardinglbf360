import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({ session: vi.fn(), response: vi.fn(), attendee: vi.fn(), update: vi.fn(), save: vi.fn() }));
vi.mock("@tanstack/react-start", () => ({ createServerFn: () => {
  const chain = { middleware: () => chain, inputValidator: () => chain, handler: (fn: unknown) => fn };
  return chain;
} }));
vi.mock("@/integrations/supabase/auth-middleware", () => ({ requireSupabaseAuth: {} }));
vi.mock("@/integrations/supabase/client.server", () => ({ supabaseAdmin: { from: () => {
  const chain = { update: (value: unknown) => { mocks.update(value); return chain; }, eq: () => chain, is: () => chain, select: () => chain, single: mocks.save };
  return chain;
} } }));
import { reopenAttendeeForm } from "./facilitator.functions";
const reopen = reopenAttendeeForm as unknown as (args: unknown) => Promise<unknown>;
const context = { userId: "owner", supabase: { from: (table: string) => {
  const read = table === "workshop_sessions" ? mocks.session : table === "form_responses" ? mocks.response : mocks.attendee;
  const chain = { select: () => chain, eq: () => chain, maybeSingle: read };
  return chain;
} } };
const run = () => reopen({ context, data: { responseId: "response", sessionId: "session" } });
beforeEach(() => {
  vi.resetAllMocks();
  mocks.session.mockResolvedValue({ data: { id: "session", status: "active" } });
  mocks.response.mockResolvedValue({ data: { id: "response", attendee_id: "attendee" } });
  mocks.attendee.mockResolvedValue({ data: { access_revoked: false } });
  mocks.save.mockResolvedValue({ data: { id: "response" }, error: null });
});
describe("facilitator reopening", () => {
  it("reopens an individual response without changing its previous answers", async () => {
    await expect(run()).resolves.toEqual({ ok: true });
    expect(mocks.update).toHaveBeenCalledWith({ reopened_at: expect.any(String) });
  });
  it("refuses a session not accessible to the facilitator", async () => {
    mocks.session.mockResolvedValue({ data: null });
    await expect(run()).rejects.toThrow("not available");
    expect(mocks.update).not.toHaveBeenCalled();
  });
  it("refuses reopening after session completion", async () => {
    mocks.session.mockResolvedValue({ data: { id: "session", status: "completed" } });
    await expect(run()).rejects.toThrow("not available");
    expect(mocks.update).not.toHaveBeenCalled();
  });
  it("refuses reopening for revoked attendees", async () => {
    mocks.attendee.mockResolvedValue({ data: { access_revoked: true } });
    await expect(run()).rejects.toThrow("no longer has workshop access");
    expect(mocks.update).not.toHaveBeenCalled();
  });
});