import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { TerminateAccessButton } from "@/components/TerminateAccessButton";

afterEach(cleanup);
describe("termination confirmation", () => {
  for (const label of ["Terminate Session", "Terminate Access"]) {
    it(`${label} only acts after explicit confirmation`, () => {
      const confirmed = vi.fn();
      render(<TerminateAccessButton label={label} title="Confirm termination?" description="Access ends; records are retained." disabled={false} onConfirm={confirmed} />);
      fireEvent.click(screen.getByRole("button", { name: label }));
      expect(confirmed).not.toHaveBeenCalled();
      fireEvent.click(screen.getByRole("button", { name: "Cancel" }));
      expect(confirmed).not.toHaveBeenCalled();
      fireEvent.click(screen.getByRole("button", { name: label }));
      fireEvent.click(screen.getByRole("button", { name: "Confirm Termination" }));
      expect(confirmed).toHaveBeenCalledTimes(1);
    });
  }
});