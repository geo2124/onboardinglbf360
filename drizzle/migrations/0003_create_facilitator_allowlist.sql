CREATE TABLE public.facilitator_allowlist (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  email text NOT NULL UNIQUE,
  is_super_admin boolean NOT NULL DEFAULT false,
  added_by text,
  created_at timestamptz NOT NULL DEFAULT now()
);

INSERT INTO public.facilitator_allowlist (email, is_super_admin, added_by)
VALUES ('geogo3@gmail.com', true, 'system')
ON CONFLICT (email) DO UPDATE SET is_super_admin = true;

GRANT SELECT, INSERT, DELETE ON public.facilitator_allowlist TO authenticated;
GRANT ALL ON public.facilitator_allowlist TO service_role;
ALTER TABLE public.facilitator_allowlist ENABLE ROW LEVEL SECURITY;

CREATE OR REPLACE FUNCTION public.is_allowed_facilitator()
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.facilitator_allowlist
    WHERE lower(email) = lower(coalesce(auth.jwt() ->> 'email', ''))
  )
$$;

CREATE OR REPLACE FUNCTION public.is_super_admin()
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.facilitator_allowlist
    WHERE lower(email) = lower(coalesce(auth.jwt() ->> 'email', ''))
      AND is_super_admin = true
  )
$$;

REVOKE EXECUTE ON FUNCTION public.is_allowed_facilitator() FROM public, anon;
GRANT EXECUTE ON FUNCTION public.is_allowed_facilitator() TO authenticated, service_role;
REVOKE EXECUTE ON FUNCTION public.is_super_admin() FROM public, anon;
GRANT EXECUTE ON FUNCTION public.is_super_admin() TO authenticated, service_role;

CREATE POLICY "Super admin or self can view facilitator allowlist"
  ON public.facilitator_allowlist FOR SELECT TO authenticated
  USING (
    public.is_super_admin()
    OR lower(email) = lower(coalesce(auth.jwt() ->> 'email', ''))
  );

CREATE POLICY "Super admin can add facilitators"
  ON public.facilitator_allowlist FOR INSERT TO authenticated
  WITH CHECK (public.is_super_admin() AND is_super_admin = false);

CREATE POLICY "Super admin can remove non-super-admin facilitators"
  ON public.facilitator_allowlist FOR DELETE TO authenticated
  USING (public.is_super_admin() AND is_super_admin = false);

DROP POLICY IF EXISTS "Facilitators manage own sessions" ON public.workshop_sessions;
CREATE POLICY "Facilitators manage own sessions"
  ON public.workshop_sessions FOR ALL TO authenticated
  USING (auth.uid() = facilitator_id AND public.is_allowed_facilitator())
  WITH CHECK (auth.uid() = facilitator_id AND public.is_allowed_facilitator());
