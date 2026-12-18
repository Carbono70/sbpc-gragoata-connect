// Hosts públicos onde os usuários finais efetivamente acessam o app.
// O primeiro da lista é o fallback quando o admin está no editor/preview.
export const PUBLIC_ORIGINS = [
  "https://ajudasbpc.uff.br",
  "https://sbpc.lovable.app",
] as const;

export function resolvePublicOrigin(currentOrigin?: string): string {
  if (currentOrigin) {
    try {
      const host = new URL(currentOrigin).origin;
      if ((PUBLIC_ORIGINS as readonly string[]).includes(host)) return host;
    } catch {
      /* ignore */
    }
  }
  return PUBLIC_ORIGINS[0];
}
