import { describe, it, expect } from "vitest";
import {
  validateSharedFile,
  validateFormUploadFile,
  attendanceLabel,
  FILE_SIZE_LIMITS,
} from "./workshop-types";

describe("workshop file size & type rules", () => {
  it("allows PDFs up to 15 MB and rejects larger PDFs", () => {
    expect(
      validateSharedFile({ name: "guide.pdf", type: "application/pdf", size: FILE_SIZE_LIMITS.pdf }, "pdf"),
    ).toBeNull();
    expect(
      validateSharedFile({ name: "huge.pdf", type: "application/pdf", size: FILE_SIZE_LIMITS.pdf + 1 }, "pdf"),
    ).toContain("15 MB");
  });

  it("allows videos up to 10 MB and rejects larger videos", () => {
    expect(
      validateSharedFile({ name: "clip.mp4", type: "video/mp4", size: FILE_SIZE_LIMITS.video }, "video"),
    ).toBeNull();
    expect(
      validateSharedFile({ name: "big.mp4", type: "video/mp4", size: FILE_SIZE_LIMITS.video + 1 }, "video"),
    ).toContain("10 MB");
  });

  it("allows photos up to 10 MB and rejects non-images", () => {
    expect(
      validateSharedFile({ name: "court.jpg", type: "image/jpeg", size: FILE_SIZE_LIMITS.photo }, "photo"),
    ).toBeNull();
    expect(
      validateSharedFile({ name: "doc.pdf", type: "application/pdf", size: 1000 }, "photo"),
    ).toContain("image");
  });

  it("allows form uploads of photos or PDFs up to 15 MB only", () => {
    expect(validateFormUploadFile({ name: "id.pdf", type: "application/pdf", size: 15 * 1024 * 1024 })).toBeNull();
    expect(validateFormUploadFile({ name: "photo.png", type: "image/png", size: 4 * 1024 * 1024 })).toBeNull();
    expect(validateFormUploadFile({ name: "clip.mp4", type: "video/mp4", size: 1024 })).toContain("photos or PDF");
    expect(validateFormUploadFile({ name: "big.pdf", type: "application/pdf", size: 16 * 1024 * 1024 })).toContain(
      "15 MB",
    );
  });

  it("maps attendance statuses to clear report labels", () => {
    expect(attendanceLabel("present")).toBe("Present");
    expect(attendanceLabel("left_early")).toBe("Left Early");
    expect(attendanceLabel("absent")).toBe("Did Not Attend");
    expect(attendanceLabel("pending")).toBe("Pending");
  });
});