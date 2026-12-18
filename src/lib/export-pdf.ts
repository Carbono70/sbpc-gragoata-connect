// Exporta um manual como arquivo PDF real, sem depender do diálogo nativo
// de impressão. Estratégia:
//   1) carrega a rota alvo com ?print=1 num <iframe> off-screen (mesma origem);
//   2) aplica html.pdf-export no iframe (mapeia tokens oklch → sRGB hex, que é
//      o que html2canvas entende);
//   3) espera fontes/imagens carregarem;
//   4) usa html2pdf.js → jsPDF para salvar o .pdf.

// html2pdf.js não expõe tipagens; declaramos o mínimo necessário.
type Html2PdfChain = {
  set: (opts: unknown) => Html2PdfChain;
  from: (source: HTMLElement) => Html2PdfChain;
  save: (filename?: string) => Promise<void>;
  toPdf: () => Html2PdfChain;
  output: (type: string) => Promise<unknown>;
};
type Html2PdfFn = () => Html2PdfChain;

function slugify(s: string): string {
  return s
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/(^-|-$)/g, "");
}

function esperarImagens(doc: Document): Promise<void> {
  const imgs = Array.from(doc.images);
  return Promise.all(
    imgs.map((img) =>
      img.complete && img.naturalWidth > 0
        ? Promise.resolve()
        : new Promise<void>((res) => {
            img.addEventListener("load", () => res(), { once: true });
            img.addEventListener("error", () => res(), { once: true });
          }),
    ),
  ).then(() => undefined);
}

export async function exportarManualPdf(rota: string, titulo: string): Promise<void> {
  const url = `${rota}${rota.includes("?") ? "&" : "?"}print=1`;
  const iframe = document.createElement("iframe");
  iframe.setAttribute("aria-hidden", "true");
  iframe.style.cssText =
    "position:fixed;left:-10000px;top:0;width:900px;height:1400px;border:0;visibility:hidden;";
  document.body.appendChild(iframe);

  try {
    await new Promise<void>((resolve, reject) => {
      iframe.addEventListener("load", () => resolve(), { once: true });
      iframe.addEventListener("error", () => reject(new Error("iframe load error")), {
        once: true,
      });
      iframe.src = url;
    });

    const doc = iframe.contentDocument;
    const win = iframe.contentWindow;
    if (!doc || !win) throw new Error("iframe sem contentDocument");

    // Aplica overrides sRGB e força fundo branco.
    doc.documentElement.classList.add("pdf-export");
    doc.body.classList.add("print-mode");

    // Aguarda hidratação básica do React / SSR streaming.
    await new Promise((r) => setTimeout(r, 300));
    try {
      await doc.fonts?.ready;
    } catch {
      /* ignore */
    }
    await esperarImagens(doc);
    // Um segundo tick para o React terminar layouts pendentes.
    await new Promise((r) => setTimeout(r, 200));

    const alvo = (doc.querySelector("main") as HTMLElement | null) ?? doc.body;

    const mod = await import("html2pdf.js");
    const html2pdf = (mod.default ?? (mod as unknown)) as Html2PdfFn;

    const filename = `${slugify(titulo) || "manual"}.pdf`;

    await html2pdf()
      .set({
        margin: [12, 12, 14, 12],
        filename,
        image: { type: "jpeg", quality: 0.95 },
        html2canvas: {
          scale: 2,
          useCORS: true,
          backgroundColor: "#ffffff",
          logging: false,
          windowWidth: 900,
        },
        jsPDF: { unit: "mm", format: "a4", orientation: "portrait" },
        pagebreak: { mode: ["css", "legacy"] },
      })
      .from(alvo)
      .save(filename);
  } finally {
    iframe.remove();
  }
}
