CREATE TABLE public.disponibilidade_regras (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  ativa boolean NOT NULL DEFAULT true,
  escopo text NOT NULL CHECK (escopo IN ('todos','transporte','acessibilidade','emergencia_medica','crianca_perdida')),
  tipo text NOT NULL CHECK (tipo IN ('periodica','esporadica')),
  hora_inicio smallint CHECK (hora_inicio >= 0 AND hora_inicio <= 1439),
  hora_fim smallint CHECK (hora_fim >= 0 AND hora_fim <= 1439),
  dias_semana smallint[],
  inicio_em timestamptz,
  fim_em timestamptz,
  mensagem text NOT NULL,
  prioridade integer NOT NULL DEFAULT 0,
  criada_em timestamptz NOT NULL DEFAULT now(),
  atualizada_em timestamptz NOT NULL DEFAULT now()
);

GRANT SELECT ON public.disponibilidade_regras TO anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.disponibilidade_regras TO authenticated;
GRANT ALL ON public.disponibilidade_regras TO service_role;

ALTER TABLE public.disponibilidade_regras ENABLE ROW LEVEL SECURITY;

CREATE POLICY "disponibilidade_leitura_publica"
  ON public.disponibilidade_regras FOR SELECT
  USING (true);

CREATE POLICY "disponibilidade_admin_escrita"
  ON public.disponibilidade_regras FOR ALL
  TO authenticated
  USING (public.is_admin_like(auth.uid()))
  WITH CHECK (public.is_admin_like(auth.uid()));

CREATE TRIGGER disponibilidade_regras_atualizada_em
  BEFORE UPDATE ON public.disponibilidade_regras
  FOR EACH ROW EXECUTE FUNCTION public.set_atualizada_em();

INSERT INTO public.disponibilidade_regras (escopo, tipo, hora_inicio, hora_fim, mensagem, prioridade)
VALUES
  ('todos', 'periodica', 1200, 480, 'O horário de operação da Central de Apoio é das 8 às 20 horas', 0),
  ('transporte', 'periodica', 720, 750, 'Intervalo dos motoristas - serviço retorna às 12:30', 0);

INSERT INTO public.disponibilidade_regras (escopo, tipo, inicio_em, fim_em, mensagem, prioridade)
VALUES
  ('todos', 'esporadica', '2026-07-29T00:00:00Z', '2026-07-30T11:00:00Z',
   'Em razão dos fortes ventos, e orientações da Defesa Civil, as atividades estão encerradas no dia de hoje. Nossos serviços retornão amanhã.', 10);
