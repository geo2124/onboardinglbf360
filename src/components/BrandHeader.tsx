import { Link, useNavigate } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { LogOut, LayoutDashboard, ShieldCheck } from "lucide-react";
import { Button } from "@/components/ui/button";
import { supabase } from "@/integrations/supabase/client";
import lbfLogo from "@/assets/lbf360-transparent.png.asset.json";
import vescioLight from "@/assets/vescio-light.png.asset.json";

export function BrandHeader({ compact = false, attendeePortal = false }: { compact?: boolean; attendeePortal?: boolean }) {
  const navigate = useNavigate();
  const queryClient = useQueryClient();

  const { data: user } = useQuery({
    queryKey: ["auth-user"],
    queryFn: async () => {
      const { data } = await supabase.auth.getUser();
      return data.user;
    },
    staleTime: 30_000,
  });

  async function handleSignOut() {
    await queryClient.cancelQueries();
    queryClient.clear();
    await supabase.auth.signOut();
    navigate({ to: "/auth", replace: true });
  }

  return (
    <header className="sticky top-0 z-30 border-b bg-card/95 backdrop-blur supports-[backdrop-filter]:bg-card/85">
      <div className="mx-auto grid max-w-6xl grid-cols-[minmax(0,1fr)_auto] items-center gap-3 px-4 py-2.5 sm:flex sm:justify-between">
        <Link to="/" className="flex min-w-0 items-center gap-3">
          <img src={lbfLogo.url} alt="LBF 360" className={`${attendeePortal ? "h-16" : "h-8"} w-auto shrink-0 object-contain sm:h-9`} />
          {!compact && (
            <>
              <span className="hidden h-5 w-px bg-border sm:inline-block" />
              <img
                src={vescioLight.url}
                alt="Vescio Sports"
                className="hidden h-7 w-auto shrink-0 object-contain sm:inline-block"
              />
            </>
          )}
        </Link>

        <div className="flex shrink-0 items-center gap-2">
          {user ? (
            <>
              <Button asChild size="sm" variant="secondary">
                <Link to="/workshops">
                  <LayoutDashboard className="mr-1.5 h-4 w-4" />
                  <span className="hidden sm:inline">My Workshops</span>
                  <span className="sm:hidden">Host</span>
                </Link>
              </Button>
              <Button size="sm" variant="ghost" onClick={handleSignOut} aria-label="Sign out">
                <LogOut className="h-4 w-4" />
              </Button>
            </>
          ) : (
            <Button asChild size="sm" variant="outline">
              <Link to="/auth">
                <ShieldCheck className="mr-1.5 h-4 w-4 text-primary" />
                Facilitator Login
              </Link>
            </Button>
          )}
        </div>
      </div>
    </header>
  );
}