import { createFileRoute, Link } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import {
  ArrowLeft,
  Users,
  Building2,
  Copy,
  FileDown,
  Link2,
  FileUp,
  ClipboardList,
  Trash2,
  ExternalLink,
  CheckCircle2,
  Clock,
  FileText,
  Film,
  Image as ImageIcon,
  UserPlus,
} from "lucide-react";
import { toast } from "sonner";
import { BrandHeader } from "@/components/BrandHeader";
import { RecipientPicker } from "@/components/RecipientPicker";
import { TerminateAccessButton } from "@/components/TerminateAccessButton";
import { recipientLabel } from "@/lib/material-recipients";
import { FormBuilderDialog } from "@/components/FormBuilderDialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { supabase } from "@/integrations/supabase/client";
import {
  getSessionDetail,
  addAttendees,
  removeAttendee,
  updateAttendance,
  addSessionLink,
  deleteSessionLink,
  registerSessionFile,
  deleteSessionFile,
  createSessionForm,
  deleteSessionForm,
  updateSessionFileDownload,
  terminateSession,
  terminateAttendeeAccess,
  reopenAttendeeForm,
} from "@/lib/facilitator.functions";
import {
  validateSharedFile,
  formatFileSize,
  type AttendanceStatus,
  type AudienceType,
  type SharedFileType,
  type FormQuestion,
  type FormUploadAnswer,
} from "@/lib/workshop-types";
import { buildAttendancePdf, deliverFile } from "@/lib/attendance-pdf";
import { attendanceTotals } from "@/lib/attendance-totals";
import { clubAudienceLabel } from "@/lib/session-audience";
import { ClubAudiencePicker, parseDivisionInput } from "@/components/ClubAudiencePicker";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { updateClubAudience, updateAttendeeGroup } from "@/lib/facilitator.functions";

import { matchesGroup, materialMatchesGroup, groupLabel, type AttendeeGroup, type GroupFilter } from "@/lib/attendee-groups";

