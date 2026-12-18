
-- Read (anyone) — served via signed URLs only, but PUBLIC keeps things simple.
CREATE POLICY "configuracoes_publicas_read"
ON storage.objects FOR SELECT
USING (bucket_id = 'configuracoes-publicas');

-- Admin/super can insert/update/delete
CREATE POLICY "configuracoes_publicas_admin_write"
ON storage.objects FOR INSERT TO authenticated
WITH CHECK (
  bucket_id = 'configuracoes-publicas'
  AND (public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'super'))
);

CREATE POLICY "configuracoes_publicas_admin_update"
ON storage.objects FOR UPDATE TO authenticated
USING (
  bucket_id = 'configuracoes-publicas'
  AND (public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'super'))
)
WITH CHECK (
  bucket_id = 'configuracoes-publicas'
  AND (public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'super'))
);

CREATE POLICY "configuracoes_publicas_admin_delete"
ON storage.objects FOR DELETE TO authenticated
USING (
  bucket_id = 'configuracoes-publicas'
  AND (public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'super'))
);
