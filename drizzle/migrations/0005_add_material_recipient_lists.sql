ALTER TABLE public.session_links ADD COLUMN recipient_ids uuid[];
UPDATE public.session_links SET recipient_ids = ARRAY[attendee_id] WHERE attendee_id IS NOT NULL;
COMMENT ON COLUMN public.session_links.attendee_id IS 'DEPRECATED: replaced by recipient_ids for multi-attendee targeting';
ALTER TABLE public.session_files ADD COLUMN recipient_ids uuid[];
ALTER TABLE public.session_forms ADD COLUMN recipient_ids uuid[];
ALTER TABLE public.session_links ADD CONSTRAINT session_links_recipients_nonempty CHECK (recipient_ids IS NULL OR cardinality(recipient_ids) > 0);
ALTER TABLE public.session_files ADD CONSTRAINT session_files_recipients_nonempty CHECK (recipient_ids IS NULL OR cardinality(recipient_ids) > 0);
ALTER TABLE public.session_forms ADD CONSTRAINT session_forms_recipients_nonempty CHECK (recipient_ids IS NULL OR cardinality(recipient_ids) > 0);