import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import {
  CheckCircle2,
  Link2,
  FolderOpen,
  ClipboardList,
  ExternalLink,
  Download,
  RefreshCw,
  LogOut,
  FileText,
  Film,
  Image as ImageIcon,
  Upload,
} from "lucide-react";
import { toast } from "sonner";
import { SESSION_COMPLETE_MESSAGE, ACCESS_TERMINATED_MESSAGE } from "@/lib/workshop-access";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { Slider } from "@/components/ui/slider";
import {
  getAttendeeHub,
  confirmAttendeePresence,
  createAttendeeUploadUrl,
  submitAttendeeForm,
} from "@/lib/attendee.functions";
import {
  formatFileSize,
  validateFormUploadFile,
  type FormQuestion,
  type FormUploadAnswer,
} from "@/lib/workshop-types";
import lbfLogo from "@/assets/lbf360-transparent.png.asset.json";
import vescioLight from "@/assets/vescio-light.png.asset.json";

const ATTENDEE_TOKEN_KEY = "lbf360_attendee_token";

export const Route = createFileRoute("/attend")({
  validateSearch: (search: Record<string, unknown>) => ({
    token: typeof search["token"] === "string" ? search["token"] : "",
  }),
  head: () => ({
    meta: [
      { title: "Live Workshop — LBF 360" },
      { name: "description", content: "Attendee live workshop hub for LBF 360 onboarding by Vescio Sports." },
      { property: "og:title", content: "Live Workshop — LBF 360" },
      { property: "og:description", content: "Confirm presence, open pushed links & files, and submit forms." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: AttendeeHubPage,
});

type AttendTab = "links" | "files" | "forms";

function AttendeeHubPage() {
  const search = Route.useSearch();
  const navigate = useNavigate();
  const queryClient = useQueryClient();

  const [token, setToken] = useState<string>(search.token);
  const [activeTab, setActiveTab] = useState<AttendTab>("links");

  useEffect(() => {
    if (search.token) {
      localStorage.setItem(ATTENDEE_TOKEN_KEY, search.token);
      setToken(search.token);
    } else {
      const saved = localStorage.getItem(ATTENDEE_TOKEN_KEY);
      if (saved) setToken(saved);
      else navigate({ to: "/", replace: true });
    }
  }, [search.token, navigate]);

  const hubFn = useServerFn(getAttendeeHub);
  const confirmFn = useServerFn(confirmAttendeePresence);

  const { data, isLoading, error, isFetching, refetch } = useQuery({
    queryKey: ["attendee-hub", token],
    queryFn: () => hubFn({ data: { token } }),
    enabled: Boolean(token),
    refetchInterval: (query) => query.state.data && query.state.data.accessState !== "active" ? false : 3_000,
    refetchOnWindowFocus: "always",
    retry: false,
  });

  const confirmMut = useMutation({
    mutationFn: () => confirmFn({ data: { token } }),
    onSuccess: () => {
      toast.success("Presence confirmed!");
      queryClient.invalidateQueries({ queryKey: ["attendee-hub", token] });
    },
    onError: (err) => toast.error(err instanceof Error ? err.message : "Could not confirm presence"),
  });

  function handleLeave() {
    localStorage.removeItem(ATTENDEE_TOKEN_KEY);
    navigate({ to: "/", replace: true });
  }

  if (!token || isLoading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-background p-6">
        <div className="space-y-3 text-center">
          <img src={lbfLogo.url} alt="LBF 360" className="mx-auto h-20 w-auto max-w-full object-contain sm:h-10" />
          <p className="text-sm text-muted-foreground">Loading your live workshop...</p>
        </div>
      </div>
    );
  }

  if (error || !data) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-background p-6">
        <Card className="w-full max-w-md text-center">
          <CardHeader>
            <CardTitle className="text-lg text-navy">Workshop Pass Not Found</CardTitle>
            <CardDescription>
              {error instanceof Error ? error.message : "Please sign in again using your email."}
            </CardDescription>
          </CardHeader>
          <CardContent>
            <Button onClick={handleLeave} className="w-full">
              Back to Check-In
            </Button>
          </CardContent>
        </Card>
      </div>
    );
  }

  if (data.accessState !== "active") {
    return (
      <main className="flex min-h-screen items-center justify-center bg-background p-6">
        <p className="max-w-md text-center text-lg font-medium text-navy">
          {data.accessState === "completed" ? SESSION_COMPLETE_MESSAGE : ACCESS_TERMINATED_MESSAGE}
        </p>
      </main>
    );
  }

  const { attendee, session, links, files, forms, responses } = data;

  return (
    <div className="flex min-h-screen flex-col bg-background pb-20 sm:pb-8">
      {/* Sticky Mobile App Top Bar */}
      <header className="sticky top-0 z-30 border-b bg-card/95 backdrop-blur">
        <div className="mx-auto grid max-w-3xl grid-cols-[minmax(0,1fr)_auto] items-center gap-3 px-4 py-2.5">
          <div className="flex min-w-0 flex-col items-start gap-2.5 sm:flex-row sm:items-center">
            <img src={lbfLogo.url} alt="LBF 360" className="h-16 w-auto max-w-40 shrink-0 object-contain sm:h-7" />
            <div className="min-w-0">
              <p className="truncate text-sm font-bold text-navy">{session.title}</p>
              <p className="truncate text-xs text-muted-foreground">{attendee.full_name}</p>
            </div>
          </div>
          <div className="flex shrink-0 items-center gap-1">
            <Button size="icon" variant="ghost" onClick={() => refetch()} aria-label="Refresh">
              <RefreshCw className={`h-4 w-4 ${isFetching ? "animate-spin" : ""}`} />
            </Button>
            <Button size="icon" variant="ghost" onClick={handleLeave} aria-label="Leave workshop">
              <LogOut className="h-4 w-4" />
            </Button>
          </div>
        </div>
      </header>

      <main className="mx-auto w-full max-w-3xl flex-1 space-y-5 px-4 py-4">
        {/* Presence Confirmation Banner */}
        {attendee.presence_confirmed ? (
          <div className="flex items-center justify-between gap-3 rounded-xl border border-success/30 bg-success/10 p-3.5">
            <div className="flex items-center gap-2.5">
              <CheckCircle2 className="h-5 w-5 shrink-0 text-success" />
              <div>
                <p className="text-sm font-bold text-foreground">Presence Confirmed</p>
                <p className="text-xs text-muted-foreground">
                  You are checked in as {attendee.email}
                </p>
              </div>
            </div>
            <Badge className="bg-success text-success-foreground">Checked In</Badge>
          </div>
        ) : (
          <div className="flex flex-col gap-3 rounded-xl border-2 border-primary/40 bg-primary/5 p-4 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <p className="font-bold text-navy">Confirm Your Presence</p>
              <p className="text-xs text-muted-foreground">
                Tap the button below to record your live attendance for this LBF 360 workshop.
              </p>
            </div>
            <Button
              onClick={() => confirmMut.mutate()}
              disabled={confirmMut.isPending}
              className="h-11 shrink-0 font-semibold"
            >
              <CheckCircle2 className="mr-1.5 h-4 w-4" />
              {confirmMut.isPending ? "Confirming..." : "Confirm My Presence"}
            </Button>
          </div>
        )}

        {/* Desktop Tab Switcher */}
        <div className="hidden grid-cols-3 gap-2 rounded-xl bg-muted p-1 sm:grid">
          {(
            [
              { id: "links", label: `Links (${links.length})`, icon: Link2 },
              { id: "files", label: `Files (${files.length})`, icon: FolderOpen },
              { id: "forms", label: `Forms (${forms.length})`, icon: ClipboardList },
            ] as const
          ).map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setActiveTab(t.id)}
              className={`flex items-center justify-center gap-2 rounded-lg py-2 text-sm font-semibold transition-colors ${
                activeTab === t.id ? "bg-card text-navy shadow-sm" : "text-muted-foreground hover:text-foreground"
              }`}
            >
              <t.icon className="h-4 w-4" />
              {t.label}
            </button>
          ))}
        </div>

        {/* LINKS */}
        {activeTab === "links" && (
          <section className="space-y-3">
            <h2 className="text-sm font-bold uppercase tracking-wider text-muted-foreground">Pushed Links</h2>
            {links.length === 0 ? (
              <Card className="border-dashed py-10 text-center">
                <CardContent className="text-sm text-muted-foreground">
                  No links pushed yet. They will appear here as soon as your facilitator sends them.
                </CardContent>
              </Card>
            ) : (
              links.map((l) => (
                <a
                  key={l.id}
                  href={l.url}
                  target="_blank"
                  rel="noreferrer"
                  className="flex items-center justify-between gap-3 rounded-xl border bg-card p-4 shadow-sm transition-colors hover:border-primary"
                >
                  <div className="min-w-0 space-y-0.5">
                    <div className="flex items-center gap-2">
                      <p className="truncate font-semibold text-navy">{l.title}</p>
                      {l.recipient_ids !== null && (
                        <Badge variant="secondary" className="shrink-0 text-[10px]">
                          Personal
                        </Badge>
                      )}
                    </div>
                    {l.description && <p className="text-xs text-muted-foreground">{l.description}</p>}
                    <p className="truncate text-xs text-vescio">{l.url}</p>
                  </div>
                  <ExternalLink className="h-5 w-5 shrink-0 text-primary" />
                </a>
              ))
            )}
          </section>
        )}

        {/* FILES */}
        {activeTab === "files" && (
          <section className="space-y-3">
            <h2 className="text-sm font-bold uppercase tracking-wider text-muted-foreground">Shared Files</h2>
            {files.length === 0 ? (
              <Card className="border-dashed py-10 text-center">
                <CardContent className="text-sm text-muted-foreground">
                  No files shared yet. PDFs, videos, and photos sent by your facilitator will appear here.
                </CardContent>
              </Card>
            ) : (
              files.map((f) => (
                <Card key={f.id} className="overflow-hidden">
                  <CardContent className="space-y-3 p-4">
                    <div className="flex items-center justify-between gap-3">
                      <div className="flex min-w-0 items-center gap-3">
                        <div className="grid h-10 w-10 shrink-0 place-items-center rounded-lg bg-accent text-vescio">
                          {f.file_type === "pdf" ? (
                            <FileText className="h-5 w-5" />
                          ) : f.file_type === "video" ? (
                            <Film className="h-5 w-5" />
                          ) : (
                            <ImageIcon className="h-5 w-5" />
                          )}
                        </div>
                        <div className="min-w-0">
                          <p className="truncate font-semibold text-navy">{f.title}</p>
                          <p className="text-xs text-muted-foreground">
                            {f.file_type.toUpperCase()} • {formatFileSize(f.file_size_bytes)}
                          </p>
                        </div>
                      </div>
                      {f.signedUrl && (
                        <Button asChild size="sm" variant="outline" className="shrink-0">
                          <a href={f.signedUrl} target="_blank" rel="noreferrer">
                            <ExternalLink className="mr-1.5 h-4 w-4" />
                            Open
                          </a>
                        </Button>
                      )}
                    </div>
                    {f.is_downloadable && f.downloadUrl ? (
                      <Button asChild size="sm" variant="outline">
                        <a href={f.downloadUrl}><Download className="mr-1.5 h-4 w-4" />Download</a>
                      </Button>
                    ) : <Badge variant="outline">View-only</Badge>}

                    {f.file_type === "photo" && f.signedUrl && (
                      <img
                        src={f.signedUrl}
                        alt={f.title}
                        className="max-h-72 w-full rounded-lg border object-contain bg-muted/30"
                      />
                    )}

                    {f.file_type === "video" && f.signedUrl && (
                      <video controls playsInline controlsList={f.is_downloadable ? undefined : "nodownload"} className="max-h-72 w-full rounded-lg bg-black" src={f.signedUrl} />
                    )}
                  </CardContent>
                </Card>
              ))
            )}
          </section>
        )}

        {/* FORMS */}
        {activeTab === "forms" && (
          <section className="space-y-4">
            <h2 className="text-sm font-bold uppercase tracking-wider text-muted-foreground">Workshop Forms</h2>
            {forms.length === 0 ? (
              <Card className="border-dashed py-10 text-center">
                <CardContent className="text-sm text-muted-foreground">
                  No forms published yet. When your facilitator sends a form, it will appear here.
                </CardContent>
              </Card>
            ) : (
              forms.map((form) => {
                const existing = responses.find((r) => r.form_id === form.id);
                return (
                  <AttendeeFormCard
                    key={`${form.id}:${existing?.reopened_at ?? existing?.submitted_at ?? "new"}`}
                    token={token}
                    form={form}
                    submittedAt={existing?.submitted_at ?? null}
                    reopenedAt={existing?.reopened_at ?? null}
                    initialAnswers={(existing?.answers as Record<string, unknown> | undefined) ?? {}}
                    onSubmitted={() => queryClient.invalidateQueries({ queryKey: ["attendee-hub", token] })}
                  />
                );
              })
            )}
          </section>
        )}

        <div className="flex items-center justify-center gap-2 pt-4 opacity-70">
          <span className="text-[11px] text-muted-foreground">Powered by</span>
          <img src={vescioLight.url} alt="Vescio Sports" className="h-5 w-auto object-contain" />
        </div>
      </main>

      {/* Mobile App Bottom Navigation Bar */}
      <nav className="fixed inset-x-0 bottom-0 z-30 grid grid-cols-3 border-t bg-card/95 pb-[env(safe-area-inset-bottom)] backdrop-blur sm:hidden">
        {(
          [
            { id: "links", label: "Links", count: links.length, icon: Link2 },
            { id: "files", label: "Files", count: files.length, icon: FolderOpen },
            { id: "forms", label: "Forms", count: forms.length, icon: ClipboardList },
          ] as const
        ).map((t) => {
          const active = activeTab === t.id;
          return (
            <button
              key={t.id}
              type="button"
              onClick={() => setActiveTab(t.id)}
              className={`flex flex-col items-center justify-center gap-0.5 py-2.5 text-xs font-semibold ${
                active ? "text-primary" : "text-muted-foreground"
              }`}
            >
              <t.icon className="h-5 w-5" />
              <span>
                {t.label} ({t.count})
              </span>
            </button>
          );
        })}
      </nav>
    </div>
  );
}

