
DROP POLICY IF EXISTS "Envio restrito de foto crianca perdida" ON storage.objects;

CREATE POLICY "Envio de foto crianca perdida vinculado a solicitacao"
  ON storage.objects FOR INSERT TO anon, authenticated
  WITH CHECK (
    bucket_id = 'crianca-perdida-fotos'
    AND name ~ '^SBPC-[0-9]+/foto\.(jpg|jpeg|png|webp)$'
    AND (metadata->>'mimetype') IN ('image/jpeg','image/jpg','image/png','image/webp')
    AND COALESCE((metadata->>'size')::bigint, 0) <= 5242880
    AND EXISTS (
      SELECT 1 FROM public.solicitacoes s
      WHERE s.protocolo = split_part(objects.name, '/', 1)
        AND s.tipo = 'crianca_perdida'
        AND s.criada_em > now() - interval '15 minutes'
    )
  );
