/** "há 5 min", "há 2 h": quanto tempo faz. */
export function minutesAgo(iso: string) {
  const m = Math.floor((Date.now() - Date.parse(iso)) / 60000);
  if (m < 1) return "agora";
  if (m < 60) return `há ${m} min`;
  const h = Math.floor(m / 60), resto = m % 60;
  return h >= 24 ? `há ${Math.floor(h / 24)} d` : resto && h < 3 ? `há ${h} h ${resto} min` : `há ${h} h`;
}
