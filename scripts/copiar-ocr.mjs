// Põe o leitor de cardápio (Tesseract, código aberto) em public/ocr. Roda sozinho antes do dev e do build.
// Os arquivos ficam no próprio site: nenhuma foto e nenhum pedido vai pra fora.
import { copyFileSync, mkdirSync } from "node:fs";

const destino = "public/ocr/7";
mkdirSync(destino, { recursive: true });
copyFileSync("node_modules/tesseract.js/dist/worker.min.js", `${destino}/worker.min.js`);
for (const v of ["", "-simd", "-relaxedsimd"]) copyFileSync(`node_modules/tesseract.js-core/tesseract-core${v}-lstm.wasm.js`, `${destino}/tesseract-core${v}-lstm.wasm.js`);
copyFileSync("node_modules/@tesseract.js-data/por/4.0.0_best_int/por.traineddata.gz", `${destino}/por.traineddata.gz`);
