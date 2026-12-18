DROP POLICY IF EXISTS "Qualquer um envia foto crianca perdida" ON storage.objects;
CREATE POLICY "Qualquer um envia foto crianca perdida"
ON storage.objects
FOR INSERT
TO anon, authenticated
WITH CHECK (bucket_id = 'crianca-perdida-fotos');

DROP POLICY IF EXISTS "Equipe le foto crianca perdida" ON storage.objects;
CREATE POLICY "Equipe le foto crianca perdida"
ON storage.objects
FOR SELECT
TO authenticated
USING (bucket_id = 'crianca-perdida-fotos');