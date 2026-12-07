import { RecipientPicker, type RecipientAttendee } from "@/components/RecipientPicker";
import { useState } from "react";
import { Plus, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import type { FormQuestion, FormQuestionType } from "@/lib/workshop-types";

const QUESTION_TYPE_LABELS: Record<FormQuestionType, string> = {
  text: "Text Field",
  radio: "Multiple Choice (Radio)",
  buttons: "Multiple Choice (Buttons)",
  checkbox: "Multiple Select (Checkboxes)",
  scale: "Scale Bar (1–5 / 1–10)",
  boolean: "Boolean (Yes / No)",
  upload: "File Upload (Photo or PDF ≤ 15 MB)",
};

function makeQuestion(): FormQuestion {
  return {
    id: crypto.randomUUID(),
    label: "",
    type: "text",
    required: true,
    options: ["Option 1", "Option 2"],
    scaleMin: 1,
    scaleMax: 5,
    scaleMinLabel: "Low",
    scaleMaxLabel: "High",
  };
}

export function FormBuilderDialog({
  onCreate,
  isPending,
  attendees,
}: {
  attendees: RecipientAttendee[];
  onCreate: (payload: { title: string; description?: string; questions: FormQuestion[]; recipientIds: string[] | null }) => void;
  isPending: boolean;
}) {
  const [recipientIds, setRecipientIds] = useState<string[] | null>(null);
  const [open, setOpen] = useState(false);
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [questions, setQuestions] = useState<FormQuestion[]>([makeQuestion()]);

  function updateQ(id: string, patch: Partial<FormQuestion>) {
    setQuestions((prev) => prev.map((q) => (q.id === id ? { ...q, ...patch } : q)));
  }

  function removeQ(id: string) {
    setQuestions((prev) => prev.filter((q) => q.id !== id));
  }

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!title.trim()) {
      toast.error("Please enter a form title.");
      return;
    }
    if (recipientIds !== null && !recipientIds.length) {
      toast.error("Select at least one attendee.");
      return;
    }
    const cleaned: FormQuestion[] = [];
    for (const q of questions) {
      if (!q.label.trim()) {
        toast.error("Every question needs a prompt.");
        return;
      }
      const needsOptions = q.type === "radio" || q.type === "buttons" || q.type === "checkbox";
      const opts = (q.options ?? []).map((o) => o.trim()).filter(Boolean);
      if (needsOptions && opts.length < 2) {
        toast.error(`"${q.label}" needs at least 2 options.`);
        return;
      }
      cleaned.push({
        id: q.id,
        label: q.label.trim(),
        type: q.type,
        required: q.required,
        ...(needsOptions ? { options: opts } : {}),
        ...(q.type === "scale"
          ? {
              scaleMin: q.scaleMin ?? 1,
              scaleMax: q.scaleMax ?? 5,
              scaleMinLabel: q.scaleMinLabel || "Low",
              scaleMaxLabel: q.scaleMaxLabel || "High",
            }
          : {}),
      });
    }
    onCreate({
      title: title.trim(),
      ...(description.trim() ? { description: description.trim() } : {}),
      questions: cleaned,
      recipientIds,
    });
    setRecipientIds(null);
    setTitle("");
    setDescription("");
    setQuestions([makeQuestion()]);
    setOpen(false);
  }

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button size="sm" className="font-semibold">
          <Plus className="mr-1.5 h-4 w-4" />
          Build &amp; Send Form
        </Button>
      </DialogTrigger>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle>Build Workshop Form</DialogTitle>
          <DialogDescription>
            Add questions and choose who receives this form in their workshop app.
          </DialogDescription>
        </DialogHeader>
        <form onSubmit={handleSubmit} className="space-y-4">
          <RecipientPicker attendees={attendees} value={recipientIds} onChange={setRecipientIds} />
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="form-title">Form Title</Label>
              <Input
                id="form-title"
                required
                placeholder="e.g. LBF 360 Readiness Survey"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="form-desc">Description (optional)</Label>
              <Input
                id="form-desc"
                placeholder="Quick 2-minute feedback"
                value={description}
                onChange={(e) => setDescription(e.target.value)}
              />
            </div>
          </div>

          <div className="space-y-3">
            {questions.map((q, idx) => {
              const needsOptions = q.type === "radio" || q.type === "buttons" || q.type === "checkbox";
              return (
                <div key={q.id} className="space-y-3 rounded-lg border bg-muted/30 p-3.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-bold uppercase tracking-wide text-muted-foreground">
                      Question {idx + 1}
                    </span>
                    <div className="flex items-center gap-3">
                      <label className="flex items-center gap-1.5 text-xs">
                        <Switch checked={q.required} onCheckedChange={(v) => updateQ(q.id, { required: v })} />
                        Required
                      </label>
                      {questions.length > 1 && (
                        <Button type="button" size="icon" variant="ghost" onClick={() => removeQ(q.id)}>
                          <Trash2 className="h-4 w-4 text-destructive" />
                        </Button>
                      )}
                    </div>
                  </div>

                  <div className="grid gap-2.5 sm:grid-cols-[1.4fr_1fr]">
                    <Input
                      placeholder="Enter your question..."
                      value={q.label}
                      onChange={(e) => updateQ(q.id, { label: e.target.value })}
                    />
                    <Select
                      value={q.type}
                      onValueChange={(v) => updateQ(q.id, { type: v as FormQuestionType })}
                    >
                      <SelectTrigger>
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        {Object.entries(QUESTION_TYPE_LABELS).map(([k, lbl]) => (
                          <SelectItem key={k} value={k}>
                            {lbl}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>

                  {needsOptions && (
                    <div className="space-y-2">
                      <Label className="text-xs text-muted-foreground">Options (one per line)</Label>
                      <textarea
                        rows={3}
                        className="w-full rounded-md border bg-background px-3 py-2 text-sm"
                        value={(q.options ?? []).join("\n")}
                        onChange={(e) => updateQ(q.id, { options: e.target.value.split("\n") })}
                        placeholder={"Option A\nOption B\nOption C"}
                      />
                    </div>
                  )}

                  {q.type === "scale" && (
                    <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                      <div>
                        <Label className="text-xs">Min</Label>
                        <Input
                          type="number"
                          min={0}
                          max={5}
                          value={q.scaleMin ?? 1}
                          onChange={(e) => updateQ(q.id, { scaleMin: Number(e.target.value) })}
                        />
                      </div>
                      <div>
                        <Label className="text-xs">Max</Label>
                        <Input
                          type="number"
                          min={2}
                          max={10}
                          value={q.scaleMax ?? 5}
                          onChange={(e) => updateQ(q.id, { scaleMax: Number(e.target.value) })}
                        />
                      </div>
                      <div>
                        <Label className="text-xs">Min Label</Label>
                        <Input
                          value={q.scaleMinLabel ?? ""}
                          onChange={(e) => updateQ(q.id, { scaleMinLabel: e.target.value })}
                        />
                      </div>
                      <div>
                        <Label className="text-xs">Max Label</Label>
                        <Input
                          value={q.scaleMaxLabel ?? ""}
                          onChange={(e) => updateQ(q.id, { scaleMaxLabel: e.target.value })}
                        />
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 pt-2">
            <Button type="button" variant="outline" size="sm" onClick={() => setQuestions((p) => [...p, makeQuestion()])}>
              <Plus className="mr-1.5 h-4 w-4" />
              Add Question
            </Button>
            <Button type="submit" disabled={isPending || (recipientIds !== null && !recipientIds.length)} className="font-semibold">
              {isPending ? "Publishing..." : "Publish Form to Attendees"}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}