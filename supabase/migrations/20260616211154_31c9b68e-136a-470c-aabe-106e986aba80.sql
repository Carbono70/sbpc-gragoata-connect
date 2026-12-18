
-- Restrict push_subscriptions_publicas reads to admins only (access via SECURITY DEFINER RPCs otherwise)
CREATE POLICY "push_pub_select_admins"
ON public.push_subscriptions_publicas
FOR SELECT TO authenticated
USING (public.is_admin_like(auth.uid()));

-- Tighten solicitacoes SELECT to staff (users with a row in user_roles), mirroring UPDATE
DROP POLICY IF EXISTS "Equipe autenticada pode ler solicitações" ON public.solicitacoes;
CREATE POLICY "Equipe com função pode ler solicitações"
ON public.solicitacoes
FOR SELECT TO authenticated
USING (EXISTS (SELECT 1 FROM public.user_roles WHERE user_roles.user_id = auth.uid()));

-- Allow admins/central staff to delete broadcasts
CREATE POLICY "broadcasts_delete_staff"
ON public.broadcasts
FOR DELETE TO authenticated
USING (public.is_admin_like(auth.uid()) OR public.is_central_staff(auth.uid()));
