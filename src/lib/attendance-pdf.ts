import { PDFDocument, StandardFonts, rgb } from "pdf-lib";
import { attendanceLabel, type AttendanceStatus, type AudienceType } from "./workshop-types";

export interface AttendancePdfAttendee {
  full_name: string;
  email: string;
  presence_confirmed: boolean;
  presence_confirmed_at: string | null;
  attendance_status: string;
  attendance_note: string | null;
}

export interface AttendancePdfSession {
  title: string;
  audience_type: AudienceType;
  session_date: string;
  location: string | null;
  join_code: string;
}

function safeAscii(text: string): string {
  return text.replace(/[^\x20-\x7E]/g, " ");
}

export async function buildAttendancePdf(
  session: AttendancePdfSession,
  attendees: AttendancePdfAttendee[],
): Promise<Blob> {
  const pdf = await PDFDocument.create();
  const font = await pdf.embedFont(StandardFonts.Helvetica);
  const bold = await pdf.embedFont(StandardFonts.HelveticaBold);

  const pageWidth = 595.28; // A4
  const pageHeight = 841.89;
  const margin = 42;
  const contentWidth = pageWidth - margin * 2;

  const navy = rgb(0.06, 0.12, 0.18);
  const crimson = rgb(0.78, 0.12, 0.17);
  const slate = rgb(0.36, 0.42, 0.49);
  const lightBg = rgb(0.96, 0.97, 0.98);
  const border = rgb(0.86, 0.89, 0.92);
  const green = rgb(0.08, 0.48, 0.24);
  const amber = rgb(0.72, 0.45, 0.04);

  let page = pdf.addPage([pageWidth, pageHeight]);
  let y = pageHeight - margin;

  page.drawRectangle({ x: 0, y: pageHeight - 10, width: pageWidth, height: 10, color: crimson });

  page.drawText("LBF 360 WORKSHOP ATTENDANCE REPORT", {
    x: margin,
    y: y - 16,
    size: 16,
    font: bold,
    color: navy,
  });
  page.drawText("Lebanese Basketball Federation  |  Delivered by Vescio Sports", {
    x: margin,
    y: y - 33,
    size: 9.5,
    font,
    color: slate,
  });
  y -= 52;

  page.drawRectangle({
    x: margin,
    y: y - 56,
    width: contentWidth,
    height: 56,
    color: lightBg,
    borderColor: border,
    borderWidth: 1,
  });

  const audienceText = session.audience_type === "employees" ? "Federation Employees" : "Basketball Clubs";
  page.drawText(safeAscii(session.title), {
    x: margin + 12,
    y: y - 20,
    size: 12,
    font: bold,
    color: navy,
  });
  page.drawText(
    safeAscii(
      `Group: ${audienceText}   |   Date: ${session.session_date}   |   Code: ${session.join_code}${session.location ? `   |   Location: ${session.location}` : ""}`,
    ),
    { x: margin + 12, y: y - 40, size: 9, font, color: slate },
  );
  y -= 74;

  const presentCount = attendees.filter((a) => a.attendance_status === "present").length;
  const leftEarlyCount = attendees.filter((a) => a.attendance_status === "left_early").length;
  const absentCount = attendees.filter((a) => a.attendance_status === "absent").length;
  const pendingCount = attendees.filter((a) => a.attendance_status === "pending").length;

  page.drawText(
    `Total: ${attendees.length}     Present: ${presentCount}     Left Early: ${leftEarlyCount}     Did Not Attend: ${absentCount}     Pending: ${pendingCount}`,
    { x: margin, y, size: 9.5, font: bold, color: navy },
  );
  y -= 20;

  const cols = [
    { label: "#", x: margin + 6 },
    { label: "Attendee Name", x: margin + 30 },
    { label: "Email", x: margin + 155 },
    { label: "Check-In", x: margin + 300 },
    { label: "Final Status", x: margin + 362 },
    { label: "Notes", x: margin + 440 },
  ];

  const drawTableHeader = () => {
    page.drawRectangle({ x: margin, y: y - 20, width: contentWidth, height: 22, color: navy });
    for (const c of cols) {
      page.drawText(c.label, {
        x: c.x,
        y: y - 13,
        size: 8.5,
        font: bold,
        color: rgb(1, 1, 1),
      });
    }
    y -= 22;
  };

  drawTableHeader();

  const truncate = (text: string, maxChars: number) =>
    text.length > maxChars ? `${text.slice(0, maxChars - 1)}...` : text;

  attendees.forEach((a, idx) => {
    if (y < margin + 48) {
      page = pdf.addPage([pageWidth, pageHeight]);
      y = pageHeight - margin;
      drawTableHeader();
    }

    const rowHeight = 22;
    if (idx % 2 === 1) {
      page.drawRectangle({ x: margin, y: y - rowHeight, width: contentWidth, height: rowHeight, color: lightBg });
    }
    page.drawLine({
      start: { x: margin, y: y - rowHeight },
      end: { x: margin + contentWidth, y: y - rowHeight },
      thickness: 0.5,
      color: border,
    });

    const status = a.attendance_status as AttendanceStatus;
    const statusColor =
      status === "present"
        ? green
        : status === "left_early"
          ? amber
          : status === "absent"
            ? crimson
            : slate;

    const textY = y - 14;
    page.drawText(String(idx + 1), { x: cols[0]!.x, y: textY, size: 8.5, font, color: slate });
    page.drawText(safeAscii(truncate(a.full_name, 22)), { x: cols[1]!.x, y: textY, size: 8.5, font: bold, color: navy });
    page.drawText(safeAscii(truncate(a.email, 26)), { x: cols[2]!.x, y: textY, size: 8, font, color: slate });
    page.drawText(a.presence_confirmed ? "Confirmed" : "No", {
      x: cols[3]!.x,
      y: textY,
      size: 8,
      font: a.presence_confirmed ? bold : font,
      color: a.presence_confirmed ? green : slate,
    });
    page.drawText(attendanceLabel(status), { x: cols[4]!.x, y: textY, size: 8.5, font: bold, color: statusColor });
    page.drawText(safeAscii(truncate(a.attendance_note || "-", 14)), {
      x: cols[5]!.x,
      y: textY,
      size: 8,
      font,
      color: slate,
    });

    y -= rowHeight;
  });

  const generatedAt = new Date().toISOString().slice(0, 16).replace("T", " ") + " UTC";
  page.drawText(`Generated ${generatedAt}  |  Vescio Sports — LBF 360 Onboarding & Training`, {
    x: margin,
    y: 22,
    size: 8,
    font,
    color: slate,
  });

  const bytes = await pdf.save();
  return new Blob([bytes.buffer as ArrayBuffer], { type: "application/pdf" });
}

export function downloadBlob(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 30_000);
}

export async function deliverFile(blob: Blob, filename: string) {
  const file = new File([blob], filename, { type: blob.type });
  const touch = typeof window !== "undefined" && window.matchMedia("(pointer: coarse)").matches;
  if (touch && navigator.canShare?.({ files: [file] })) {
    try {
      await navigator.share({ files: [file], title: filename });
      return;
    } catch (e) {
      if ((e as DOMException).name === "AbortError") return;
    }
  }
  downloadBlob(blob, filename);
}