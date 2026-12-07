import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useQuery } from "@tanstack/react-query";
import { useState, useEffect } from "react";
import { ArrowRight, Mail, KeyRound, Smartphone, CheckCircle2, Users, Building2 } from "lucide-react";
import { toast } from "sonner";
import { BrandHeader } from "@/components/BrandHeader";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { attendeeSignInByEmail, getSessionAccessByCode } from "@/lib/attendee.functions";
import { SESSION_COMPLETE_MESSAGE } from "@/lib/workshop-access";
import lbfLogo from "@/assets/lbf360-transparent.png.asset.json";
import vescioLight from "@/assets/vescio-light.png.asset.json";

const ATTENDEE_TOKEN_KEY = "lbf360_attendee_token";

export const Route = createFileRoute("/")({
  validateSearch: (search: Record<string, unknown>): { code?: string; email?: string } => ({
    ...(typeof search["code"] === "string" ? { code: search["code"] } : {}),
    ...(typeof search["email"] === "string" ? { email: search["email"] } : {}),
  }),
  head: () => ({
    meta: [
      { title: "LBF 360 Workshops — Attendee Check-In & Onboarding" },
      {
        name: "description",
        content: "Passwordless workshop check-in for Lebanese Basketball Federation LBF 360 onboarding by Vescio Sports.",
      },
      { property: "og:title", content: "LBF 360 Workshops — Attendee Check-In" },
      {
        property: "og:description",
        content: "Enter your email to join your live LBF 360 training workshop, confirm attendance, access files, and submit forms.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: HomePage,
});

function HomePage() {
  const search = Route.useSearch();
  const navigate = useNavigate();
  const signInFn = useServerFn(attendeeSignInByEmail);
  const sessionAccessFn = useServerFn(getSessionAccessByCode);
  const { data: sessionAccess, isLoading: checkingSession } = useQuery({
    queryKey: ["session-access", search.code],
    queryFn: () => sessionAccessFn({ data: { code: search.code ?? "" } }),
    enabled: Boolean(search.code),
    refetchInterval: (query) => query.state.data?.completed ? false : 3_000,
  });

  const [email, setEmail] = useState(search.email ?? "");
  const [joinCode, setJoinCode] = useState(search.code ?? "");
  const [loading, setLoading] = useState(false);
  const [savedToken, setSavedToken] = useState<string | null>(null);
  const [choices, setChoices] = useState<
    Array<{ token: string; sessionTitle: string; audienceType: string; sessionDate: string; joinCode: string }>
  >([]);

  useEffect(() => {
    const existing = localStorage.getItem(ATTENDEE_TOKEN_KEY);
    if (existing) setSavedToken(existing);
  }, []);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!email.trim()) {
      toast.error("Please enter your email address.");
      return;
    }
    setLoading(true);
    setChoices([]);
    try {
      const res = await signInFn({
        data: { email: email.trim(), joinCode: joinCode.trim() || undefined },
      });
      if (res.mode === "single") {
        localStorage.setItem(ATTENDEE_TOKEN_KEY, res.token);
        toast.success("Workshop pass verified!");
        navigate({ to: "/attend", search: { token: res.token } });
      } else {
        setChoices(res.options);
      }
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not find your workshop pass.");
    } finally {
      setLoading(false);
    }
  }

  function openSession(token: string) {
    localStorage.setItem(ATTENDEE_TOKEN_KEY, token);
    navigate({ to: "/attend", search: { token } });
  }

  if (search.code && checkingSession) {
    return <main className="flex min-h-screen items-center justify-center bg-background p-6"><p>Checking workshop access...</p></main>;
  }
  if (sessionAccess?.completed) {
    return <main className="flex min-h-screen items-center justify-center bg-background p-6"><p className="max-w-md text-center text-lg font-medium text-navy">{SESSION_COMPLETE_MESSAGE}</p></main>;
  }

  return (
    <div className="flex min-h-screen flex-col bg-background">
      <BrandHeader attendeePortal />

      <main className="mx-auto flex w-full max-w-5xl flex-1 flex-col justify-center px-4 py-8 sm:py-12">
        <div className="grid items-center gap-8 lg:grid-cols-[1.1fr_1fr]">
          <div className="space-y-5">
            <div className="inline-flex items-center gap-2 rounded-full border bg-card px-3 py-1 text-xs font-semibold uppercase tracking-wider text-vescio">
              <span className="h-2 w-2 rounded-full bg-primary" />
              LBF 360 Onboarding &amp; Training
            </div>

            <h1 className="font-[family-name:var(--font-display)] text-4xl font-extrabold uppercase leading-[1.02] tracking-tight text-navy sm:text-6xl">
              Lebanese Basketball <span className="text-primary">Workshop Hub</span>
            </h1>

            <p className="max-w-lg text-base text-muted-foreground sm:text-lg">
              Instant, password-free access for federation employees and basketball clubs. Confirm your attendance, open
              training files, and complete live forms right from your phone.
            </p>

            <div className="flex flex-wrap items-center gap-4 pt-2">
              <img src={lbfLogo.url} alt="LBF 360 Logo" className="h-16 w-auto max-w-full object-contain sm:h-10" />
              <span className="h-6 w-px bg-border" />
              <img src={vescioLight.url} alt="Vescio Sports Logo" className="h-9 w-auto object-contain" />
            </div>
          </div>

          <Card className="border-2 shadow-lg">
            <CardHeader className="space-y-1 pb-4">
              <CardTitle className="text-xl font-bold text-navy">Attendee Quick Sign-In</CardTitle>
              <CardDescription>No password needed — enter the email registered by your facilitator.</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              {savedToken && (
                <div className="flex items-center justify-between gap-3 rounded-lg border border-success/30 bg-success/10 p-3">
                  <div className="flex min-w-0 items-center gap-2 text-sm font-medium text-foreground">
                    <CheckCircle2 className="h-4 w-4 shrink-0 text-success" />
                    <span className="truncate">Active workshop pass saved</span>
                  </div>
                  <Button size="sm" onClick={() => openSession(savedToken)}>
                    Re-open
                  </Button>
                </div>
              )}

              <form onSubmit={handleSubmit} className="space-y-4">
                <div className="space-y-1.5">
                  <Label htmlFor="attendee-email">Your Email Address</Label>
                  <div className="relative">
                    <Mail className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                    <Input
                      id="attendee-email"
                      type="email"
                      required
                      autoComplete="email"
                      placeholder="name@club.lb"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      className="h-11 pl-9 text-base"
                    />
                  </div>
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="session-code">
                    Session Code <span className="text-xs font-normal text-muted-foreground">(optional)</span>
                  </Label>
                  <div className="relative">
                    <KeyRound className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                    <Input
                      id="session-code"
                      type="text"
                      placeholder="e.g. LBF482"
                      value={joinCode}
                      onChange={(e) => setJoinCode(e.target.value.toUpperCase())}
                      className="h-11 pl-9 font-mono uppercase tracking-widest"
                      maxLength={10}
                    />
                  </div>
                </div>

                <Button type="submit" className="h-11 w-full text-base font-semibold" disabled={loading}>
                  {loading ? "Checking Workshop Pass..." : "Enter Workshop"}
                  <ArrowRight className="ml-2 h-4 w-4" />
                </Button>
              </form>

              {choices.length > 0 && (
                <div className="space-y-2 border-t pt-3">
                  <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                    Select your workshop session
                  </p>
                  {choices.map((c) => (
                    <button
                      key={c.token}
                      type="button"
                      onClick={() => openSession(c.token)}
                      className="flex w-full items-center justify-between gap-3 rounded-lg border bg-background p-3 text-left transition-colors hover:border-primary hover:bg-accent/40"
                    >
                      <div className="min-w-0">
                        <p className="truncate font-semibold text-foreground">{c.sessionTitle}</p>
                        <p className="flex items-center gap-2 text-xs text-muted-foreground">
                          {c.audienceType === "employees" ? (
                            <Building2 className="h-3.5 w-3.5" />
                          ) : (
                            <Users className="h-3.5 w-3.5" />
                          )}
                          <span>{c.audienceType === "employees" ? "Employees" : "Clubs"}</span>
                          <span>•</span>
                          <span>{c.sessionDate}</span>
                        </p>
                      </div>
                      <ArrowRight className="h-4 w-4 shrink-0 text-primary" />
                    </button>
                  ))}
                </div>
              )}

              <div className="flex items-center gap-2 rounded-lg bg-muted/60 px-3 py-2 text-xs text-muted-foreground">
                <Smartphone className="h-4 w-4 shrink-0 text-vescio" />
                <span>Tip: Tap Share → Add to Home Screen on your phone to open LBF 360 like a native app.</span>
              </div>
            </CardContent>
          </Card>
        </div>
      </main>
    </div>
  );
}
