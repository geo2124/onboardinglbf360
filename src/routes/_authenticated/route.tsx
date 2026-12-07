import { createFileRoute, Outlet, redirect, useNavigate } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { ShieldAlert, LogOut } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { getFacilitatorAccess } from "@/lib/facilitator.functions";
import { BrandHeader } from "@/components/BrandHeader";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";

export const Route = createFileRoute("/_authenticated")({
  ssr: false,
  beforeLoad: async () => {
    const { data } = await supabase.auth.getUser();
    if (!data.user) {
      throw redirect({ to: "/auth" });
    }
  },
  component: AuthenticatedFacilitatorLayout,
});

function AuthenticatedFacilitatorLayout() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const accessFn = useServerFn(getFacilitatorAccess);

  const { data: access, isLoading } = useQuery({
    queryKey: ["facilitator-access"],
    queryFn: () => accessFn(),
    staleTime: 30_000,
  });

  async function handleSignOut() {
    await queryClient.cancelQueries();
    queryClient.clear();
    await supabase.auth.signOut();
    navigate({ to: "/auth", replace: true });
  }

  if (isLoading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-background p-6">
        <p className="text-sm text-muted-foreground">Verifying facilitator access...</p>
      </div>
    );
  }

  if (!access?.allowed) {
    return (
      <div className="flex min-h-screen flex-col bg-background">
        <BrandHeader compact />
        <main className="mx-auto flex w-full max-w-md flex-1 flex-col justify-center px-4 py-10">
          <Card className="border-2 text-center shadow-md">
            <CardHeader className="space-y-2">
              <div className="mx-auto grid h-12 w-12 place-items-center rounded-full bg-destructive/10 text-destructive">
                <ShieldAlert className="h-6 w-6" />
              </div>
              <CardTitle className="text-xl text-navy">Facilitator Access Restricted</CardTitle>
              <CardDescription>
                <strong>{access?.email || "This account"}</strong> is not authorized for facilitator access. Ask the
                super admin to add your email.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-2">
              <Button onClick={handleSignOut} variant="outline" className="w-full">
                <LogOut className="mr-1.5 h-4 w-4" />
                Sign Out &amp; Try Another Account
              </Button>
            </CardContent>
          </Card>
        </main>
      </div>
    );
  }

  return <Outlet />;
}