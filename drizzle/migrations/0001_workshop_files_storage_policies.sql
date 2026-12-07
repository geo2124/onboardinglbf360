CREATE POLICY "Authenticated users can upload workshop files"
  ON storage.objects FOR INSERT TO authenticated
  WITH CHECK (bucket_id = 'workshop-files');

CREATE POLICY "Authenticated users can view workshop files"
  ON storage.objects FOR SELECT TO authenticated
  USING (bucket_id = 'workshop-files');

CREATE POLICY "Authenticated users can delete workshop files"
  ON storage.objects FOR DELETE TO authenticated
  USING (bucket_id = 'workshop-files');
