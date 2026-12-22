import type { Palavra } from "./lerCardapio";

/* Lê a foto do cardápio no próprio aparelho com o Tesseract (código aberto, servido pelo Mesaí). A foto não sai daqui. */

const BASE = "/ocr/7";

/** Cinza, sem sombra e com letra escura em fundo claro. É isso que mais melhora a leitura de foto de celular. */
export function prepararFoto(fonte: CanvasImageSource, w: number, h: number) {
  const escala = Math.min(2.5, 2400 / Math.max(w, h));
  const W = Math.round(w * escala), H = Math.round(h * escala);
  const canvas = document.createElement("canvas");
  canvas.width = W; canvas.height = H;
  const ctx = canvas.getContext("2d", { willReadFrequently: true })!;
  ctx.fillStyle = "#fff";
  ctx.fillRect(0, 0, W, H);
  ctx.imageSmoothingQuality = "high";
  ctx.drawImage(fonte, 0, 0, W, H);
  const img = ctx.getImageData(0, 0, W, H), d = img.data;
  const cinza = new Float32Array(W * H);
  for (let i = 0; i < cinza.length; i++) cinza[i] = d[i * 4] * 0.299 + d[i * 4 + 1] * 0.587 + d[i * 4 + 2] * 0.114;
  // soma acumulada: a média de qualquer quadrado sai em 4 contas
  const soma = new Float64Array((W + 1) * (H + 1));
  for (let y = 0; y < H; y++) {
    let linha = 0;
    for (let x = 0; x < W; x++) { linha += cinza[y * W + x]; soma[(y + 1) * (W + 1) + x + 1] = soma[y * (W + 1) + x + 1] + linha; }
  }
  const r = Math.round(Math.max(W, H) / 40);
  for (let y = 0; y < H; y++) {
    const a = Math.max(0, y - r), b = Math.min(H, y + r + 1);
    for (let x = 0; x < W; x++) {
      const e = Math.max(0, x - r), f = Math.min(W, x + r + 1);
      const m = (soma[b * (W + 1) + f] - soma[a * (W + 1) + f] - soma[b * (W + 1) + e] + soma[a * (W + 1) + e]) / ((b - a) * (f - e));
      const c = cinza[y * W + x];
      // fundo escuro (lousa, cardápio preto): inverte só ali
      const v = m < 115 ? 255 - Math.max(0, c - m) * 2.4 : Math.min(255, (c / m) * 235);
      const k = (y * W + x) * 4;
      d[k] = d[k + 1] = d[k + 2] = v;
      d[k + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);
  return canvas;
}

export async function lerFotos(fotos: File[], andamento: (foto: number, parte: number) => void, sinal: AbortSignal): Promise<Palavra[][]> {
  const { createWorker, OEM, PSM } = await import("tesseract.js");
  let atual = 0;
  const leitor = await createWorker("por", OEM.LSTM_ONLY, {
    workerPath: `${BASE}/worker.min.js`, corePath: BASE, langPath: BASE, workerBlobURL: false, gzip: true, cacheMethod: "none",
    logger: (m) => { if (m.status === "recognizing text" && !sinal.aborted) andamento(atual, m.progress); },
  });
  const parar = () => void leitor.terminate();
  sinal.addEventListener("abort", parar);
  try {
    await leitor.setParameters({ tessedit_pageseg_mode: PSM.SPARSE_TEXT, preserve_interword_spaces: "1", user_defined_dpi: "300" });
    const saida: Palavra[][] = [];
    for (; atual < fotos.length; atual++) {
      sinal.throwIfAborted();
      andamento(atual, 0);
      let bmp: ImageBitmap;
      try { bmp = await createImageBitmap(fotos[atual]); } catch { throw new Error(`Não deu pra abrir ${fotos[atual].name || "a foto"}. Mande em JPG ou PNG.`); }
      const canvas = prepararFoto(bmp, bmp.width, bmp.height);
      bmp.close();
      const { data } = await Promise.race([
        leitor.recognize(canvas, { rotateAuto: true }, { blocks: true, text: false }),
        new Promise<never>((_, nao) => sinal.addEventListener("abort", () => nao(new DOMException("parou", "AbortError")))),
      ]);
      saida.push((data.blocks ?? []).flatMap((b) => b.paragraphs.flatMap((p) => p.lines.flatMap((l) => l.words.map((w) => ({ texto: w.text, ...w.bbox, conf: w.confidence }))))));
    }
    return saida;
  } finally {
    sinal.removeEventListener("abort", parar);
    void leitor.terminate();
  }
}
