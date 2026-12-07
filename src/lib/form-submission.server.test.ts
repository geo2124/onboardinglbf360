import { beforeEach, describe, expect, it, vi } from "vitest";
import { getEditableResponse, saveFormSubmission } from "./form-submission.server";
import { FORM_LOCKED_MESSAGE } from "./form-submission";

const mocks = vi.hoisted(() => ({ read: vi.fn(), write: vi.fn(), insert: vi.fn(), update: vi.fn(), eq: vi.fn() }));
vi.mock("@/integrations/supabase/client.server", () => ({ supabaseAdmin: {
  from: () => {
    const chain = { select: () => chain, eq: (...args: unknown[]) => { mocks.eq(...args); return chain; },
      maybeSingle: mocks.read, single: mocks.write,
      update: (values: unknown) => { mocks.update(values); return chain; },
      insert: (values: unknown) => { mocks.insert(values); return chain; } };
    return chain;
  },
} }));
beforeEach(() => {
  vi.resetAllMocks();
  mocks.read.mockResolvedValue({ data: null, error: null });
  mocks.write.mockResolvedValue({ data: { id: "response", reopened_at: null }, error: null });
});
describe("individual form submission lifecycle", () => {
  it("locks a first submission", async () => {
    await saveFormSubmission("form", "attendee", "session", { text: "First answer" });
    expect(mocks.insert).toHaveBeenCalledWith(expect.objectContaining({ answers: { text: "First answer" }, reopened_at: null }));
  });
  it("rejects changes to a submitted form", async () => {
    mocks.read.mockResolvedValue({ data: { id: "response", reopened_at: null }, error: null });
    await expect(saveFormSubmission("form", "attendee", "session", {})).rejects.toThrow(FORM_LOCKED_MESSAGE);
    expect(mocks.update).not.toHaveBeenCalled();
  });
  it("rejects upload preparation for a locked response", async () => {
    mocks.read.mockResolvedValue({ data: { id: "response", reopened_at: null }, error: null });
    await expect(getEditableResponse("form", "attendee")).rejects.toThrow(FORM_LOCKED_MESSAGE);
    expect(mocks.eq).toHaveBeenCalledWith("attendee_id", "attendee");
  });
  it("permits one reopened update then locks again", async () => {
    const reopened = "2026-12-07T04:00:00Z";
    mocks.read.mockResolvedValue({ data: { id: "response", reopened_at: reopened }, error: null });
    await saveFormSubmission("form", "attendee", "session", { text: "Updated", checkbox: ["A"], boolean: false, upload: { fileName: "kept.pdf" } });
    expect(mocks.update).toHaveBeenCalledWith(expect.objectContaining({ reopened_at: null, answers: expect.objectContaining({ boolean: false, upload: { fileName: "kept.pdf" } }) }));
    expect(mocks.eq).toHaveBeenCalledWith("reopened_at", reopened);
    mocks.read.mockResolvedValue({ data: { id: "response", reopened_at: null }, error: null });
    await expect(saveFormSubmission("form", "attendee", "session", {})).rejects.toThrow(FORM_LOCKED_MESSAGE);
    expect(mocks.update).toHaveBeenCalledTimes(1);
  });
  it("rejects a racing update that has already consumed reopening", async () => {
    mocks.read.mockResolvedValue({ data: { id: "response", reopened_at: "2026-12-07T04:00:00Z" }, error: null });
    mocks.write.mockResolvedValue({ data: null, error: null });
    await expect(saveFormSubmission("form", "attendee", "session", {})).rejects.toThrow("already submitted");
  });
});