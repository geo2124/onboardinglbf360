ALTER TABLE public.session_attendees ADD COLUMN attendee_group text NOT NULL DEFAULT 'clubs';
UPDATE public.session_attendees a SET attendee_group = 'employees' FROM public.workshop_sessions s WHERE a.session_id = s.id AND s.audience_type = 'employees';
ALTER TABLE public.session_attendees ADD CONSTRAINT attendee_group_valid CHECK (attendee_group IN ('employees','clubs'));
CREATE INDEX session_attendees_group_idx ON public.session_attendees(session_id, attendee_group);