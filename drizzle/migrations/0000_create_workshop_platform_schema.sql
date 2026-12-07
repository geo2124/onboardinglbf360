-- 1. Workshop Sessions
CREATE TABLE public.workshop_sessions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  facilitator_id uuid NOT NULL,
  title text NOT NULL,
  audience_type text NOT NULL CHECK (audience_type IN ('employees', 'clubs')),
  session_date date NOT NULL DEFAULT CURRENT_DATE,
  location text,
  join_code text NOT NULL UNIQUE,
  status text NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'completed', 'archived')),
  created_at timestamptz NOT NULL DEFAULT now()
);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.workshop_sessions TO authenticated;
GRANT ALL ON public.workshop_sessions TO service_role;
ALTER TABLE public.workshop_sessions ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Facilitators manage own sessions"
  ON public.workshop_sessions FOR ALL TO authenticated
  USING (auth.uid() = facilitator_id)
  WITH CHECK (auth.uid() = facilitator_id);

-- 2. Session Attendees
CREATE TABLE public.session_attendees (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  session_id uuid NOT NULL REFERENCES public.workshop_sessions(id) ON DELETE CASCADE,
  full_name text NOT NULL,
  email text NOT NULL,
  access_token text NOT NULL UNIQUE,
  presence_confirmed boolean NOT NULL DEFAULT false,
  presence_confirmed_at timestamptz,
  attendance_status text NOT NULL DEFAULT 'pending' CHECK (attendance_status IN ('pending', 'present', 'left_early', 'absent')),
  attendance_note text,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (session_id, email)
);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.session_attendees TO authenticated;
GRANT ALL ON public.session_attendees TO service_role;
ALTER TABLE public.session_attendees ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Facilitators manage attendees of own sessions"
  ON public.session_attendees FOR ALL TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.workshop_sessions s
      WHERE s.id = session_id AND s.facilitator_id = auth.uid()
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.workshop_sessions s
      WHERE s.id = session_id AND s.facilitator_id = auth.uid()
    )
  );

-- 3. Pushed Links
CREATE TABLE public.session_links (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  session_id uuid NOT NULL REFERENCES public.workshop_sessions(id) ON DELETE CASCADE,
  title text NOT NULL,
  url text NOT NULL,
  description text,
  created_at timestamptz NOT NULL DEFAULT now()
);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.session_links TO authenticated;
GRANT ALL ON public.session_links TO service_role;
ALTER TABLE public.session_links ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Facilitators manage links of own sessions"
  ON public.session_links FOR ALL TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.workshop_sessions s
      WHERE s.id = session_id AND s.facilitator_id = auth.uid()
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.workshop_sessions s
      WHERE s.id = session_id AND s.facilitator_id = auth.uid()
    )
  );

-- 4. Direct Files
CREATE TABLE public.session_files (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  session_id uuid NOT NULL REFERENCES public.workshop_sessions(id) ON DELETE CASCADE,
  title text NOT NULL,
  file_type text NOT NULL CHECK (file_type IN ('pdf', 'video', 'photo')),
  storage_path text NOT NULL,
  public_url text NOT NULL,
  file_size_bytes bigint NOT NULL,
  mime_type text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.session_files TO authenticated;
GRANT ALL ON public.session_files TO service_role;
ALTER TABLE public.session_files ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Facilitators manage files of own sessions"
  ON public.session_files FOR ALL TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.workshop_sessions s
      WHERE s.id = session_id AND s.facilitator_id = auth.uid()
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.workshop_sessions s
      WHERE s.id = session_id AND s.facilitator_id = auth.uid()
    )
  );

-- 5. Custom Forms
CREATE TABLE public.session_forms (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  session_id uuid NOT NULL REFERENCES public.workshop_sessions(id) ON DELETE CASCADE,
  title text NOT NULL,
  description text,
  questions jsonb NOT NULL DEFAULT '[]'::jsonb,
  is_published boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now()
);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.session_forms TO authenticated;
GRANT ALL ON public.session_forms TO service_role;
ALTER TABLE public.session_forms ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Facilitators manage forms of own sessions"
  ON public.session_forms FOR ALL TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.workshop_sessions s
      WHERE s.id = session_id AND s.facilitator_id = auth.uid()
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.workshop_sessions s
      WHERE s.id = session_id AND s.facilitator_id = auth.uid()
    )
  );

-- 6. Form Responses
CREATE TABLE public.form_responses (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  form_id uuid NOT NULL REFERENCES public.session_forms(id) ON DELETE CASCADE,
  session_id uuid NOT NULL REFERENCES public.workshop_sessions(id) ON DELETE CASCADE,
  attendee_id uuid NOT NULL REFERENCES public.session_attendees(id) ON DELETE CASCADE,
  answers jsonb NOT NULL DEFAULT '{}'::jsonb,
  submitted_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (form_id, attendee_id)
);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.form_responses TO authenticated;
GRANT ALL ON public.form_responses TO service_role;
ALTER TABLE public.form_responses ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Facilitators view responses of own sessions"
  ON public.form_responses FOR SELECT TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.workshop_sessions s
      WHERE s.id = session_id AND s.facilitator_id = auth.uid()
    )
  );
