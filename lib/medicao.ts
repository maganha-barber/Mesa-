/* Lado do navegador: conta os passos do funil. Não guarda nem manda nada que identifique a pessoa. */
import { fonteDe, limparFonte, type Evento } from "./leads";

const ORIGEM = "mesai:origem"; // sessionStorage: some quando a aba fecha

/** De onde a pessoa chegou nesta visita. */
export function lerOrigem(): { fonte: string; campanha: string } {
  const q = new URLSearchParams(location.search);
  const agora = { fonte: fonteDe(q.get("utm_source"), document.referrer, location.hostname), campanha: limparFonte(q.get("utm_campaign")) };
  try {
    const salva = sessionStorage.getItem(ORIGEM);
    if (salva) return JSON.parse(salva);
    sessionStorage.setItem(ORIGEM, JSON.stringify(agora));
  } catch { /* navegador sem sessionStorage: usa o que dá pra ver agora */ }
  return agora;
}

/** Conta um passo, uma vez por aba. */
export function contar(evento: Exclude<Evento, "lead">) {
  try {
    const chave = `mesai:contou:${evento}`;
    if (sessionStorage.getItem(chave)) return;
    sessionStorage.setItem(chave, "1");
    const corpo = JSON.stringify({ evento, fonte: lerOrigem().fonte });
    void fetch("/api/visita", { method: "POST", body: corpo, headers: { "Content-Type": "application/json" }, keepalive: true }).catch(() => {});
  } catch { /* medir nunca atrapalha o site */ }
}
