
-- Tighten INSERT policy
DROP POLICY IF EXISTS "Qualquer um envia foto crianca perdida" ON storage.objects;

CREATE POLICY "Envio restrito de foto crianca perdida"
ON storage.objects
FOR INSERT
TO anon, authenticated
WITH CHECK (
  bucket_id = 'crianca-perdida-fotos'
  AND name ~ '^[0-9]+-[a-z0-9]+\.(jpg|jpeg|png|webp)$'
  AND lower(coalesce(metadata->>'mimetype','')) IN ('image/jpeg','image/jpg','image/png','image/webp')
  AND coalesce((metadata->>'size')::bigint, 0) <= 5242880
);

-- Allow admins/supers to update and delete
CREATE POLICY "Admins atualizam foto crianca perdida"
ON storage.objects
FOR UPDATE
TO authenticated
USING (bucket_id = 'crianca-perdida-fotos' AND public.is_admin_like(auth.uid()))
WITH CHECK (bucket_id = 'crianca-perdida-fotos' AND public.is_admin_like(auth.uid()));

CREATE POLICY "Admins removem foto crianca perdida"
ON storage.objects
FOR DELETE
TO authenticated
USING (bucket_id = 'crianca-perdida-fotos' AND public.is_admin_like(auth.uid()));
