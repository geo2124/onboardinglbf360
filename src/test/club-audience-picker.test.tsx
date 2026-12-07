import { useState } from "react";
import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { ClubAudiencePicker, parseDivisionInput } from "@/components/ClubAudiencePicker";

function Picker() {
  const [men, setMen] = useState<string | null>(null);
  const [women, setWomen] = useState<string | null>(null);
  return <ClubAudiencePicker men={men} women={women} onMenChange={setMen} onWomenChange={setWomen} />;
}
describe("gender-specific divisions", () => {
  it("keeps multiple men's and women's divisions independent", () => {
    render(<Picker />);
    fireEvent.click(screen.getByRole("checkbox", { name: "Men" }));
    fireEvent.click(screen.getByRole("checkbox", { name: "Men D1" }));
    fireEvent.click(screen.getByRole("checkbox", { name: "Men D5" }));
    fireEvent.click(screen.getByRole("checkbox", { name: "Women" }));
    fireEvent.click(screen.getByRole("checkbox", { name: "Women D3" }));
    expect(screen.getByRole("checkbox", { name: "Men D1" })).toBeChecked();
    expect(screen.getByRole("checkbox", { name: "Men D5" })).toBeChecked();
    expect(screen.getByRole("checkbox", { name: "Women D3" })).toBeChecked();
    expect(screen.queryByRole("checkbox", { name: "Women D4" })).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole("checkbox", { name: "Men" }));
    expect(screen.queryByRole("checkbox", { name: "Men D1" })).not.toBeInTheDocument();
    expect(screen.getByRole("checkbox", { name: "Women D3" })).toBeChecked();
  });
  it("turns entered divisions into a unique selection list", () => {
    expect(parseDivisionInput(" Division 1, Division 2, Division 1, ")).toEqual(["Division 1", "Division 2"]);
    expect(parseDivisionInput(null)).toEqual([]);
  });
});