function AttendeeFormCard({
  token,
  form,
  submittedAt,
  reopenedAt,
  initialAnswers,
  onSubmitted,
}: {
  token: string;
  form: { id: string; title: string; description: string | null; questions: FormQuestion[] };
  submittedAt: string | null;
  reopenedAt: string | null;
  initialAnswers: Record<string, unknown>;
  onSubmitted: () => void;
}) {
  const uploadUrlFn = useServerFn(createAttendeeUploadUrl);
  const submitFn = useServerFn(submitAttendeeForm);

  const [answers, setAnswers] = useState<Record<string, unknown>>(initialAnswers);
  const [uploadingQ, setUploadingQ] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [justSubmitted, setJustSubmitted] = useState(false);
  const locked = justSubmitted || Boolean(submittedAt && !reopenedAt);

  function setVal(qId: string, val: unknown) {
    setAnswers((prev) => ({ ...prev, [qId]: val }));
  }

  async function handleFileSelect(qId: string, file: File | null) {
    if (!file) return;
    const errMsg = validateFormUploadFile(file);
    if (errMsg) {
      toast.error(errMsg);
      return;
    }
    setUploadingQ(qId);
    try {
      const { signedUrl, storagePath } = await uploadUrlFn({
        data: {
          token,
          formId: form.id,
          questionId: qId,
          fileName: file.name,
          mimeType: file.type,
          sizeBytes: file.size,
        },
      });
      const putRes = await fetch(signedUrl, {
        method: "PUT",
        headers: { "Content-Type": file.type },
        body: file,
      });
      if (!putRes.ok) throw new Error("Upload failed");
      const uploaded: FormUploadAnswer = {
        fileName: file.name,
        storagePath,
        mimeType: file.type,
        sizeBytes: file.size,
      };
      setVal(qId, uploaded);
      toast.success("File uploaded");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not upload file");
    } finally {
      setUploadingQ(null);
    }
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    for (const q of form.questions) {
      if (!q.required) continue;
      const v = answers[q.id];
      const empty =
        v === undefined ||
        v === null ||
        v === "" ||
        (Array.isArray(v) && v.length === 0);
      if (empty) {
        toast.error(`Please answer: "${q.label}"`);
        return;
      }
    }
    setSubmitting(true);
    try {
      await submitFn({ data: { token, formId: form.id, answers } });
      setJustSubmitted(true);
      toast.success("Form submitted!");
      onSubmitted();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Submission failed");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <Card>
      <CardHeader className="pb-3">
        <div className="flex items-start justify-between gap-2">
          <div>
            <CardTitle className="text-base text-navy">{form.title}</CardTitle>
            {!locked && form.description && <CardDescription>{form.description}</CardDescription>}
          </div>
          {locked && (
            <Badge className="shrink-0 bg-success text-success-foreground">Submitted</Badge>
          )}
        </div>
      </CardHeader>
      {!locked && (
      <CardContent>
        {reopenedAt && <p className="mb-4 text-sm text-muted-foreground">Reopened by your facilitator. Your previous answers are loaded below.</p>}
        <form onSubmit={handleSubmit} className="space-y-5">
          {form.questions.map((q) => (
            <div key={q.id} className="space-y-2">
              <Label className="text-sm font-semibold text-foreground">
                {q.label}
                {q.required && <span className="ml-1 text-primary">*</span>}
              </Label>

              {q.type === "text" && (
                <Input
                  value={typeof answers[q.id] === "string" ? (answers[q.id] as string) : ""}
                  onChange={(e) => setVal(q.id, e.target.value)}
                  placeholder="Type your answer..."
                />
              )}

              {q.type === "radio" && (
                <RadioGroup
                  value={typeof answers[q.id] === "string" ? (answers[q.id] as string) : ""}
                  onValueChange={(v) => setVal(q.id, v)}
                  className="space-y-2"
                >
                  {(q.options ?? []).map((opt) => (
                    <label key={opt} className="flex items-center gap-2.5 rounded-lg border p-2.5 text-sm">
                      <RadioGroupItem value={opt} id={`${q.id}-${opt}`} />
                      <span>{opt}</span>
                    </label>
                  ))}
                </RadioGroup>
              )}

              {q.type === "buttons" && (
                <div className="flex flex-wrap gap-2">
                  {(q.options ?? []).map((opt) => {
                    const selected = answers[q.id] === opt;
                    return (
                      <button
                        key={opt}
                        type="button"
                        onClick={() => setVal(q.id, opt)}
                        className={`rounded-lg border-2 px-3.5 py-2 text-sm font-semibold transition-colors ${
                          selected
                            ? "border-primary bg-primary text-primary-foreground"
                            : "border-border bg-background text-foreground hover:border-primary/50"
                        }`}
                      >
                        {opt}
                      </button>
                    );
                  })}
                </div>
              )}

              {q.type === "checkbox" && (
                <div className="space-y-2">
                  {(q.options ?? []).map((opt) => {
                    const arr = Array.isArray(answers[q.id]) ? (answers[q.id] as string[]) : [];
                    const checked = arr.includes(opt);
                    return (
                      <label key={opt} className="flex items-center gap-2.5 rounded-lg border p-2.5 text-sm">
                        <Checkbox
                          checked={checked}
                          onCheckedChange={(c) => {
                            const next = c ? [...arr, opt] : arr.filter((x) => x !== opt);
                            setVal(q.id, next);
                          }}
                        />
                        <span>{opt}</span>
                      </label>
                    );
                  })}
                </div>
              )}

              {q.type === "scale" && (() => {
                const min = q.scaleMin ?? 1;
                const max = q.scaleMax ?? 5;
                const cur = typeof answers[q.id] === "number" ? (answers[q.id] as number) : Math.round((min + max) / 2);
                return (
                  <div className="space-y-2 rounded-lg border bg-muted/30 p-3">
                    <div className="flex items-center justify-between text-xs text-muted-foreground">
                      <span>{q.scaleMinLabel || min}</span>
                      <span className="rounded bg-navy px-2 py-0.5 text-sm font-bold text-navy-foreground">{cur}</span>
                      <span>{q.scaleMaxLabel || max}</span>
                    </div>
                    <Slider
                      min={min}
                      max={max}
                      step={1}
                      value={[cur]}
                      onValueChange={(vals) => setVal(q.id, vals[0] ?? min)}
                    />
                  </div>
                );
              })()}

              {q.type === "boolean" && (
                <div className="grid grid-cols-2 gap-2">
                  {[
                    { label: "Yes", val: true },
                    { label: "No", val: false },
                  ].map((opt) => {
                    const selected = answers[q.id] === opt.val;
                    return (
                      <button
                        key={opt.label}
                        type="button"
                        onClick={() => setVal(q.id, opt.val)}
                        className={`rounded-lg border-2 py-2.5 text-sm font-bold transition-colors ${
                          selected
                            ? "border-primary bg-primary text-primary-foreground"
                            : "border-border bg-background text-foreground hover:border-primary/50"
                        }`}
                      >
                        {opt.label}
                      </button>
                    );
                  })}
                </div>
              )}

              {q.type === "upload" && (
                <div className="space-y-2">
                  <label className="flex cursor-pointer items-center justify-center gap-2 rounded-lg border-2 border-dashed bg-muted/30 p-4 text-sm font-medium text-muted-foreground hover:border-primary hover:text-foreground">
                    <Upload className="h-4 w-4" />
                    <span>
                      {uploadingQ === q.id
                        ? "Uploading..."
                        : "Tap to upload photo or PDF (max 15 MB)"}
                    </span>
                    <input
                      type="file"
                      accept="image/*,application/pdf"
                      className="hidden"
                      disabled={uploadingQ === q.id}
                      onChange={(e) => handleFileSelect(q.id, e.target.files?.[0] ?? null)}
                    />
                  </label>
                  {Boolean(answers[q.id] && typeof answers[q.id] === "object" && "fileName" in (answers[q.id] as object)) && (
                    <p className="text-xs font-medium text-success">
                      Uploaded: {(answers[q.id] as FormUploadAnswer).fileName}
                    </p>
                  )}
                </div>
              )}
            </div>
          ))}

          <Button type="submit" className="h-11 w-full font-semibold" disabled={submitting || uploadingQ !== null}>
            {submitting ? "Submitting..." : submittedAt ? "Update Submission" : "Submit Form"}
          </Button>
        </form>
      </CardContent>
      )}
    </Card>
  );
}