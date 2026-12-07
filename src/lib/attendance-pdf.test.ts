import { describe, expect, it, vi } from "vitest";
import { PDFPage, PDFDocument } from "pdf-lib";
import { buildAttendancePdf } from "./attendance-pdf";

describe("attendance PDF totals and club audience", () => {
  it("exports the exact same totals with independent gender divisions", async () => {
    const draw = vi.spyOn(PDFPage.prototype, "drawText");
    try {
      const blob = await buildAttendancePdf({ title: "Club training", audience_type: "clubs", session_date: "2026-12-07", location: null, join_code: "TEST01", men_divisions: ["D1", "D5"], women_divisions: ["D2", "D3"] },
        ["present", "absent", "pending", "left_early"].map((status, i) => ({ full_name: `Attendee ${i}`, email: `a${i}@example.test`, attendance_status: status, presence_confirmed: status === "present", presence_confirmed_at: null, attendance_note: null })));
      const lines = draw.mock.calls.map((call) => call[0]);
      expect(lines).toContain("Total Attendees: 4     Present: 1     Absent: 1");
      expect(lines).toContain("Left Early: 1     Pending: 1     Check-ins Confirmed: 1");
      expect(lines.some((text) => text.includes("Men: D1, D5") && text.includes("Women: D2, D3"))).toBe(true);
      const bytes = await new Promise<ArrayBuffer>((resolve, reject) => { const reader = new FileReader(); reader.onload = () => resolve(reader.result as ArrayBuffer); reader.onerror = reject; reader.readAsArrayBuffer(blob); });
      expect((await PDFDocument.load(bytes)).getPageCount()).toBe(1);
    } finally { draw.mockRestore(); }
  });
});