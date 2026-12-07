import { useState } from "react";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { RecipientPicker } from "@/components/RecipientPicker";
import { FormBuilderDialog } from "@/components/FormBuilderDialog";

const attendees = [
  { id: "00000000-0000-4000-8000-000000000001", full_name: "Test Attendee One", email: "one@example.test" },
  { id: "00000000-0000-4000-8000-000000000002", full_name: "Test Attendee Two", email: "two@example.test" },
];
beforeEach(() => {
  vi.stubGlobal("ResizeObserver", class {
    observe() {}
    unobserve() {}
    disconnect() {}
  });
});
afterEach(() => { cleanup(); vi.unstubAllGlobals(); });

describe("recipient selection controls", () => {
  it("sends a form to the Employees group without selecting club representatives", () => {
    const create = vi.fn();
    const grouped = attendees.map((a, i) => ({ ...a, attendee_group: i === 0 ? "employees" : "clubs" }));
    render(<FormBuilderDialog attendees={grouped} isPending={false} onCreate={create} />);
    fireEvent.click(screen.getByRole("button", { name: "Build & Send Form" }));
    fireEvent.change(screen.getByLabelText("Form Title", { exact: true }), { target: { value: "Employee feedback" } });
    fireEvent.change(screen.getByPlaceholderText("Enter your question...", { exact: true }), { target: { value: "Your feedback?" } });
    fireEvent.click(screen.getByRole("button", { name: "Employees (1)" }));
    fireEvent.click(screen.getByRole("button", { name: "Publish Form to Attendees" }));
    expect(create).toHaveBeenCalledWith(expect.objectContaining({ recipientIds: [attendees[0]!.id] }));
  });
  it("selects one, then multiple, then returns to everyone", () => {
    const changed = vi.fn();
    function Harness() {
      const [value, setValue] = useState<string[] | null>(null);
      return <RecipientPicker attendees={attendees} value={value} onChange={(next) => { setValue(next); changed(next); }} />;
    }
    render(<Harness />);
    fireEvent.click(screen.getByRole("button", { name: "Selected attendees" }));
    expect(changed).toHaveBeenLastCalledWith([]);
    fireEvent.click(screen.getByRole("checkbox", { name: "Test Attendee One one@example.test" }));
    expect(changed).toHaveBeenLastCalledWith([attendees[0]!.id]);
    fireEvent.click(screen.getByRole("checkbox", { name: "Test Attendee Two two@example.test" }));
    expect(changed).toHaveBeenLastCalledWith(attendees.map((a) => a.id));
    fireEvent.click(screen.getByRole("checkbox", { name: "Test Attendee One one@example.test" }));
    expect(changed).toHaveBeenLastCalledWith([attendees[1]!.id]);
    fireEvent.click(screen.getByRole("button", { name: "All attendees (2)" }));
    expect(changed).toHaveBeenLastCalledWith(null);
  });

  it("sends a form with multiple recipients and blocks an empty selection", () => {
    const create = vi.fn();
    render(<FormBuilderDialog attendees={attendees} isPending={false} onCreate={create} />);
    fireEvent.click(screen.getByRole("button", { name: "Build & Send Form" }));
    fireEvent.change(screen.getByLabelText("Form Title", { exact: true }), { target: { value: "Test targeted form" } });
    fireEvent.change(screen.getByPlaceholderText("Enter your question...", { exact: true }), { target: { value: "Your feedback?" } });
    fireEvent.click(screen.getByRole("button", { name: "Selected attendees" }));
    fireEvent.click(screen.getByRole("button", { name: "Publish Form to Attendees" }));
    expect(create).not.toHaveBeenCalled();
    for (const a of attendees) fireEvent.click(screen.getByRole("checkbox", { name: `${a.full_name} ${a.email}` }));
    fireEvent.click(screen.getByRole("button", { name: "Publish Form to Attendees" }));
    expect(create).toHaveBeenCalledWith(expect.objectContaining({ title: "Test targeted form", recipientIds: attendees.map((a) => a.id) }));
  });
});