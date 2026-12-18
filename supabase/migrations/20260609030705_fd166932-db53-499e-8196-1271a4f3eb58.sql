
CREATE SEQUENCE IF NOT EXISTS public.solicitacoes_seq START 1043;

CREATE TABLE public.solicitacoes (
  protocolo text PRIMARY KEY,
  tipo text NOT NULL,
  status text NOT NULL DEFAULT 'aguardando',
  prioridade text NOT NULL DEFAULT 'normal',
  nome_usuario text,
  contato text,
  origem_local_id text,
  origem_descricao text,
  origem_lat float8,
  origem_lng float8,
  destino_local_id text,
  destino_descricao text,
  necessidades text[] NOT NULL DEFAULT '{}',
  observacoes text,
  monitor_nome text,
  monitor_perfil text,
  historico jsonb NOT NULL DEFAULT '[]'::jsonb,
  criada_em timestamptz NOT NULL DEFAULT now(),
  atualizada_em timestamptz NOT NULL DEFAULT now()
);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.solicitacoes TO anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.solicitacoes TO authenticated;
GRANT ALL ON public.solicitacoes TO service_role;
GRANT USAGE ON SEQUENCE public.solicitacoes_seq TO anon, authenticated, service_role;

ALTER TABLE public.solicitacoes ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Protótipo: qualquer um pode ler solicitações"
  ON public.solicitacoes FOR SELECT
  USING (true);

CREATE POLICY "Protótipo: qualquer um pode criar solicitações"
  ON public.solicitacoes FOR INSERT
  WITH CHECK (true);

CREATE POLICY "Protótipo: qualquer um pode atualizar solicitações"
  ON public.solicitacoes FOR UPDATE
  USING (true) WITH CHECK (true);

CREATE OR REPLACE FUNCTION public.next_protocolo()
RETURNS text
LANGUAGE sql
VOLATILE
SET search_path = public
AS $$
  SELECT 'SBPC-' || lpad(nextval('public.solicitacoes_seq')::text, 4, '0');
$$;

CREATE OR REPLACE FUNCTION public.set_atualizada_em()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public
AS $$
BEGIN
  NEW.atualizada_em = now();
  RETURN NEW;
END;
$$;

CREATE TRIGGER trg_solicitacoes_atualizada
  BEFORE UPDATE ON public.solicitacoes
  FOR EACH ROW EXECUTE FUNCTION public.set_atualizada_em();

ALTER TABLE public.solicitacoes REPLICA IDENTITY FULL;
ALTER PUBLICATION supabase_realtime ADD TABLE public.solicitacoes;
