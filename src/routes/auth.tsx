import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useState, useEffect } from "react";
import { toast } from "sonner";
import { LovableMark } from "@lovable.dev/cloud-auth-js/react";
import { supabase } from "@/integrations/supabase/client";
import { lovable } from "@/integrations/lovable/index";
import { BrandHeader } from "@/components/BrandHeader";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import vescioLight from "@/assets/vescio-light.png.asset.json";

export const Route = createFileRoute("/auth")({
  head: () => ({
    meta: [
      { title: "Facilitator Login — LBF 360 Workshops" },
      { name: "description", content: "Sign in to manage LBF 360 onboarding workshops by Vescio Sports." },
      { property: "og:title", content: "Facilitator Login — LBF 360 Workshops" },
      { property: "og:description", content: "Sign in to manage LBF 360 onboarding workshops by Vescio Sports." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: AuthPage,
});

function AuthPage() {
  const navigate = useNavigate();
  const [mode, setMode] = useState<"signin" | "signup">("signin");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [checkEmail, setCheckEmail] = useState(false);

  useEffect(() => {
    supabase.auth.getUser().then(({ data }) => {
      if (data.user) navigate({ to: "/workshops", replace: true });
    });
  }, [navigate]);

  async function handleEmailAuth(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    try {
      if (mode === "signin") {
        const { error } = await supabase.auth.signInWithPassword({ email: email.trim(), password });
        if (error) throw error;
        toast.success("Signed in as facilitator");
        navigate({ to: "/workshops", replace: true });
      } else {
        const { data, error } = await supabase.auth.signUp({
          email: email.trim(),
          password,
          options: { emailRedirectTo: `${window.location.origin}/workshops` },
        });
        if (error) throw error;
        if (data.session) {
          navigate({ to: "/workshops", replace: true });
        } else {
          setCheckEmail(true);
        }
      }
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Authentication failed");
    } finally {
      setLoading(false);
    }
  }

  async function handleOAuth(provider: "google" | "lovable") {
    const res = await lovable.auth.signInWithOAuth(provider, {
      redirect_uri: window.location.origin,
    });
    if (res.error) {
      toast.error(res.error.message || "Sign-in failed");
      return;
    }
    if (!res.redirected) {
      navigate({ to: "/workshops", replace: true });
    }
  }

  return (
    <div className="flex min-h-screen flex-col bg-background">
      <BrandHeader compact />
      <main className="mx-auto flex w-full max-w-md flex-1 flex-col justify-center px-4 py-10">
        <Card className="border-2 shadow-md">
          <CardHeader className="space-y-2 text-center">
            <div className="flex justify-center">
              <img src={vescioLight.url} alt="Vescio Sports" className="h-9 w-auto object-contain" />
            </div>
            <CardTitle className="text-2xl font-bold text-navy">
              {mode === "signin" ? "Facilitator Sign In" : "Create Facilitator Account"}
            </CardTitle>
            <CardDescription>Manage LBF 360 workshops, attendees, files, forms, and attendance reports.</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            {checkEmail ? (
              <div className="rounded-lg border border-success/30 bg-success/10 p-4 text-center text-sm">
                <p className="font-semibold text-foreground">Check your email to confirm your account</p>
                <p className="mt-1 text-muted-foreground">
                  We sent a confirmation link to <strong>{email}</strong>. Click it to activate your facilitator access.
                </p>
              </div>
            ) : (
              <>
                <div className="grid gap-2">
                  <Button
                    type="button"
                    variant="outline"
                    className="h-11 w-full bg-white text-[#1F1F1F] border-[#747775] hover:bg-neutral-50"
                    onClick={() => handleOAuth("google")}
                  >
                    <svg aria-hidden="true" className="mr-2.5 h-[18px] w-[18px]" viewBox="0 0 24 24">
                      <path fill="#4285F4" d="M23.49 12.27c0-.79-.07-1.54-.19-2.27H12v4.51h6.47c-.29 1.48-1.14 2.73-2.4 3.58v3h3.86c2.26-2.09 3.56-5.17 3.56-8.82z" />
                      <path fill="#34A853" d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.86-3c-1.08.72-2.45 1.16-4.07 1.16-3.13 0-5.78-2.11-6.73-4.96H1.29v3.09C3.26 21.3 7.31 24 12 24z" />
                      <path fill="#FBBC05" d="M5.27 14.29c-.25-.72-.38-1.49-.38-2.29s.14-1.57.38-2.29V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.98-3.09z" />
                      <path fill="#EA4335" d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.98 3.09c.95-2.85 3.6-4.96 6.73-4.96z" />
                    </svg>
                    Continue with Google
                  </Button>
                  <Button type="button" variant="outline" className="h-11 w-full" onClick={() => handleOAuth("lovable")}>
                    <LovableMark className="mr-2.5 h-[18px] w-[18px]" />
                    Continue with Lovable
                  </Button>
                </div>

                <div className="relative flex items-center py-1">
                  <div className="flex-1 border-t" />
                  <span className="px-3 text-xs uppercase text-muted-foreground">or email</span>
                  <div className="flex-1 border-t" />
                </div>

                <form onSubmit={handleEmailAuth} className="space-y-3">
                  <div className="space-y-1.5">
                    <Label htmlFor="fac-email">Email</Label>
                    <Input
                      id="fac-email"
                      type="email"
                      required
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="facilitator@vesciosports.com"
                      className="h-11"
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="fac-password">Password</Label>
                    <Input
                      id="fac-password"
                      type="password"
                      required
                      minLength={6}
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="••••••••"
                      className="h-11"
                    />
                  </div>
                  <Button type="submit" className="h-11 w-full font-semibold" disabled={loading}>
                    {loading ? "Please wait..." : mode === "signin" ? "Sign In" : "Create Account"}
                  </Button>
                </form>

                <p className="text-center text-sm text-muted-foreground">
                  {mode === "signin" ? "New facilitator?" : "Already have an account?"}{" "}
                  <button
                    type="button"
                    onClick={() => setMode(mode === "signin" ? "signup" : "signin")}
                    className="font-semibold text-primary hover:underline"
                  >
                    {mode === "signin" ? "Create account" : "Sign in"}
                  </button>
                </p>
              </>
            )}
          </CardContent>
        </Card>
      </main>
    </div>
  );
}