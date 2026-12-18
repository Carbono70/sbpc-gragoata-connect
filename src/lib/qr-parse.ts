// Extrai o número do QR code do evento a partir do texto lido pela câmera,
// query params do router ou URL atual. É deliberadamente tolerante porque
// alguns leitores abrem `?qrcode=%221126%22` (com aspas codificadas).

function limparValor(v: unknown): string {
  let s = String(v ?? "").trim();
  for (let i = 0; i < 2; i += 1) {
    try {
      const decoded = decodeURIComponent(s).trim();
      if (decoded === s) break;
      s = decoded;
    } catch {
      break;
    }
  }
  while (
    (s.startsWith('"') && s.endsWith('"')) ||
    (s.startsWith("'") && s.endsWith("'"))
  ) {
    s = s.slice(1, -1).trim();
  }
  return s;
}

function numeroValido(raw: unknown): number | null {
  const s = limparValor(raw);
  if (!/^\d{1,8}$/.test(s)) return null;
  const n = Number(s);
  return Number.isInteger(n) && n > 0 ? n : null;
}

function qcodeDeUrl(texto: string): number | null {
  for (const base of [undefined, "https://sbpc.lovable.app"] as const) {
    try {
      const u = base ? new URL(texto, base) : new URL(texto);
      const q = u.searchParams.get("qrcode") ?? u.searchParams.get("qcode") ?? u.searchParams.get("qrcodeid");
      const n = numeroValido(q);
      if (n !== null) return n;
      const path = u.pathname.match(/\/(\d{1,8})(?:\/)?$/);
      if (path) return numeroValido(path[1]);
    } catch {
      // tenta o próximo formato
    }
  }
  return null;
}

export function extrairQrcodeId(texto: unknown): number | null {
  const direto = numeroValido(texto);
  if (direto !== null) return direto;

  const s = limparValor(texto);
  if (!s) return null;

  const porUrl = qcodeDeUrl(s);
  if (porUrl !== null) return porUrl;

  const m = s.match(/(?:qrcode|qcode|qrcodeid)\s*=\s*%?2?2?['"]?(\d{1,8})['"]?/i);
  if (m) return numeroValido(m[1]);

  const d = s.match(/(?:^|\D)(\d{1,8})(?:\D|$)/);
  if (d) return numeroValido(d[1]);

  return null;
}

export function coerceQcodeSearch(s: Record<string, unknown>): number | undefined {
  const n = extrairQrcodeId(s.qrcode ?? s.qcode ?? s.qrcodeid);
  return n ?? undefined;
}

export function qrcodeIdFromSearchString(search: string): number | null {
  const trimmed = search.trim();
  if (!trimmed) return null;
  try {
    const params = new URLSearchParams(trimmed.startsWith("?") ? trimmed.slice(1) : trimmed);
    const n = extrairQrcodeId(params.get("qrcode") ?? params.get("qcode") ?? params.get("qrcodeid"));
    if (n !== null) return n;
  } catch {
    // segue para fallback textual
  }
  const m = trimmed.match(/(?:qrcode|qcode|qrcodeid)\s*=\s*([^&#\s]+)/i);
  return m ? extrairQrcodeId(m[1]) : null;
}
