ALTER TABLE public.session_links
  ADD COLUMN IF NOT EXISTS attendee_id UUID REFERENCES public.session_attendees(id) ON DELETE CASCADE;

CREATE INDEX IF NOT EXISTS idx_session_links_session_attendee
  ON public.session_links (session_id, attendee_id);