
-- Tabelas
CREATE TABLE public.tipos_local (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  slug text UNIQUE NOT NULL,
  label text NOT NULL,
  icone text,
  cor text,
  criada_em timestamptz NOT NULL DEFAULT now(),
  atualizada_em timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE public.locais_evento (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  slug_legado text UNIQUE,
  nome text NOT NULL,
  sigla text,
  numero_mapa text,
  localizacao_texto text,
  observacoes text,
  referencia text,
  acessibilidade text,
  geometria jsonb NOT NULL DEFAULT '[]'::jsonb,
  latitude double precision,
  longitude double precision,
  ponto_embarque_id uuid REFERENCES public.locais_evento(id) ON DELETE SET NULL,
  ativo boolean NOT NULL DEFAULT true,
  criada_em timestamptz NOT NULL DEFAULT now(),
  atualizada_em timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX idx_locais_evento_ponto_embarque ON public.locais_evento(ponto_embarque_id);
CREATE INDEX idx_locais_evento_ativo ON public.locais_evento(ativo);

CREATE TABLE public.locais_evento_tipos (
  local_id uuid NOT NULL REFERENCES public.locais_evento(id) ON DELETE CASCADE,
  tipo_id uuid NOT NULL REFERENCES public.tipos_local(id) ON DELETE RESTRICT,
  PRIMARY KEY (local_id, tipo_id)
);

CREATE INDEX idx_locais_evento_tipos_tipo ON public.locais_evento_tipos(tipo_id);

-- Grants
GRANT SELECT ON public.tipos_local TO anon, authenticated;
GRANT INSERT, UPDATE, DELETE ON public.tipos_local TO authenticated;
GRANT ALL ON public.tipos_local TO service_role;

GRANT SELECT ON public.locais_evento TO anon, authenticated;
GRANT INSERT, UPDATE, DELETE ON public.locais_evento TO authenticated;
GRANT ALL ON public.locais_evento TO service_role;

GRANT SELECT ON public.locais_evento_tipos TO anon, authenticated;
GRANT INSERT, UPDATE, DELETE ON public.locais_evento_tipos TO authenticated;
GRANT ALL ON public.locais_evento_tipos TO service_role;

-- RLS
ALTER TABLE public.tipos_local ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.locais_evento ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.locais_evento_tipos ENABLE ROW LEVEL SECURITY;

-- tipos_local
CREATE POLICY "tipos_local leitura publica" ON public.tipos_local
  FOR SELECT TO anon, authenticated USING (true);
CREATE POLICY "tipos_local escrita admin" ON public.tipos_local
  FOR ALL TO authenticated
  USING (public.is_admin_like(auth.uid()))
  WITH CHECK (public.is_admin_like(auth.uid()));

-- locais_evento
CREATE POLICY "locais_evento leitura publica ativos" ON public.locais_evento
  FOR SELECT TO anon USING (ativo = true);
CREATE POLICY "locais_evento leitura autenticados" ON public.locais_evento
  FOR SELECT TO authenticated USING (true);
CREATE POLICY "locais_evento escrita admin" ON public.locais_evento
  FOR ALL TO authenticated
  USING (public.is_admin_like(auth.uid()))
  WITH CHECK (public.is_admin_like(auth.uid()));

-- locais_evento_tipos
CREATE POLICY "locais_evento_tipos leitura publica" ON public.locais_evento_tipos
  FOR SELECT TO anon, authenticated USING (true);
CREATE POLICY "locais_evento_tipos escrita admin" ON public.locais_evento_tipos
  FOR ALL TO authenticated
  USING (public.is_admin_like(auth.uid()))
  WITH CHECK (public.is_admin_like(auth.uid()));

-- Triggers de updated_at
CREATE TRIGGER trg_tipos_local_updated
  BEFORE UPDATE ON public.tipos_local
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

CREATE TRIGGER trg_locais_evento_updated
  BEFORE UPDATE ON public.locais_evento
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- Realtime
ALTER PUBLICATION supabase_realtime ADD TABLE public.locais_evento;
ALTER PUBLICATION supabase_realtime ADD TABLE public.locais_evento_tipos;
ALTER PUBLICATION supabase_realtime ADD TABLE public.tipos_local;

-- ============ SEED ============

-- Tipos
INSERT INTO public.tipos_local (slug, label, icone, cor) VALUES
  ('predio',              'Prédio / Bloco',           'Building2',    '#1d4ed8'),
  ('evento',              'Evento / Auditório',       'Mic',          '#7c3aed'),
  ('alimentacao',         'Alimentação',              'Utensils',     '#ca8a04'),
  ('medico',              'Atendimento médico',       'HeartPulse',   '#dc2626'),
  ('apoio',               'Apoio / Acessibilidade',   'Accessibility','#0ea5e9'),
  ('banheiro',            'Banheiro',                 'Toilet',       '#475569'),
  ('banheiro_acessivel',  'Banheiro acessível',       'Accessibility','#0284c7'),
  ('administrativo',      'Administrativo',           'Wrench',       '#334155'),
  ('ponto_embarque',      'Ponto de embarque (carro adaptado)', 'Car', '#16a34a'),
  ('cultura',             'Cultura / Convivência',    'Drama',        '#c2410c'),
  ('credenciamento',      'Credenciamento',           'Ticket',       '#9333ea'),
  ('expositor',           'Expositor',                'Store',        '#0d9488'),
  ('alojamento',          'Alojamento',               'BedDouble',    '#6d28d9'),
  ('imprensa',            'Imprensa',                 'Mic',          '#be185d');

-- 5 pontos de embarque
WITH t AS (SELECT id FROM public.tipos_local WHERE slug='ponto_embarque'),
ins AS (
  INSERT INTO public.locais_evento (slug_legado, nome, localizacao_texto, observacoes) VALUES
    ('embarque-bloco-a',  'Ponto 1 — Bloco A (SAI)',  'Bloco A',      'Lá embaixo, perto da Entrada A. Tem vaga PCD.'),
    ('embarque-iacs',     'Ponto 2 — IACS',           'IACS',         'Prédio do lado esquerdo do campus. Entrada principal.'),
    ('embarque-bloco-p',  'Ponto 3 — Bloco P',        'Bloco P',      'Conjunto de blocos no canto de baixo (atende M, N, O e P).'),
    ('embarque-bloco-e',  'Ponto 4 — Bloco E',        'Bloco E',      'No meio da fileira de blocos. Tem vaga PCD, perto do Credenciamento.'),
    ('embarque-expotec',  'Ponto 5 — EXPOTEC / SBPC Jovem', 'Área norte', 'Lá em cima, acima da pista. É o mais perto da tenda.')
  RETURNING id
)
INSERT INTO public.locais_evento_tipos (local_id, tipo_id)
SELECT ins.id, t.id FROM ins CROSS JOIN t;

-- Auxiliar: locais (nome, localizacao, obs, ponto_slug, tipos[])
CREATE TEMP TABLE seed_locais (
  nome text, localizacao text, obs text, ponto_slug text, tipos text[]
) ON COMMIT DROP;

INSERT INTO seed_locais VALUES
  ('Posto Médico',                                  'Bloco A', 'É o próprio ponto (tem vaga PCD).',                'embarque-bloco-a', ARRAY['medico']),
  ('Central de Acessibilidade',                     'Bloco A', 'É o próprio ponto (tem vaga PCD).',                'embarque-bloco-a', ARRAY['apoio']),
  ('Diretoria SBPC',                                'Bloco A', 'É o próprio ponto.',                                'embarque-bloco-a', ARRAY['administrativo']),
  ('Auditório e Mini Cursos do Bloco A',            'Bloco A', 'É o próprio ponto.',                                'embarque-bloco-a', ARRAY['evento']),
  ('Sala de Monitoria / Sala de Operação',          'Bloco B', 'Bloco ao lado do A.',                               'embarque-bloco-a', ARRAY['administrativo']),
  ('Auditório e Minicursos do Bloco B',             'Bloco B', 'Bloco ao lado do A.',                               'embarque-bloco-a', ARRAY['evento']),
  ('Sessão de Pôsteres / Mini Cursos (Bloco C)',    'Bloco C', 'Fica entre o A e o E — dá para usar os dois.',      'embarque-bloco-a', ARRAY['evento']),
  ('Sessão e Coordenação de Pôsteres (Bloco D)',    'Bloco D', 'Bloco ao lado do E.',                               'embarque-bloco-e', ARRAY['evento']),
  ('Auditório e Mini Cursos do Bloco D',            'Bloco D', 'Bloco ao lado do E.',                               'embarque-bloco-e', ARRAY['evento']),
  ('Credenciamento',                                'Bloco E', 'É o próprio ponto (tem vaga PCD).',                'embarque-bloco-e', ARRAY['credenciamento']),
  ('Auditório e Mini Cursos do Bloco F',            'Bloco F', 'Bloco ao lado do E.',                               'embarque-bloco-e', ARRAY['evento']),
  ('Feira Literária',                               'Bloco G', 'Perto do Bloco E.',                                 'embarque-bloco-e', ARRAY['expositor']),
  ('Auditório e Mini Curso do Bloco G',             'Bloco G', 'Perto do Bloco E.',                                 'embarque-bloco-e', ARRAY['evento']),
  ('Trucks Araribóia / Área de Alimentação',        'Bloco H', 'Fica lá em cima, perto da EXPOTEC.',                'embarque-expotec', ARRAY['alimentacao']),
  ('Mini Curso do Bloco H',                         'Bloco H', 'Extremo norte, perto da EXPOTEC.',                  'embarque-expotec', ARRAY['evento']),
  ('SBPC Gênero, Diversidade e Equidade',           'IACS',    'Dentro do IACS.',                                   'embarque-iacs',    ARRAY['evento']),
  ('SBPC Afro, Indígena e Comunidades Tradicionais','IACS',    'Dentro do IACS.',                                   'embarque-iacs',    ARRAY['evento']),
  ('Sala de Imprensa',                              'IACS',    'Dentro do IACS.',                                   'embarque-iacs',    ARRAY['imprensa']),
  ('SBPCCine',                                      'IACS',    'Dentro do IACS.',                                   'embarque-iacs',    ARRAY['cultura']),
  ('Feira Solidária',                               'IACS',    'Dentro do IACS.',                                   'embarque-iacs',    ARRAY['expositor']),
  ('Galeria de Arte',                               'IACS',    'Dentro do IACS.',                                   'embarque-iacs',    ARRAY['cultura']),
  ('Reciclotron / Trilha Sustentável',              'IACS',    'Começa no IACS.',                                   'embarque-iacs',    ARRAY['cultura']),
  ('Auditório do Bloco M',                          'Bloco M', 'Conjunto de blocos do lado do P.',                  'embarque-bloco-p', ARRAY['evento']),
  ('Bloco N',                                       'Bloco N', 'Mesmo conjunto do Bloco P.',                        'embarque-bloco-p', ARRAY['predio']),
  ('Auditório do Bloco O',                          'Bloco O', 'Bloco ao lado do P.',                               'embarque-bloco-p', ARRAY['evento']),
  ('Auditório do Bloco P',                          'Bloco P', 'É o próprio ponto.',                                'embarque-bloco-p', ARRAY['evento']),
  ('SBPC Jovem',                                    'Área norte', 'É o próprio ponto (mais perto da tenda).',       'embarque-expotec', ARRAY['evento']),
  ('EXPO T&C (EXPOTEC)',                            'Área norte', 'É o próprio ponto.',                             'embarque-expotec', ARRAY['expositor']),
  ('Palco',                                         'Área norte', 'Do lado da SBPC Jovem.',                         'embarque-expotec', ARRAY['cultura']),
  ('Área de Alimentação',                           'Norte (Bloco H)', 'Perto da EXPOTEC.',                         'embarque-expotec', ARRAY['alimentacao']),
  ('Reserva Cultural',                              'Centro', 'Perto da Entrada A.',                                'embarque-bloco-a', ARRAY['cultura']),
  ('Estação Cantareira',                            'Perto da Entrada A', 'Perto da Entrada A.',                    'embarque-bloco-a', ARRAY['cultura']),
  ('Espaço de Cuidados e Apoio às Crianças',        'Centro-sul', 'Perto do Bloco A.',                              'embarque-bloco-a', ARRAY['apoio']),
  ('Acampamento',                                   'Perto da Entrada A', 'Perto da Entrada A.',                    'embarque-bloco-a', ARRAY['alojamento']),
  ('Orla (lazer e descanso)',                       'Faixa da praia', 'Trecho oeste pelo Bloco P; trecho leste pelo Bloco A.', 'embarque-bloco-p', ARRAY['cultura']);

-- Insere locais
WITH inserted AS (
  INSERT INTO public.locais_evento (nome, localizacao_texto, observacoes, ponto_embarque_id)
  SELECT s.nome, s.localizacao, s.obs, p.id
  FROM seed_locais s
  JOIN public.locais_evento p ON p.slug_legado = s.ponto_slug
  RETURNING id, nome
),
tipos_por_local AS (
  SELECT i.id AS local_id, t.id AS tipo_id
  FROM inserted i
  JOIN seed_locais s ON s.nome = i.nome
  JOIN LATERAL unnest(s.tipos) AS ts(slug) ON true
  JOIN public.tipos_local t ON t.slug = ts.slug
)
INSERT INTO public.locais_evento_tipos (local_id, tipo_id)
SELECT local_id, tipo_id FROM tipos_por_local;
