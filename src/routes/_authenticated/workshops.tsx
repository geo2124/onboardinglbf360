import { createFileRoute, Link } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { Plus, Users, Building2, Calendar, MapPin, ArrowRight, Trash2, CheckCircle2, ShieldCheck, UserPlus } from "lucide-react";
import { toast } from "sonner";
import { BrandHeader } from "@/components/BrandHeader";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import {
  listSessions,
  createSession,
  deleteSession,
  getFacilitatorAccess,
  listFacilitators,
  addFacilitatorEmail,
  removeFacilitatorEmail,
} from "@/lib/facilitator.functions";
import type { AudienceType } from "@/lib/workshop-types";
import { ClubAudiencePicker, parseDivisionInput } from "@/components/ClubAudiencePicker";
import { clubAudienceLabel } from "@/lib/session-audience";

export const Route = createFileRoute("/_authenticated/workshops")({
  head: () => ({
    meta: [
      { title: "My Workshops — LBF 360 Facilitator" },
      { name: "description", content: "Create and run LBF 360 onboarding workshops for employees and clubs." },
      { property: "og:title", content: "My Workshops — LBF 360 Facilitator" },
      { property: "og:description", content: "Create and run LBF 360 onboarding workshops for employees and clubs." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: WorkshopsDashboard,
});

function WorkshopsDashboard() {
  const queryClient = useQueryClient();
  const listFn = useServerFn(listSessions);
  const createFn = useServerFn(createSession);
  const deleteFn = useServerFn(deleteSession);
  const accessFn = useServerFn(getFacilitatorAccess);
  const listFacFn = useServerFn(listFacilitators);
  const addFacFn = useServerFn(addFacilitatorEmail);
  const removeFacFn = useServerFn(removeFacilitatorEmail);

  const [open, setOpen] = useState(false);
  const [facOpen, setFacOpen] = useState(false);
  const [newFacEmail, setNewFacEmail] = useState("");
  const [title, setTitle] = useState("");
  const [audienceType, setAudienceType] = useState<AudienceType>("clubs");
  const [sessionDate, setSessionDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [location, setLocation] = useState("");
  const [men, setMen] = useState<string | null>(null);
  const [women, setWomen] = useState<string | null>(null);

  const { data: access } = useQuery({
    queryKey: ["facilitator-access"],
    queryFn: () => accessFn(),
    staleTime: 30_000,
  });

  const { data: facilitators = [] } = useQuery({
    queryKey: ["facilitator-allowlist"],
    queryFn: () => listFacFn(),
    enabled: Boolean(access?.isSuperAdmin),
  });

  const addFacMut = useMutation({
    mutationFn: () => addFacFn({ data: { email: newFacEmail.trim() } }),
    onSuccess: () => {
      toast.success("Facilitator email added");
      setNewFacEmail("");
      queryClient.invalidateQueries({ queryKey: ["facilitator-allowlist"] });
    },
    onError: (err) => toast.error(err instanceof Error ? err.message : "Could not add facilitator"),
  });

  const removeFacMut = useMutation({
    mutationFn: (id: string) => removeFacFn({ data: { id } }),
    onSuccess: () => {
      toast.success("Facilitator removed");
      queryClient.invalidateQueries({ queryKey: ["facilitator-allowlist"] });
    },
    onError: (err) => toast.error(err instanceof Error ? err.message : "Could not remove facilitator"),
  });

  const { data: sessions = [], isLoading } = useQuery({
    queryKey: ["facilitator-sessions"],
    queryFn: () => listFn(),
  });

  const createMut = useMutation({
    mutationFn: () =>
      createFn({
        data: {
          title: title.trim(),
          audienceType,
          menDivisions: parseDivisionInput(men),
          womenDivisions: parseDivisionInput(women),
          sessionDate,
          location: location.trim() || undefined,
        },
      }),
    onSuccess: () => {
      toast.success("Workshop session created");
      setTitle("");
      setLocation("");
      setMen(null);
      setWomen(null);
      setOpen(false);
      queryClient.invalidateQueries({ queryKey: ["facilitator-sessions"] });
    },
    onError: (err) => toast.error(err instanceof Error ? err.message : "Could not create session"),
  });

  const deleteMut = useMutation({
    mutationFn: (sessionId: string) => deleteFn({ data: { sessionId } }),
    onSuccess: () => {
      toast.success("Session deleted");
      queryClient.invalidateQueries({ queryKey: ["facilitator-sessions"] });
    },
    onError: (err) => toast.error(err instanceof Error ? err.message : "Could not delete session"),
  });

  function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    if (!title.trim()) {
      toast.error("Please enter a workshop title.");
      return;
    }
    createMut.mutate();
  }

  return (
    <div className="min-h-screen bg-background">
      <BrandHeader />

      <main className="mx-auto max-w-6xl space-y-6 px-4 py-6 sm:py-8">
        <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-4 sm:flex sm:justify-between">
          <div className="min-w-0">
            <h1 className="truncate font-[family-name:var(--font-display)] text-3xl font-extrabold uppercase tracking-tight text-navy sm:text-4xl">
              Workshop Sessions
            </h1>
            <p className="text-sm text-muted-foreground">
              Create sessions for federation employees or clubs, push live content, and export attendance.
            </p>
          </div>

          <div className="flex shrink-0 items-center gap-2">
            {access?.isSuperAdmin && (
              <Dialog open={facOpen} onOpenChange={setFacOpen}>
                <DialogTrigger asChild>
                  <Button variant="outline" className="shrink-0 font-semibold">
                    <ShieldCheck className="mr-1.5 h-4 w-4 text-primary" />
                    <span className="hidden sm:inline">Facilitators</span>
                  </Button>
                </DialogTrigger>
                <DialogContent className="sm:max-w-md">
                  <DialogHeader>
                    <DialogTitle>Manage Facilitator Access</DialogTitle>
                    <DialogDescription>
                      Add emails to grant passwordless facilitator access via Google or Hotmail (Microsoft).
                    </DialogDescription>
                  </DialogHeader>
                  <form
                    onSubmit={(e) => {
                      e.preventDefault();
                      if (newFacEmail.trim()) addFacMut.mutate();
                    }}
                    className="flex gap-2"
                  >
                    <Input
                      type="email"
                      required
                      placeholder="facilitator@example.com"
                      value={newFacEmail}
                      onChange={(e) => setNewFacEmail(e.target.value)}
                    />
                    <Button type="submit" disabled={addFacMut.isPending} className="shrink-0">
                      <UserPlus className="mr-1.5 h-4 w-4" />
                      Add
                    </Button>
                  </form>
                  <div className="max-h-60 divide-y overflow-y-auto rounded-lg border">
                    {facilitators.map((f) => (
                      <div key={f.id} className="flex items-center justify-between gap-2 px-3 py-2.5 text-sm">
                        <div className="min-w-0">
                          <p className="truncate font-medium text-foreground">{f.email}</p>
                          {f.is_super_admin && (
                            <span className="text-xs font-semibold text-primary">Super Admin</span>
                          )}
                        </div>
                        {!f.is_super_admin && (
                          <Button
                            size="icon"
                            variant="ghost"
                            className="h-8 w-8 text-muted-foreground hover:text-destructive"
                            onClick={() => removeFacMut.mutate(f.id)}
                            aria-label="Remove facilitator"
                          >
                            <Trash2 className="h-4 w-4" />
                          </Button>
                        )}
                      </div>
                    ))}
                  </div>
                </DialogContent>
              </Dialog>
            )}

            <Dialog open={open} onOpenChange={setOpen}>
            <DialogTrigger asChild>
              <Button className="shrink-0 font-semibold">
                <Plus className="mr-1.5 h-4 w-4" />
                New Session
              </Button>
            </DialogTrigger>
            <DialogContent className="max-h-[90dvh] overflow-y-auto sm:max-w-md">
              <DialogHeader>
                <DialogTitle>Create Workshop Session</DialogTitle>
                <DialogDescription>Choose the target group and details for this LBF 360 training session.</DialogDescription>
              </DialogHeader>
              <form onSubmit={handleCreate} className="space-y-4">
                <div className="space-y-1.5">
                  <Label htmlFor="ws-title">Session Title</Label>
                  <Input
                    id="ws-title"
                    required
                    placeholder="e.g. LBF 360 Club Managers Onboarding"
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                  />
                </div>

                <div className="space-y-1.5">
                  <Label>Target Group</Label>
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => setAudienceType("employees")}
                      className={`flex items-center justify-center gap-2 rounded-lg border-2 p-3 text-sm font-semibold transition-colors ${
                        audienceType === "employees"
                          ? "border-primary bg-primary/10 text-primary"
                          : "border-border bg-card text-muted-foreground hover:border-foreground/30"
                      }`}
                    >
                      <Building2 className="h-4 w-4" />
                      Employees
                    </button>
                    <button
                      type="button"
                      onClick={() => setAudienceType("clubs")}
                      className={`flex items-center justify-center gap-2 rounded-lg border-2 p-3 text-sm font-semibold transition-colors ${
                        audienceType === "clubs"
                          ? "border-vescio bg-vescio/10 text-vescio"
                          : "border-border bg-card text-muted-foreground hover:border-foreground/30"
                      }`}
                    >
                      <Users className="h-4 w-4" />
                      Clubs
                    </button>
                  </div>
                </div>

                {audienceType === "clubs" && <ClubAudiencePicker men={men} women={women} onMenChange={setMen} onWomenChange={setWomen} />}
                <div className="grid grid-cols-2 gap-3">
                  <div className="space-y-1.5">
                    <Label htmlFor="ws-date">Date</Label>
                    <Input
                      id="ws-date"
                      type="date"
                      required
                      value={sessionDate}
                      onChange={(e) => setSessionDate(e.target.value)}
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="ws-loc">Location (optional)</Label>
                    <Input
                      id="ws-loc"
                      placeholder="Beirut HQ / Online"
                      value={location}
                      onChange={(e) => setLocation(e.target.value)}
                    />
                  </div>
                </div>

                <Button type="submit" className="w-full font-semibold" disabled={createMut.isPending}>
                  {createMut.isPending ? "Creating..." : "Create Workshop Session"}
                </Button>
              </form>
            </DialogContent>
          </Dialog>
          </div>
        </div>

        {isLoading ? (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {[1, 2, 3].map((n) => (
              <div key={n} className="h-44 animate-pulse rounded-xl border bg-card" />
            ))}
          </div>
        ) : sessions.length === 0 ? (
          <Card className="border-dashed py-12 text-center">
            <CardContent className="space-y-3">
              <p className="text-lg font-semibold text-navy">No workshop sessions yet</p>
              <p className="mx-auto max-w-md text-sm text-muted-foreground">
                Create your first LBF 360 onboarding session, add attendee emails, and start pushing links, files, and
                live forms.
              </p>
              <Button onClick={() => setOpen(true)}>
                <Plus className="mr-1.5 h-4 w-4" />
                Create First Session
              </Button>
            </CardContent>
          </Card>
        ) : (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {sessions.map((s) => (
              <Card key={s.id} className="flex flex-col justify-between transition-shadow hover:shadow-md">
                <CardHeader className="space-y-2 pb-3">
                  <div className="flex items-center justify-between gap-2">
                    <Badge variant={s.audience_type === "employees" ? "default" : "secondary"} className="gap-1">
                      {s.audience_type === "employees" ? (
                        <Building2 className="h-3 w-3" />
                      ) : (
                        <Users className="h-3 w-3" />
                      )}
                      {s.audience_type === "employees" ? "Employees" : "Clubs"}
                    </Badge>
                    <span className="rounded bg-muted px-2 py-0.5 font-mono text-xs font-bold tracking-wider text-navy">
                      {s.join_code}
                    </span>
                  </div>
                  <CardTitle className="line-clamp-2 text-lg text-navy">{s.title}</CardTitle>
                  <p className="text-xs text-muted-foreground">{s.employeeCount > 0 && s.clubCount > 0 ? "Hybrid · " : ""}{s.employeeCount} Employees · {s.clubCount} Club representatives</p>
                  {s.audience_type === "clubs" && <p className="text-xs text-muted-foreground">{clubAudienceLabel(s.men_divisions, s.women_divisions)}</p>}
                  <CardDescription className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs">
                    <span className="inline-flex items-center gap-1">
                      <Calendar className="h-3.5 w-3.5" />
                      {s.session_date}
                    </span>
                    {s.location && (
                      <span className="inline-flex items-center gap-1">
                        <MapPin className="h-3.5 w-3.5" />
                        {s.location}
                      </span>
                    )}
                  </CardDescription>
                </CardHeader>
                <CardContent className="space-y-4">
                  <div className="grid grid-cols-3 gap-2 text-center text-xs">
                    {[["Attendees", s.counts.total], ["Present", s.counts.present], ["Absent", s.counts.absent]].map(([label, value]) => <div key={label} className="rounded-lg border p-2"><strong className="block text-lg text-navy">{value}</strong>{label}</div>)}
                  </div>
                  <p className="text-xs text-muted-foreground">Pending: {s.counts.pending} · Left early: {s.counts.leftEarly}</p>
                  <div className="flex items-center justify-between rounded-lg bg-muted/60 px-3 py-2 text-xs">
                    <span className="text-muted-foreground">
                      <strong className="text-foreground">{s.counts.total}</strong> invited
                    </span>
                    <span className="inline-flex items-center gap-1 font-medium text-success">
                      <CheckCircle2 className="h-3.5 w-3.5" />
                      {s.counts.confirmed} confirmed
                    </span>
                  </div>
                  <div className="flex items-center gap-2">
                    <Button asChild className="flex-1 font-semibold" size="sm">
                      <Link to="/sessions/$sessionId" params={{ sessionId: s.id }} search={{ group: "all" }}>
                        Open Command Center
                        <ArrowRight className="ml-1.5 h-4 w-4" />
                      </Link>
                    </Button>
                    <Button
                      size="sm"
                      variant="ghost"
                      className="text-muted-foreground hover:text-destructive"
                      onClick={() => {
                        if (window.confirm(`Delete "${s.title}" and all its data?`)) {
                          deleteMut.mutate(s.id);
                        }
                      }}
                      aria-label="Delete session"
                    >
                      <Trash2 className="h-4 w-4" />
                    </Button>
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        )}
      </main>
    </div>
  );
}