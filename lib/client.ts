"use client";
import { useCallback, useEffect, useRef, useState } from "react";

export async function api<T>(url: string, body?: unknown): Promise<T> {
  const res = await fetch(url, {
    method: body === undefined ? "GET" : "POST",
    headers: body === undefined ? undefined : { "Content-Type": "application/json" },
    body: body === undefined ? undefined : JSON.stringify(body),
    cache: "no-store",
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw Object.assign(new Error(data.error ?? "Falha na conexão"), { status: res.status });
  return data as T;
}

/** Busca e repete a cada `ms` (pausa com a aba escondida, volta na hora ao reaparecer). */
export function usePolling<T>(url: string, ms = 3000) {
  const [data, setData] = useState<T | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [status, setStatus] = useState<number | null>(null);
  const busy = useRef(false);

  const refresh = useCallback(async () => {
    if (busy.current) return;
    busy.current = true;
    try {
      setData(await api<T>(url));
      setError(null);
      setStatus(null);
    } catch (e) {
      setError((e as Error).message);
      setStatus((e as { status?: number }).status ?? null);
    } finally {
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
