"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import { prepararTeste } from "./teste";

export async function api<T>(url: string, body?: unknown, signal?: AbortSignal): Promise<T> {
  prepararTeste(url);
  const res = await fetch(url, {
    method: body === undefined ? "GET" : "POST",
    headers: body === undefined ? undefined : { "Content-Type": "application/json" },
    body: body === undefined ? undefined : JSON.stringify(body),
    cache: "no-store",
    signal,
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw Object.assign(new Error(data.error ?? "Falha na conexão"), { status: res.status });
  return data as T;
}

/** Busca e repete a cada `ms` (pausa com a aba escondida, volta na hora ao reaparecer). `semPausa`: segue mesmo escondida, pra impressão. */
export function usePolling<T>(url: string, ms = 3000, semPausa = false) {
  const ultimo = useRef({ texto: "", em: 0 });
  const [data, setData] = useState<T | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [status, setStatus] = useState<number | null>(null);
  const busy = useRef(false);

  const refresh = useCallback(async () => {
    if (busy.current) return;
    busy.current = true;
    // Wi-Fi que cai no meio deixa a busca pendurada pra sempre: em 20 s desiste e a próxima tenta de novo
    const corte = new AbortController();
    const relogio = setTimeout(() => corte.abort(), 20_000);
    try {
      const novo = await api<T>(url, undefined, corte.signal);
      // nada mudou: não redesenha a tela inteira a cada 3 segundos. De 20 em 20 s redesenha, pros "há 5 min" andarem.
      const texto = JSON.stringify(novo), em = Date.now();
      if (texto !== ultimo.current.texto || em - ultimo.current.em > 20_000) { ultimo.current = { texto, em }; setData(novo); }
      setError(null);
      setStatus(null);
    } catch (e) {
      setError(corte.signal.aborted ? "Sem conexão. Tentando de novo." : (e as Error).message);
      setStatus((e as { status?: number }).status ?? null);
    } finally {
      clearTimeout(relogio);
      busy.current = false;
    }
  }, [url]);

  useEffect(() => {
    void Promise.resolve().then(refresh);
    const id = setInterval(() => document.visibilityState === "visible" && refresh(), ms);
    const onVis = () => document.visibilityState === "visible" && refresh();
    document.addEventListener("visibilitychange", onVis);
    return () => { clearInterval(id); document.removeEventListener("visibilitychange", onVis); };
  }, [refresh, ms]);

  // Aba escondida: o Chrome segura o relógio da página (até 1 vez por minuto). O de um worker continua no ritmo.
  useEffect(() => {
    if (!semPausa) return;
    const endereco = URL.createObjectURL(new Blob([`setInterval(() => postMessage(0), ${ms})`], { type: "text/javascript" }));
    const relogio = new Worker(endereco);
    relogio.onmessage = () => { if (document.visibilityState !== "visible") void refresh(); };
    return () => { relogio.terminate(); URL.revokeObjectURL(endereco); };
  }, [semPausa, refresh, ms]);

  return { data, error, status, refresh };
}

/** Bipe gerado por WebAudio, sem arquivo. */
export function beep(times = 2) {
  try {
    const ctx = new AudioContext();
    for (let i = 0; i < times; i++) {
      const o = ctx.createOscillator(), g = ctx.createGain();
      o.frequency.value = 880;
      o.connect(g); g.connect(ctx.destination);
      const t = ctx.currentTime + i * 0.25;
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(0.3, t + 0.02);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.2);
      o.start(t); o.stop(t + 0.22);
    }
  } catch {}
}

/* Sons do painel, gerados por WebAudio (sem arquivo). Um contexto só, reaproveitado:
 * o navegador libera o som depois do primeiro clique em "Ligar som". */
let ctxSom: AudioContext | null = null;
function audio() {
  ctxSom ??= new AudioContext();
  if (ctxSom.state === "suspended") void ctxSom.resume();
  return ctxSom;
}

/** Uma batida de sino: parciais inarmônicas de metal que somem devagar. */
function batida(ctx: AudioContext, t: number, base: number, volume: number) {
  const parciais: [number, number, number][] = [[1, 1, 1.6], [2.76, 0.5, 0.9], [5.4, 0.25, 0.5], [8.93, 0.12, 0.3]];
  const saida = ctx.createGain();
  saida.gain.value = volume;
  saida.connect(ctx.destination);
  for (const [razao, amp, dur] of parciais) {
    const o = ctx.createOscillator(), g = ctx.createGain();
    o.type = "sine";
    o.frequency.value = base * razao;
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(amp, t + 0.004);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g); g.connect(saida);
    o.start(t); o.stop(t + dur + 0.05);
  }
}

/** Pedido novo: o sino de balcão da cozinha, "ding-ding". */
export function somPedido() {
  try {
    const ctx = audio(), t = ctx.currentTime + 0.02;
    batida(ctx, t, 1760, 0.35);
    batida(ctx, t + 0.32, 1760, 0.35);
  } catch {}
}

/** Garçom ou conta: campainha de duas notas descendo, "dim-dom", bem diferente do sino. */
export function somChamado() {
  try {
    const ctx = audio(), t0 = ctx.currentTime + 0.02;
    [[659.25, 0], [523.25, 0.42], [659.25, 1.1], [523.25, 1.52]].forEach(([f, d]) => {
      const o = ctx.createOscillator(), g = ctx.createGain();
      o.type = "triangle";
      o.frequency.value = f;
      const t = t0 + d;
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(0.4, t + 0.02);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.7);
      o.connect(g); g.connect(ctx.destination);
      o.start(t); o.stop(t + 0.75);
    });
  } catch {}
}
