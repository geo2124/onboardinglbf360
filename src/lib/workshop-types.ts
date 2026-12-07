export type AudienceType = "employees" | "clubs";
export type AttendanceStatus = "pending" | "present" | "left_early" | "absent";
export type SharedFileType = "pdf" | "video" | "photo";

export type FormQuestionType =
  | "text"
  | "radio"
  | "buttons"
  | "checkbox"
  | "scale"
  | "boolean"
  | "upload";

export interface FormQuestion {
  id: string;
  label: string;
  type: FormQuestionType;
  required: boolean;
  options?: string[];
  scaleMin?: number;
  scaleMax?: number;
  scaleMinLabel?: string;
  scaleMaxLabel?: string;
}

export interface FormUploadAnswer {
  fileName: string;
  storagePath: string;
  mimeType: string;
  sizeBytes: number;
  signedUrl?: string;
}

export type FormAnswerValue = string | string[] | number | boolean | FormUploadAnswer | null;

export const FILE_SIZE_LIMITS: Record<SharedFileType, number> = {
  pdf: 15 * 1024 * 1024, // 15 MB
  video: 10 * 1024 * 1024, // 10 MB
  photo: 10 * 1024 * 1024, // 10 MB
};

export const FORM_UPLOAD_MAX_BYTES = 15 * 1024 * 1024; // 15 MB for photos or PDFs

export function validateSharedFile(
  file: { name: string; type: string; size: number },
  expectedType: SharedFileType,
): string | null {
  if (file.size <= 0) return "File is empty.";
  const limit = FILE_SIZE_LIMITS[expectedType];
  const limitMb = Math.round(limit / (1024 * 1024));
  if (file.size > limit) {
    return `File exceeds the ${limitMb} MB limit for ${expectedType}s.`;
  }
  if (expectedType === "pdf" && file.type !== "application/pdf") {
    return "Please select a PDF file.";
  }
  if (expectedType === "video" && !file.type.startsWith("video/")) {
    return "Please select a video file.";
  }
  if (expectedType === "photo" && !file.type.startsWith("image/")) {
    return "Please select an image file.";
  }
  return null;
}

export function validateFormUploadFile(file: { name: string; type: string; size: number }): string | null {
  if (file.size <= 0) return "File is empty.";
  if (file.size > FORM_UPLOAD_MAX_BYTES) {
    return "Upload exceeds the 15 MB limit.";
  }
  const ok = file.type === "application/pdf" || file.type.startsWith("image/");
  if (!ok) {
    return "Only photos or PDF files are allowed.";
  }
  return null;
}

export function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export function generateJoinCode(): string {
  const chars = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  let out = "";
  for (let i = 0; i < 6; i++) {
    out += chars[Math.floor(Math.random() * chars.length)] ?? "X";
  }
  return out;
}

export function attendanceLabel(status: AttendanceStatus): string {
  switch (status) {
    case "present":
      return "Present";
    case "left_early":
      return "Left Early";
    case "absent":
      return "Did Not Attend";
    default:
      return "Pending";
  }
}