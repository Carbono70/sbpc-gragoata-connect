
-- solicitacoes: restrict SELECT to staff/attendants
DROP POLICY IF EXISTS "Equipe com função pode ler solicitações" ON public.solicitacoes;
CREATE POLICY "Equipe com função pode ler solicitações"
  ON public.solicitacoes
  FOR SELECT
  TO authenticated
  USING (public.is_central_staff(auth.uid()) OR public.is_atendente(auth.uid()));

-- profiles: own profile only; central staff/admins can read all
DROP POLICY IF EXISTS "Authenticated can read profiles" ON public.profiles;
CREATE POLICY "Users can read own profile"
  ON public.profiles
  FOR SELECT
  TO authenticated
  USING (auth.uid() = id);
CREATE POLICY "Central staff can read all profiles"
  ON public.profiles
  FOR SELECT
  TO authenticated
  USING (public.is_central_staff(auth.uid()) OR public.is_admin_like(auth.uid()));

-- user_roles: own rows only; admin policy already grants ALL to admins
DROP POLICY IF EXISTS "Authenticated can read roles" ON public.user_roles;
CREATE POLICY "Users can read own roles"
  ON public.user_roles
  FOR SELECT
  TO authenticated
  USING (auth.uid() = user_id);
