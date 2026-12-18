
CREATE OR REPLACE FUNCTION public.is_central_staff(_user_id uuid)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT EXISTS (SELECT 1 FROM public.user_roles WHERE user_id = _user_id
    AND role IN ('super','admin','coordenador_central','operador_central','coordenador'))
$$;

CREATE OR REPLACE FUNCTION public.is_atendente(_user_id uuid)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT EXISTS (SELECT 1 FROM public.user_roles WHERE user_id = _user_id
    AND role IN ('monitor_acessibilidade','motorista','equipe_medica','monitor'))
$$;

CREATE TABLE public.equipes (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  nome text NOT NULL,
  tipo text NOT NULL CHECK (tipo IN ('acessibilidade','saude')),
  coordenador_user_id uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  criada_em timestamptz NOT NULL DEFAULT now(),
  atualizada_em timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.equipes TO authenticated;
GRANT ALL ON public.equipes TO service_role;
ALTER TABLE public.equipes ENABLE ROW LEVEL SECURITY;
CREATE POLICY "equipes_select" ON public.equipes FOR SELECT TO authenticated
USING (public.is_central_staff(auth.uid()) OR public.is_atendente(auth.uid()));
CREATE POLICY "equipes_write" ON public.equipes FOR ALL TO authenticated
USING (public.is_admin_like(auth.uid()) OR public.has_role(auth.uid(),'coordenador_central'))
WITH CHECK (public.is_admin_like(auth.uid()) OR public.has_role(auth.uid(),'coordenador_central'));
CREATE TRIGGER equipes_set_atualizada_em BEFORE UPDATE ON public.equipes
FOR EACH ROW EXECUTE FUNCTION public.set_atualizada_em();

CREATE TABLE public.atendentes (
  user_id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  equipe_id uuid REFERENCES public.equipes(id) ON DELETE SET NULL,
  papel text NOT NULL CHECK (papel IN ('monitor_acessibilidade','motorista','equipe_medica')),
  status text NOT NULL DEFAULT 'indisponivel'
    CHECK (status IN ('disponivel','em_atendimento','pausado','indisponivel')),
  nome text,
  atualizada_em timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.atendentes TO authenticated;
GRANT ALL ON public.atendentes TO service_role;
ALTER TABLE public.atendentes ENABLE ROW LEVEL SECURITY;
CREATE POLICY "atendentes_select" ON public.atendentes FOR SELECT TO authenticated
USING (public.is_central_staff(auth.uid()) OR public.is_atendente(auth.uid()));
CREATE POLICY "atendentes_write" ON public.atendentes FOR ALL TO authenticated
USING (public.is_admin_like(auth.uid()) OR public.has_role(auth.uid(),'coordenador_central'))
WITH CHECK (public.is_admin_like(auth.uid()) OR public.has_role(auth.uid(),'coordenador_central'));
CREATE POLICY "atendentes_self_update" ON public.atendentes FOR UPDATE TO authenticated
USING (user_id = auth.uid()) WITH CHECK (user_id = auth.uid());
CREATE TRIGGER atendentes_set_atualizada_em BEFORE UPDATE ON public.atendentes
FOR EACH ROW EXECUTE FUNCTION public.set_atualizada_em();

ALTER TABLE public.solicitacoes
  ADD COLUMN IF NOT EXISTS equipe_id uuid REFERENCES public.equipes(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS atendente_user_id uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS validada_em timestamptz,
  ADD COLUMN IF NOT EXISTS validada_por uuid REFERENCES auth.users(id) ON DELETE SET NULL;
CREATE INDEX IF NOT EXISTS solicitacoes_atendente_idx ON public.solicitacoes(atendente_user_id);
CREATE INDEX IF NOT EXISTS solicitacoes_equipe_idx ON public.solicitacoes(equipe_id);

CREATE TABLE public.mensagens (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  protocolo text NOT NULL REFERENCES public.solicitacoes(protocolo) ON DELETE CASCADE,
  autor_user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  autor_papel text NOT NULL,
  texto text NOT NULL,
  criada_em timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX mensagens_protocolo_idx ON public.mensagens(protocolo, criada_em);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.mensagens TO authenticated;
GRANT ALL ON public.mensagens TO service_role;
ALTER TABLE public.mensagens ENABLE ROW LEVEL SECURITY;
CREATE POLICY "mensagens_select_envolvidos" ON public.mensagens FOR SELECT TO authenticated
USING (
  public.is_central_staff(auth.uid())
  OR EXISTS (SELECT 1 FROM public.solicitacoes s WHERE s.protocolo = mensagens.protocolo AND s.atendente_user_id = auth.uid())
);
CREATE POLICY "mensagens_insert_self" ON public.mensagens FOR INSERT TO authenticated
WITH CHECK (
  autor_user_id = auth.uid() AND (
    public.is_central_staff(auth.uid())
    OR EXISTS (SELECT 1 FROM public.solicitacoes s WHERE s.protocolo = mensagens.protocolo AND s.atendente_user_id = auth.uid())
  )
);

CREATE TABLE public.broadcasts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tipo text NOT NULL,
  payload jsonb NOT NULL DEFAULT '{}'::jsonb,
  criado_por uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  criado_em timestamptz NOT NULL DEFAULT now(),
  expira_em timestamptz
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.broadcasts TO authenticated;
GRANT ALL ON public.broadcasts TO service_role;
ALTER TABLE public.broadcasts ENABLE ROW LEVEL SECURITY;
CREATE POLICY "broadcasts_select" ON public.broadcasts FOR SELECT TO authenticated
USING (public.is_central_staff(auth.uid()) OR public.is_atendente(auth.uid()));
CREATE POLICY "broadcasts_insert_staff" ON public.broadcasts FOR INSERT TO authenticated
WITH CHECK (public.is_central_staff(auth.uid()));

CREATE TABLE public.push_subscriptions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  endpoint text NOT NULL UNIQUE,
  p256dh text NOT NULL,
  auth text NOT NULL,
  user_agent text,
  criada_em timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX push_subscriptions_user_idx ON public.push_subscriptions(user_id);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.push_subscriptions TO authenticated;
GRANT ALL ON public.push_subscriptions TO service_role;
ALTER TABLE public.push_subscriptions ENABLE ROW LEVEL SECURITY;
CREATE POLICY "push_subs_self" ON public.push_subscriptions FOR ALL TO authenticated
USING (user_id = auth.uid()) WITH CHECK (user_id = auth.uid());

CREATE TABLE public.push_subscriptions_publicas (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  protocolo text NOT NULL REFERENCES public.solicitacoes(protocolo) ON DELETE CASCADE,
  endpoint text NOT NULL UNIQUE,
  p256dh text NOT NULL,
  auth text NOT NULL,
  user_agent text,
  criada_em timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX push_subs_pub_protocolo_idx ON public.push_subscriptions_publicas(protocolo);
GRANT ALL ON public.push_subscriptions_publicas TO service_role;
ALTER TABLE public.push_subscriptions_publicas ENABLE ROW LEVEL SECURITY;

DO $$
BEGIN
  BEGIN ALTER PUBLICATION supabase_realtime ADD TABLE public.mensagens; EXCEPTION WHEN duplicate_object THEN NULL; END;
  BEGIN ALTER PUBLICATION supabase_realtime ADD TABLE public.broadcasts; EXCEPTION WHEN duplicate_object THEN NULL; END;
  BEGIN ALTER PUBLICATION supabase_realtime ADD TABLE public.atendentes; EXCEPTION WHEN duplicate_object THEN NULL; END;
END $$;
