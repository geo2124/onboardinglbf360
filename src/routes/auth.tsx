import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useState, useEffect } from "react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { lovable } from "@/integrations/lovable/index";
import { BrandHeader } from "@/components/BrandHeader";
import { Button } from "@/components/ui/button";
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
  const [loadingProvider, setLoadingProvider] = useState<"google" | "microsoft" | null>(null);

  useEffect(() => {
    supabase.auth.getUser().then(({ data }) => {
      if (data.user) navigate({ to: "/workshops", replace: true });
    });
  }, [navigate]);

  async function handleOAuth(provider: "google" | "microsoft") {
    setLoadingProvider(provider);
    try {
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
    } finally {
      setLoadingProvider(null);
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
            <CardTitle className="text-2xl font-bold text-navy">Facilitator Sign In</CardTitle>
            <CardDescription>
              Passwordless sign-in for authorized Vescio Sports &amp; LBF 360 facilitators.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid gap-3">
              <Button
                type="button"
                variant="outline"
                disabled={loadingProvider !== null}
                className="h-12 w-full border-[#747775] bg-white text-[#1F1F1F] hover:bg-neutral-50"
                onClick={() => handleOAuth("google")}
              >
                <svg aria-hidden="true" className="mr-2.5 h-[18px] w-[18px]" viewBox="0 0 24 24">
                  <path fill="#4285F4" d="M23.49 12.27c0-.79-.07-1.54-.19-2.27H12v4.51h6.47c-.29 1.48-1.14 2.73-2.4 3.58v3h3.86c2.26-2.09 3.56-5.17 3.56-8.82z" />
                  <path fill="#34A853" d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.86-3c-1.08.72-2.45 1.16-4.07 1.16-3.13 0-5.78-2.11-6.73-4.96H1.29v3.09C3.26 21.3 7.31 24 12 24z" />
                  <path fill="#FBBC05" d="M5.27 14.29c-.25-.72-.38-1.49-.38-2.29s.14-1.57.38-2.29V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.98-3.09z" />
                  <path fill="#EA4335" d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.98 3.09c.95-2.85 3.6-4.96 6.73-4.96z" />
                </svg>
                {loadingProvider === "google" ? "Connecting..." : "Continue with Google"}
              </Button>

              <Button
                type="button"
                variant="outline"
                disabled={loadingProvider !== null}
                className="h-12 w-full border-[#747775] bg-white text-[#1F1F1F] hover:bg-neutral-50"
                onClick={() => handleOAuth("microsoft")}
              >
                <svg aria-hidden="true" className="mr-2.5 h-[18px] w-[18px]" viewBox="0 0 21 21">
                  <rect x="1" y="1" width="9" height="9" fill="#F25022" />
                  <rect x="11" y="1" width="9" height="9" fill="#7FBA00" />
                  <rect x="1" y="11" width="9" height="9" fill="#00A4EF" />
                  <rect x="11" y="11" width="9" height="9" fill="#FFB900" />
                </svg>
                {loadingProvider === "microsoft" ? "Connecting..." : "Continue with Hotmail (Microsoft)"}
              </Button>
            </div>

            <p className="rounded-lg bg-muted/60 px-3 py-2 text-center text-xs text-muted-foreground">
              Access is restricted to approved facilitator emails. Contact the super administrator to request access.
            </p>
          </CardContent>
        </Card>
      </main>
    </div>
  );
}