export const Route = createFileRoute("/_authenticated/sessions/$sessionId")({
  validateSearch: (search: Record<string, unknown>) => ({ group: search["group"] === "employees" || search["group"] === "clubs" ? search["group"] : "all" }),
  head: () => ({
    meta: [
      { title: "Workshop Command Center — LBF 360" },
      { name: "description", content: "Manage attendees, push links & files, build forms, and export attendance PDF." },
      { property: "og:title", content: "Workshop Command Center — LBF 360" },
      { property: "og:description", content: "Manage attendees, push links & files, build forms, and export attendance PDF." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: SessionCommandCenter,
});

function SessionCommandCenter() {
  const { sessionId } = Route.useParams();
  const groupFilter = Route.useSearch().group as GroupFilter;
  const navigate = Route.useNavigate();
  const queryClient = useQueryClient();
  const [audienceOpen, setAudienceOpen] = useState(false);
  const [men, setMen] = useState<string | null>(null);
  const [women, setWomen] = useState<string | null>(null);
  const updateAudienceFn = useServerFn(updateClubAudience);
  const updateAudienceMut = useMutation({
    mutationFn: () => updateAudienceFn({ data: { sessionId, menDivisions: parseDivisionInput(men), womenDivisions: parseDivisionInput(women) } }),
    onSuccess: () => { setAudienceOpen(false); queryClient.invalidateQueries({ queryKey: ["session-detail", sessionId] }); queryClient.invalidateQueries({ queryKey: ["facilitator-sessions"] }); toast.success("Club audience updated"); },
    onError: (err) => toast.error(err instanceof Error ? err.message : "Could not update club audience"),
  });

  const detailFn = useServerFn(getSessionDetail);
  const addAttendeesFn = useServerFn(addAttendees);
  const removeAttendeeFn = useServerFn(removeAttendee);
  const updateAttFn = useServerFn(updateAttendance);
  const addLinkFn = useServerFn(addSessionLink);
  const delLinkFn = useServerFn(deleteSessionLink);
  const regFileFn = useServerFn(registerSessionFile);
  const delFileFn = useServerFn(deleteSessionFile);
  const createFormFn = useServerFn(createSessionForm);
  const delFormFn = useServerFn(deleteSessionForm);
  const updateFileDownloadFn = useServerFn(updateSessionFileDownload);
  const terminateSessionFn = useServerFn(terminateSession);
  const terminateAccessFn = useServerFn(terminateAttendeeAccess);
  const reopenFormFn = useServerFn(reopenAttendeeForm);

  const { data, isLoading, error } = useQuery({
    queryKey: ["session-detail", sessionId],
    queryFn: () => detailFn({ data: { sessionId } }),
    refetchInterval: 15_000,
  });

  // Attendee form state
  const [attName, setAttName] = useState("");
  const [attEmail, setAttEmail] = useState("");
  const [attGroup, setAttGroup] = useState<AttendeeGroup | null>(null);
  const groupFn = useServerFn(updateAttendeeGroup);
  const groupMut = useMutation({ mutationFn: (p: { attendeeId: string; attendeeGroup: AttendeeGroup }) => groupFn({ data: { sessionId, ...p } }), onSuccess: () => { invalidate(); queryClient.invalidateQueries({ queryKey: ["facilitator-sessions"] }); }, onError: (err) => toast.error(err instanceof Error ? err.message : "Could not update group") });
  const [bulkText, setBulkText] = useState("");
  const [showBulk, setShowBulk] = useState(false);

  // Link form state
  const [linkTitle, setLinkTitle] = useState("");
  const [linkUrl, setLinkUrl] = useState("");
  const [linkDesc, setLinkDesc] = useState("");
  const [linkTarget, setLinkTarget] = useState<string[] | null>(null);

  // File upload state
  const [fileTitle, setFileTitle] = useState("");
  const [fileType, setFileType] = useState<SharedFileType>("pdf");
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [uploadingFile, setUploadingFile] = useState(false);
  const [fileTarget, setFileTarget] = useState<string[] | null>(null);
  const [fileDownloadable, setFileDownloadable] = useState(true);

  // PDF export state
  const [exportingPdf, setExportingPdf] = useState(false);

  const invalidate = () => queryClient.invalidateQueries({ queryKey: ["session-detail", sessionId] });

  const regFileMut = useMutation({ mutationFn: regFileFn });

  const terminateSessionMut = useMutation({
    mutationFn: () => terminateSessionFn({ data: { sessionId } }),
    onSuccess: () => {
      toast.success("Session completed. Attendee access has ended.");
      invalidate();
      queryClient.invalidateQueries({ queryKey: ["facilitator-sessions"] });
    },
    onError: (err) => toast.error(err instanceof Error ? err.message : "Could not terminate session"),
  });
  const terminateAccessMut = useMutation({
    mutationFn: (attendeeId: string) => terminateAccessFn({ data: { attendeeId, sessionId } }),
    onSuccess: () => { toast.success("Attendee access terminated"); invalidate(); },
    onError: (err) => toast.error(err instanceof Error ? err.message : "Could not terminate attendee access"),
  });

  const addAttMut = useMutation({
    mutationFn: (list: Array<{ fullName: string; email: string }>) =>
      addAttendeesFn({ data: { sessionId, attendees: list, attendeeGroup: attGroup ?? (data?.session.audience_type === "employees" ? "employees" : "clubs") } }),
    onSuccess: () => {
      toast.success("Attendee access granted");
      setAttName("");
      setAttEmail("");
      setBulkText("");
      setShowBulk(false);
      invalidate();
    },
    onError: (err) => toast.error(err instanceof Error ? err.message : "Could not add attendee"),
  });

  const removeAttMut = useMutation({
    mutationFn: (attendeeId: string) => removeAttendeeFn({ data: { attendeeId } }),
    onSuccess: () => {
      toast.success("Attendee removed");
      invalidate();
    },
  });

  const updateAttMut = useMutation({
    mutationFn: (p: { attendeeId: string; status: AttendanceStatus; note?: string }) => updateAttFn({ data: p }),
    onSuccess: () => {
      toast.success("Attendance updated");
      invalidate();
    },
    onError: (err) => toast.error(err instanceof Error ? err.message : "Could not update attendance"),
  });

  const addLinkMut = useMutation({
    mutationFn: () =>
      addLinkFn({
        data: {
          sessionId,
          title: linkTitle.trim(),
          url: linkUrl.trim(),
          description: linkDesc.trim() || undefined,
          recipientIds: linkTarget,
        },
      }),
    onSuccess: () => {
      toast.success(linkTarget === null ? "Link pushed to all attendees" : `Link pushed to ${linkTarget.length} selected attendee(s)`);
      setLinkTitle("");
      setLinkUrl("");
      setLinkDesc("");
      setLinkTarget(null);
      invalidate();
    },
    onError: (err) => toast.error(err instanceof Error ? err.message : "Could not push link"),
  });

  const delLinkMut = useMutation({
    mutationFn: (linkId: string) => delLinkFn({ data: { linkId } }),
    onSuccess: () => {
      toast.success("Link removed");
      invalidate();
    },
  });

  const delFileMut = useMutation({
    mutationFn: (p: { fileId: string; storagePath: string }) => delFileFn({ data: p }),
    onSuccess: () => {
      toast.success("File deleted");
      invalidate();
    },
  });

  const updateFileDownloadMut = useMutation({
    mutationFn: (p: { fileId: string; isDownloadable: boolean }) => updateFileDownloadFn({ data: p }),
    onSuccess: () => { toast.success("File download setting updated"); invalidate(); },
    onError: (err) => toast.error(err instanceof Error ? err.message : "Could not change download setting"),
  });

  const createFormMut = useMutation({
    mutationFn: (p: { title: string; description?: string; questions: FormQuestion[]; recipientIds: string[] | null }) =>
      createFormFn({ data: { sessionId, ...p } }),
    onSuccess: () => {
      toast.success("Form sent to attendees");
      invalidate();
    },
    onError: (err) => toast.error(err instanceof Error ? err.message : "Could not publish form"),
  });

  const delFormMut = useMutation({
    mutationFn: (formId: string) => delFormFn({ data: { formId } }),
    onSuccess: () => {
      toast.success("Form deleted");
      invalidate();
    },
  });

  const reopenFormMut = useMutation({
    mutationFn: (responseId: string) => reopenFormFn({ data: { responseId, sessionId } }),
    onSuccess: () => { toast.success("Form reopened for this attendee"); invalidate(); },
    onError: (err) => toast.error(err instanceof Error ? err.message : "Could not reopen form"),
  });

  function handleAddSingleAttendee(e: React.FormEvent) {
    e.preventDefault();
    if (!attName.trim() || !attEmail.trim()) return;
    addAttMut.mutate([{ fullName: attName.trim(), email: attEmail.trim() }]);
  }

  function handleAddBulkAttendees(e: React.FormEvent) {
    e.preventDefault();
    const lines = bulkText
      .split("\n")
      .map((l) => l.trim())
      .filter(Boolean);
    const parsed: Array<{ fullName: string; email: string }> = [];
    for (const line of lines) {
      const parts = line.split(/[,\t;]+/).map((p) => p.trim());
      if (parts.length >= 2 && parts[1]?.includes("@")) {
        parsed.push({ fullName: parts[0]!, email: parts[1]! });
      } else if (parts.length === 1 && parts[0]?.includes("@")) {
        const email = parts[0]!;
        parsed.push({ fullName: email.split("@")[0] ?? email, email });
      }
    }
    if (parsed.length === 0) {
      toast.error("Enter one attendee per line as: Full Name, email@domain.com");
      return;
    }
    addAttMut.mutate(parsed);
  }

  async function handleUploadFile(e: React.FormEvent) {
    e.preventDefault();
    if (!selectedFile) {
      toast.error("Please choose a file first.");
      return;
    }
    if (fileTarget !== null && !fileTarget.length) {
      toast.error("Select at least one attendee.");
      return;
    }
    const errMsg = validateSharedFile(selectedFile, fileType);
    if (errMsg) {
      toast.error(errMsg);
      return;
    }
    setUploadingFile(true);
    try {
      const { data: authData } = await supabase.auth.getUser();
      const userId = authData.user?.id;
      if (!userId) throw new Error("You must be signed in to upload files.");
      const safeName = selectedFile.name.replace(/[^a-zA-Z0-9._-]/g, "_");
      const storagePath = `${userId}/${sessionId}/shared/${Date.now()}-${safeName}`;
      const { error: upErr } = await supabase.storage
        .from("workshop-files")
        .upload(storagePath, selectedFile, { contentType: selectedFile.type, upsert: false });
      if (upErr) throw upErr;

      await regFileMut.mutateAsync({
        data: {
          sessionId,
          title: fileTitle.trim() || selectedFile.name,
          fileType,
          storagePath,
          fileSizeBytes: selectedFile.size,
          mimeType: selectedFile.type,
          recipientIds: fileTarget,
          isDownloadable: fileDownloadable,
        },
      });
      toast.success("File sent to attendees");
      setFileTitle("");
      setSelectedFile(null);
      setFileTarget(null);
      invalidate();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Upload failed");
    } finally {
      setUploadingFile(false);
    }
  }

  async function handleExportPdf() {
    if (!data) return;
    setExportingPdf(true);
    try {
      const blob = await buildAttendancePdf(
        {
          title: data.session.title,
          audience_type: data.session.audience_type as AudienceType,
          session_date: data.session.session_date,
          location: data.session.location,
          join_code: data.session.join_code,
          men_divisions: data.session.men_divisions,
          women_divisions: data.session.women_divisions,
          group_filter: groupFilter,
        },
        data.attendees.filter((a) => matchesGroup(a, groupFilter)),
      );
      const slug = data.session.title.toLowerCase().replace(/[^a-z0-9]+/g, "-").slice(0, 40);
      await deliverFile(blob, `LBF360-Attendance-${slug}-${data.session.session_date}.pdf`);
      toast.success("Attendance PDF downloaded");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not generate PDF");
    } finally {
      setExportingPdf(false);
    }
  }

  function copyText(text: string, label: string) {
    navigator.clipboard.writeText(text);
    toast.success(`${label} copied`);
  }

  if (isLoading) {
    return (
      <div className="min-h-screen bg-background">
        <BrandHeader />
        <main className="mx-auto max-w-6xl p-4 sm:p-8">
          <div className="h-40 animate-pulse rounded-xl border bg-card" />
        </main>
      </div>
    );
  }

  if (error || !data) {
    return (
      <div className="min-h-screen bg-background">
        <BrandHeader />
        <main className="mx-auto max-w-xl p-6 text-center">
          <p className="text-lg font-semibold text-destructive">Could not load this workshop session.</p>
          <Button asChild className="mt-4" variant="outline">
            <Link to="/workshops">Back to Workshops</Link>
          </Button>
        </main>
      </div>
    );
  }

  const { session, attendees, links, files, forms, responses } = data;
  const visibleAttendees = attendees.filter((a) => matchesGroup(a, groupFilter));
  const visibleLinks = links.filter((m) => materialMatchesGroup(m.recipient_ids, attendees, groupFilter));
  const visibleFiles = files.filter((m) => materialMatchesGroup(m.recipient_ids, attendees, groupFilter));
  const visibleForms = forms.filter((m) => materialMatchesGroup(m.recipient_ids, attendees, groupFilter));
  const visibleResponses = responses.filter((r) => visibleAttendees.some((a) => a.id === r.attendee_id));
  const origin = typeof window !== "undefined" ? window.location.origin : "";
  const sessionJoinUrl = `${origin}/?code=${session.join_code}`;
  const confirmedCount = visibleAttendees.filter((a) => a.presence_confirmed).length;
  const totals = attendanceTotals(visibleAttendees);

  return (
    <div className="min-h-screen bg-background pb-12">
      <BrandHeader />

      <main className="mx-auto max-w-6xl space-y-6 px-4 py-5 sm:py-7">
        <div className="space-y-3">
          <Link
            to="/workshops"
            className="inline-flex items-center gap-1.5 text-sm font-medium text-muted-foreground hover:text-foreground"
          >
            <ArrowLeft className="h-4 w-4" />
            All Workshops
          </Link>

          <div className="grid grid-cols-[minmax(0,1fr)_auto] items-start gap-4 rounded-xl border bg-card p-4 shadow-sm sm:flex sm:items-center sm:justify-between sm:p-5">
            <div className="min-w-0 space-y-1">
              <div className="flex flex-wrap items-center gap-2">
                <Badge variant={session.audience_type === "employees" ? "default" : "secondary"} className="gap-1">
                  {session.audience_type === "employees" ? (
                    <Building2 className="h-3 w-3" />
                  ) : (
                    <Users className="h-3 w-3" />
                  )}
                  {session.audience_type === "employees" ? "Federation Employees" : "Basketball Clubs"}
                </Badge>
                <span className="rounded bg-navy px-2 py-0.5 font-mono text-xs font-bold tracking-widest text-navy-foreground">
                  CODE: {session.join_code}
                </span>
                <span className="text-xs text-muted-foreground">{session.session_date}</span>
                {session.status !== "active" && <Badge variant="outline">Session Complete</Badge>}
              </div>
              <h1 className="truncate font-[family-name:var(--font-display)] text-2xl font-extrabold uppercase tracking-tight text-navy sm:text-3xl">
                {session.title}
              </h1>
              {session.audience_type === "clubs" && <p className="text-sm text-muted-foreground">{clubAudienceLabel(session.men_divisions, session.women_divisions)}</p>}
              <p className="text-xs text-muted-foreground">Employees: {attendees.filter((a) => a.attendee_group === "employees").length} · Club representatives: {attendees.filter((a) => a.attendee_group === "clubs").length}</p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {session.audience_type === "clubs" && <Button size="sm" variant="outline" onClick={() => {
                setMen(session.men_divisions.length ? session.men_divisions.join(", ") : null);
                setWomen(session.women_divisions.length ? session.women_divisions.join(", ") : null);
                setAudienceOpen(true);
              }}>Edit Club Audience</Button>}
              <TerminateAccessButton
                label="Terminate Session"
                title="Terminate this workshop session?"
                description="All attendees will lose access and see the session completion message. Attendance records and responses are kept. This cannot be undone here."
                disabled={session.status !== "active" || terminateSessionMut.isPending}
                onConfirm={() => terminateSessionMut.mutate()}
              />
              <Button size="sm" variant="outline" onClick={() => copyText(sessionJoinUrl, "Session join link")}>
                <Copy className="mr-1.5 h-4 w-4" />
                Copy Join Link
              </Button>
              <Button size="sm" onClick={handleExportPdf} disabled={exportingPdf} className="font-semibold">
                <FileDown className="mr-1.5 h-4 w-4" />
                {exportingPdf ? "Building PDF..." : "Export Attendance PDF"}
              </Button>
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2" aria-label="Workshop group filter">
          {(["all", "employees", "clubs"] as const).map((group) => <Button key={group} size="sm" variant={groupFilter === group ? "default" : "outline"} aria-pressed={groupFilter === group} onClick={() => navigate({ search: { group } })}>{group === "all" ? "All groups" : groupLabel(group)}</Button>)}
          <p className="w-full text-xs text-muted-foreground">Filters attendees, links, files, forms, responses, totals, and the exported PDF. Shared-to-all materials appear in both groups.</p>
        </div>
        <section aria-label="Attendance totals" className="grid grid-cols-3 gap-3">
          {[["Total Attendees", totals.total], ["Present", totals.present], ["Absent", totals.absent]].map(([label, value]) => <Card key={label}><CardContent className="p-3 text-center"><p className="text-2xl font-bold text-navy">{value}</p><p className="text-xs text-muted-foreground">{label}</p></CardContent></Card>)}
          <p className="col-span-3 text-xs text-muted-foreground">Pending: {totals.pending} · Left early: {totals.leftEarly} · Check-ins confirmed: {totals.confirmed}</p>
        </section>
        <Dialog open={audienceOpen} onOpenChange={setAudienceOpen}>
          <DialogContent className="max-h-[90dvh] overflow-y-auto sm:max-w-md">
            <DialogHeader><DialogTitle>Edit Club Audience</DialogTitle><DialogDescription>Select one or both genders and specify their divisions.</DialogDescription></DialogHeader>
            <form className="space-y-4" onSubmit={(e) => { e.preventDefault(); updateAudienceMut.mutate(); }}>
              <ClubAudiencePicker men={men} women={women} onMenChange={setMen} onWomenChange={setWomen} />
              <Button type="submit" disabled={updateAudienceMut.isPending}>Save Club Audience</Button>
            </form>
          </DialogContent>
        </Dialog>
        <Tabs defaultValue="attendees" className="space-y-4">
          <TabsList className="grid w-full grid-cols-4 sm:w-auto sm:inline-flex">
            <TabsTrigger value="attendees" className="gap-1.5">
              <Users className="h-4 w-4" />
              <span className="hidden sm:inline">Attendees</span> ({visibleAttendees.length})
            </TabsTrigger>
            <TabsTrigger value="links" className="gap-1.5">
              <Link2 className="h-4 w-4" />
              <span className="hidden sm:inline">Links</span> ({visibleLinks.length})
            </TabsTrigger>
            <TabsTrigger value="files" className="gap-1.5">
              <FileUp className="h-4 w-4" />
              <span className="hidden sm:inline">Files</span> ({visibleFiles.length})
            </TabsTrigger>
            <TabsTrigger value="forms" className="gap-1.5">
              <ClipboardList className="h-4 w-4" />
              <span className="hidden sm:inline">Forms</span> ({visibleForms.length})
            </TabsTrigger>
          </TabsList>

          {/* ATTENDEES TAB */}
          <TabsContent value="attendees" className="space-y-4">
            <Card>
              <CardHeader className="pb-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <CardTitle className="text-base">Grant Attendee Access</CardTitle>
                    <CardDescription>
                      Add names and emails — attendees sign in immediately using their email only (no password).
                    </CardDescription>
                  </div>
                  <Button type="button" size="sm" variant="ghost" onClick={() => setShowBulk(!showBulk)}>
                    {showBulk ? "Single Entry" : "Bulk Paste List"}
                  </Button>
                </div>
              </CardHeader>
              <CardContent>
                <div className="mb-3 space-y-1"><Label htmlFor="new-attendee-group">Attendee group (single or bulk entries)</Label><select id="new-attendee-group" className="w-full rounded-md border bg-background p-2 text-sm" value={attGroup ?? (session.audience_type === "employees" ? "employees" : "clubs")} onChange={(e) => setAttGroup(e.target.value as AttendeeGroup)}><option value="employees">Employees</option><option value="clubs">Club representatives</option></select></div>
                {showBulk ? (
                  <form onSubmit={handleAddBulkAttendees} className="space-y-3">
                    <textarea
                      rows={4}
                      className="w-full rounded-md border bg-background px-3 py-2 text-sm"
                      placeholder={"Rami Haddad, rami@club.lb\nMaya Khoury, maya@lbf.org.lb"}
                      value={bulkText}
                      onChange={(e) => setBulkText(e.target.value)}
                    />
                    <Button type="submit" size="sm" disabled={addAttMut.isPending}>
                      <UserPlus className="mr-1.5 h-4 w-4" />
                      Add All Attendees
                    </Button>
                  </form>
                ) : (
                  <form onSubmit={handleAddSingleAttendee} className="grid gap-3 sm:grid-cols-[1fr_1fr_auto]">
                    <Input
                      placeholder="Full Name"
                      required
                      value={attName}
                      onChange={(e) => setAttName(e.target.value)}
                    />
                    <Input
                      type="email"
                      placeholder="attendee@email.com"
                      required
                      value={attEmail}
                      onChange={(e) => setAttEmail(e.target.value)}
                    />
                    <Button type="submit" disabled={addAttMut.isPending} className="font-semibold">
                      <UserPlus className="mr-1.5 h-4 w-4" />
                      Grant Access
                    </Button>
                  </form>
                )}
              </CardContent>
            </Card>

            <Card>
              <CardHeader className="pb-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <CardTitle className="text-base">
                      Attendance Roster ({confirmedCount}/{visibleAttendees.length} confirmed in-app)
                    </CardTitle>
                    <CardDescription>
                      Adjust anyone who left early or did not attend before exporting the PDF report.
                    </CardDescription>
                  </div>
                </div>
              </CardHeader>
              <CardContent>
                {visibleAttendees.length === 0 ? (
                  <p className="py-6 text-center text-sm text-muted-foreground">
                    No attendees added yet. Add their name and email above to grant instant access.
                  </p>
                ) : (
                  <div className="divide-y">
                    {visibleAttendees.map((a) => {
                      const magicUrl = `${origin}/attend?token=${a.access_token}`;
                      return (
                        <div
                          key={a.id}
                          className="flex flex-col gap-3 py-3.5 sm:flex-row sm:items-center sm:justify-between"
                        >
                          <div className="min-w-0 space-y-0.5">
                            <div className="flex items-center gap-2">
                              <p className="truncate font-semibold text-foreground">{a.full_name}</p>
                              {a.presence_confirmed ? (
                                <span className="inline-flex items-center gap-1 rounded-full bg-success/15 px-2 py-0.5 text-xs font-semibold text-success">
                                  <CheckCircle2 className="h-3 w-3" />
                                  Confirmed
                                </span>
                              ) : (
                                <span className="inline-flex items-center gap-1 rounded-full bg-muted px-2 py-0.5 text-xs text-muted-foreground">
                                  <Clock className="h-3 w-3" />
                                  Not yet
                                </span>
                              )}
                            </div>
                            <p className="truncate text-xs text-muted-foreground">{a.email}</p>
                            <select aria-label={`Group for ${a.full_name}`} className="rounded-md border bg-background p-1 text-xs" value={a.attendee_group} disabled={groupMut.isPending} onChange={(e) => groupMut.mutate({ attendeeId: a.id, attendeeGroup: e.target.value as AttendeeGroup })}><option value="employees">Employees</option><option value="clubs">Club representatives</option></select>
                            {a.access_revoked && <Badge variant="destructive">Access Terminated</Badge>}
                          </div>

                          <div className="flex flex-wrap items-center gap-2">
                            <Select
                              value={a.attendance_status}
                              onValueChange={(v) =>
                                updateAttMut.mutate({
                                  attendeeId: a.id,
                                  status: v as AttendanceStatus,
                                  ...(a.attendance_note ? { note: a.attendance_note } : {}),
                                })
                              }
                            >
                              <SelectTrigger className="h-8 w-36 text-xs">
                                <SelectValue />
                              </SelectTrigger>
                              <SelectContent>
                                <SelectItem value="pending">Pending</SelectItem>
                                <SelectItem value="present">Present</SelectItem>
                                <SelectItem value="left_early">Left Early</SelectItem>
                                <SelectItem value="absent">Did Not Attend</SelectItem>
                              </SelectContent>
                            </Select>

                            <Input
                              className="h-8 w-36 text-xs"
                              placeholder="Note (optional)"
                              defaultValue={a.attendance_note ?? ""}
                              onBlur={(e) => {
                                const val = e.target.value.trim();
                                if (val !== (a.attendance_note ?? "")) {
                                  updateAttMut.mutate({
                                    attendeeId: a.id,
                                    status: a.attendance_status as AttendanceStatus,
                                    note: val,
                                  });
                                }
                              }}
                            />

                            <Button
                              size="sm"
                              variant="outline"
                              className="h-8 text-xs"
                              disabled={a.access_revoked || session.status !== "active"}
                              onClick={() => copyText(magicUrl, `Direct access link for ${a.full_name}`)}
                            >
                              <Copy className="mr-1 h-3.5 w-3.5" />
                              Pass Link
                            </Button>

                            <TerminateAccessButton
                              label="Terminate Access"
                              title={`Terminate access for ${a.full_name}?`}
                              description="This attendee will lose workshop access. Their attendance records and submitted responses are kept. This cannot be undone here."
                              disabled={a.access_revoked || session.status !== "active" || terminateAccessMut.isPending}
                              onConfirm={() => terminateAccessMut.mutate(a.id)}
                            />

                            <Button
                              size="icon"
                              variant="ghost"
                              className="h-8 w-8 text-muted-foreground hover:text-destructive"
                              onClick={() => removeAttMut.mutate(a.id)}
                              aria-label="Remove attendee"
                            >
                              <Trash2 className="h-4 w-4" />
                            </Button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </CardContent>
            </Card>
          </TabsContent>

          {/* LINKS TAB */}
          <TabsContent value="links" className="space-y-4">
            <Card>
              <CardHeader className="pb-3">
                <CardTitle className="text-base">Push a Link to Attendees</CardTitle>
                <CardDescription>
                  Send a link to everyone, one attendee, or several selected attendees.
                </CardDescription>
              </CardHeader>
              <CardContent>
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    addLinkMut.mutate();
                  }}
                  className="grid gap-3 sm:grid-cols-2"
                >
                  <div className="space-y-1 sm:col-span-2">
                    <RecipientPicker attendees={attendees} value={linkTarget} onChange={setLinkTarget} />
                  </div>
                  <Input
                    placeholder="Link title (e.g. LBF 360 Sandbox Portal)"
                    required
                    value={linkTitle}
                    onChange={(e) => setLinkTitle(e.target.value)}
                  />
                  <Input
                    type="url"
                    placeholder="https://..."
                    required
                    value={linkUrl}
                    onChange={(e) => setLinkUrl(e.target.value)}
                  />
                  <Input
                    className="sm:col-span-2"
                    placeholder="Short instruction (optional)"
                    value={linkDesc}
                    onChange={(e) => setLinkDesc(e.target.value)}
                  />
                  <div className="sm:col-span-2">
                    <Button type="submit" size="sm" disabled={addLinkMut.isPending || (linkTarget !== null && !linkTarget.length)} className="font-semibold">
                      <Link2 className="mr-1.5 h-4 w-4" />
                      {linkTarget === null ? "Push to All Attendees" : `Push to Selected Attendees (${linkTarget.length})`}
                    </Button>
                  </div>
                </form>
              </CardContent>
            </Card>

            <div className="grid gap-3 sm:grid-cols-2">
              {visibleLinks.map((l) => {
                const recipient = l.recipient_ids;
                return (
                <Card key={l.id}>
                  <CardContent className="flex items-start justify-between gap-3 p-4">
                    <div className="min-w-0 space-y-1">
                      <Badge variant={recipient ? "secondary" : "outline"} className="text-[11px]">
                        {recipientLabel(recipient, attendees)}
                      </Badge>
                      <a
                        href={l.url}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-1.5 font-semibold text-primary hover:underline"
                      >
                        <span className="truncate">{l.title}</span>
                        <ExternalLink className="h-3.5 w-3.5 shrink-0" />
                      </a>
                      {l.description && <p className="text-xs text-muted-foreground">{l.description}</p>}
                      <p className="truncate text-xs text-muted-foreground">{l.url}</p>
                    </div>
                    <Button
                      size="icon"
                      variant="ghost"
                      className="shrink-0 text-muted-foreground hover:text-destructive"
                      onClick={() => delLinkMut.mutate(l.id)}
                    >
                      <Trash2 className="h-4 w-4" />
                    </Button>
                  </CardContent>
                </Card>
                );
              })}
            </div>
          </TabsContent>

          {/* FILES TAB */}
          <TabsContent value="files" className="space-y-4">
            <Card>
              <CardHeader className="pb-3">
                <CardTitle className="text-base">Send File Directly to Attendees</CardTitle>
                <CardDescription>PDFs up to 15 MB, videos up to 10 MB, and photos up to 10 MB.</CardDescription>
              </CardHeader>
              <CardContent>
                <form onSubmit={handleUploadFile} className="grid gap-3 sm:grid-cols-3">
                  <div className="sm:col-span-3">
                    <RecipientPicker attendees={attendees} value={fileTarget} onChange={setFileTarget} />
                  </div>
                  <label className="flex items-center gap-2 text-sm sm:col-span-3">
                    <input type="checkbox" checked={fileDownloadable} onChange={(e) => setFileDownloadable(e.target.checked)} />
                    Allow attendees to download this file
                  </label>
                  <p className="text-xs text-muted-foreground sm:col-span-3">View-only hides the download button. It cannot prevent saving viewed content or screen captures.</p>
                  <div className="space-y-1">
                    <Label className="text-xs">File Type</Label>
                    <Select
                      value={fileType}
                      onValueChange={(v) => {
                        setFileType(v as SharedFileType);
                        setSelectedFile(null);
                      }}
                    >
                      <SelectTrigger>
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="pdf">PDF (max 15 MB)</SelectItem>
                        <SelectItem value="video">Video (max 10 MB)</SelectItem>
                        <SelectItem value="photo">Photo (max 10 MB)</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                  <div className="space-y-1">
                    <Label className="text-xs">Display Title</Label>
                    <Input
                      placeholder="e.g. LBF 360 Quick Guide"
                      value={fileTitle}
                      onChange={(e) => setFileTitle(e.target.value)}
                    />
                  </div>
                  <div className="space-y-1">
                    <Label className="text-xs">Choose File</Label>
                    <Input
                      type="file"
                      accept={
                        fileType === "pdf"
                          ? "application/pdf"
                          : fileType === "video"
                            ? "video/*"
                            : "image/*"
                      }
                      onChange={(e) => setSelectedFile(e.target.files?.[0] ?? null)}
                    />
                  </div>
                  <div className="sm:col-span-3">
                    <Button type="submit" size="sm" disabled={uploadingFile || !selectedFile || (fileTarget !== null && !fileTarget.length)} className="font-semibold">
                      <FileUp className="mr-1.5 h-4 w-4" />
                      {uploadingFile ? "Uploading..." : "Send File to Attendees"}
                    </Button>
                  </div>
                </form>
              </CardContent>
            </Card>

            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {visibleFiles.map((f) => (
                <Card key={f.id}>
                  <CardContent className="flex items-center justify-between gap-3 p-4">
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
                        <p className="truncate font-semibold text-sm text-foreground">{f.title}</p>
                        <p className="break-words text-xs text-muted-foreground">{recipientLabel(f.recipient_ids, attendees)}</p>
                        <label className="mt-1 flex items-center gap-2 text-xs">
                          <input type="checkbox" aria-label={`Allow download of ${f.title}`} checked={f.is_downloadable} disabled={updateFileDownloadMut.isPending} onChange={(e) => updateFileDownloadMut.mutate({ fileId: f.id, isDownloadable: e.target.checked })} />
                          {f.is_downloadable ? "Downloads allowed" : "View-only"}
                        </label>
                        <p className="text-xs text-muted-foreground">
                          {f.file_type.toUpperCase()} • {formatFileSize(f.file_size_bytes)}
                        </p>
                      </div>
                    </div>
                    <div className="flex shrink-0 items-center gap-1">
                      {f.signedUrl && (
                        <Button asChild size="icon" variant="ghost">
                          <a href={f.signedUrl} target="_blank" rel="noreferrer" aria-label="Open file">
                            <ExternalLink className="h-4 w-4" />
                          </a>
                        </Button>
                      )}
                      <Button
                        size="icon"
                        variant="ghost"
                        className="text-muted-foreground hover:text-destructive"
                        onClick={() => delFileMut.mutate({ fileId: f.id, storagePath: f.storage_path })}
                      >
                        <Trash2 className="h-4 w-4" />
                      </Button>
                    </div>
                  </CardContent>
                </Card>
              ))}
            </div>
          </TabsContent>

          {/* FORMS TAB */}
          <TabsContent value="forms" className="space-y-4">
            <div className="flex items-center justify-between">
              <p className="text-sm text-muted-foreground">
                Build forms and collect structured answers &amp; file uploads from attendees.
              </p>
              <FormBuilderDialog attendees={attendees} onCreate={(p) => createFormMut.mutate(p)} isPending={createFormMut.isPending} />
            </div>

            {visibleForms.length === 0 ? (
              <Card className="border-dashed py-10 text-center">
                <CardContent className="text-sm text-muted-foreground">
                  No forms created yet. Click &ldquo;Build &amp; Send Form&rdquo; to push a form to attendees.
                </CardContent>
              </Card>
            ) : (
              <div className="space-y-4">
                {visibleForms.map((form) => {
                  const formResponses = visibleResponses.filter((r) => r.form_id === form.id);
                  return (
                    <Card key={form.id}>
                      <CardHeader className="pb-3">
                        <div className="flex items-start justify-between gap-3">
                          <div>
                            <CardTitle className="text-base text-navy">{form.title}</CardTitle>
                            <p className="break-words text-xs text-muted-foreground">{recipientLabel(form.recipient_ids, attendees)}</p>
                            <CardDescription>
                              {form.description ? `${form.description} • ` : ""}
                              {form.questions.length} question(s) • {formResponses.length} response(s)
                            </CardDescription>
                          </div>
                          <Button
                            size="icon"
                            variant="ghost"
                            className="text-muted-foreground hover:text-destructive"
                            onClick={() => delFormMut.mutate(form.id)}
                          >
                            <Trash2 className="h-4 w-4" />
                          </Button>
                        </div>
                      </CardHeader>
                      <CardContent>
                        {formResponses.length === 0 ? (
                          <p className="text-xs text-muted-foreground">Waiting for attendee responses...</p>
                        ) : (
                          <div className="space-y-3">
                            {formResponses.map((r) => {
                              const att = attendees.find((a) => a.id === r.attendee_id);
                              return (
                                <div key={r.id} className="rounded-lg border bg-muted/30 p-3 text-sm">
                                  <p className="font-semibold text-navy">
                                    {att ? `${att.full_name} (${att.email})` : "Attendee"}
                                  </p>
                                  <dl className="mt-2 space-y-1.5 text-xs">
                                    {form.questions.map((q) => {
                                      const val = (r.answers as Record<string, unknown>)[q.id];
                                      let display: React.ReactNode = "—";
                                      if (Array.isArray(val)) display = val.join(", ");
                                      else if (typeof val === "boolean") display = val ? "Yes" : "No";
                                      else if (val && typeof val === "object" && "fileName" in val) {
                                        const up = val as FormUploadAnswer;
                                        display = up.signedUrl ? (
                                          <a
                                            href={up.signedUrl}
                                            target="_blank"
                                            rel="noreferrer"
                                            className="inline-flex items-center gap-1 font-medium text-primary hover:underline"
                                          >
                                            {up.fileName}
                                            <ExternalLink className="h-3 w-3" />
                                          </a>
                                        ) : (
                                          up.fileName
                                        );
                                      } else if (val !== null && val !== undefined && val !== "") {
                                        display = String(val);
                                      }
                                      return (
                                        <div key={q.id} className="flex flex-wrap gap-x-2">
                                          <dt className="font-medium text-muted-foreground">{q.label}:</dt>
                                          <dd className="text-foreground">{display}</dd>
                                        </div>
                                      );
                                    })}
                                  </dl>
                                  <div className="mt-3 flex flex-wrap items-center gap-2">
                                    <Badge variant="secondary">{r.reopened_at ? "Reopened for editing" : "Submitted"}</Badge>
                                    {!r.reopened_at && (
                                      <Button size="sm" variant="outline"
                                        aria-label={`Reopen ${form.title} for ${att?.full_name ?? "attendee"}`}
                                        disabled={reopenFormMut.isPending || session.status !== "active" || !att || att.access_revoked}
                                        onClick={() => reopenFormMut.mutate(r.id)}>
                                        Reopen Form
                                      </Button>
                                    )}
                                  </div>
                                </div>
                              );
                            })}
                          </div>
                        )}
                      </CardContent>
                    </Card>
                  );
                })}
              </div>
            )}
          </TabsContent>
        </Tabs>
      </main>
    </div>
  );
}