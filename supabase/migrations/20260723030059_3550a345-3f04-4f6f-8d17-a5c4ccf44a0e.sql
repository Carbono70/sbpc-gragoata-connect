
DROP TRIGGER IF EXISTS trg_locais_evento_updated ON public.locais_evento;
CREATE TRIGGER trg_locais_evento_updated
  BEFORE UPDATE ON public.locais_evento
  FOR EACH ROW EXECUTE FUNCTION public.set_atualizada_em();
