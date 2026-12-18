
-- 1) Novos valores do enum de papéis
ALTER TYPE public.app_role ADD VALUE IF NOT EXISTS 'equipe_app';
ALTER TYPE public.app_role ADD VALUE IF NOT EXISTS 'monitor_libras';
ALTER TYPE public.app_role ADD VALUE IF NOT EXISTS 'monitor_cuidador';

-- 2) Colunas de contato/nome completo em profiles
ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS nome_completo text,
  ADD COLUMN IF NOT EXISTS telefone text;

-- 3) Atualiza handle_new_user para popular os novos campos
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
BEGIN
  INSERT INTO public.profiles (id, username, nome, nome_completo, telefone)
  VALUES (
    NEW.id,
    COALESCE(NEW.raw_user_meta_data->>'username', split_part(NEW.email, '@', 1)),
    COALESCE(NEW.raw_user_meta_data->>'nome', NEW.raw_user_meta_data->>'nome_completo', NEW.raw_user_meta_data->>'username', split_part(NEW.email, '@', 1)),
    NEW.raw_user_meta_data->>'nome_completo',
    NEW.raw_user_meta_data->>'telefone'
  )
  ON CONFLICT (id) DO NOTHING;
  RETURN NEW;
END;
$function$;

-- 4) is_atendente agora inclui os três monitores especializados.
-- Usamos role::text para evitar problemas com valores de enum recém-adicionados
-- na mesma transação.
CREATE OR REPLACE FUNCTION public.is_atendente(_user_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
  SELECT EXISTS (
    SELECT 1 FROM public.user_roles
    WHERE user_id = _user_id
      AND role::text IN (
        'monitor_acessibilidade','motorista','equipe_medica','monitor',
        'monitor_libras','monitor_cuidador'
      )
  )
$function$;
