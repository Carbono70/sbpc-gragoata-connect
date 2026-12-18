// Parse "lat, lng" em um par numérico. Aceita:
//   "-22.8984, -43.1319"
//   "-22.8984 -43.1319"
//   "-22,8984; -43,1319"  (vírgula como decimal)
//   "lat: -22.8984, lng: -43.1319"
export function parseLatLng(input: string): { lat: number; lng: number } | null {
  if (!input) return null;
  const s = input.trim();
  if (!s) return null;

  // Se houver ponto decimal, tratar vírgula como separador de campo.
  // Se não houver ponto, vírgula pode ser decimal — tentar heurística.
  const hasDot = s.includes(".");
  const normalized = hasDot ? s : s;
  const re = hasDot ? /-?\d+(?:\.\d+)?/g : /-?\d+(?:[.,]\d+)?/g;
  const matches = normalized.match(re);
  if (!matches || matches.length < 2) return null;

  const toNum = (t: string) => Number(t.includes(".") ? t : t.replace(",", "."));
  const lat = toNum(matches[0]);
  const lng = toNum(matches[1]);
  if (!Number.isFinite(lat) || !Number.isFinite(lng)) return null;
  return { lat, lng };
}
