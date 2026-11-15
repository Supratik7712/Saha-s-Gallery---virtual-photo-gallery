DROP POLICY IF EXISTS "Anyone can log a visit" ON public.gallery_visits;
REVOKE INSERT ON public.gallery_visits FROM anon, authenticated;
GRANT ALL ON public.gallery_visits TO service_role;
DROP POLICY IF EXISTS "Public can view gallery files" ON storage.objects;
CREATE POLICY "Admins can view gallery files" ON storage.objects FOR SELECT TO authenticated
USING (bucket_id = 'gallery' AND app_private.has_role(auth.uid(), 'admin'));