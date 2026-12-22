import { Search } from "lucide-react";
export const Busca = ({ valor, onChange, dica }: { valor: string; onChange: (v: string) => void; dica: string }) => (
  <label className="flex min-w-[240px] flex-1 items-center gap-2 rounded-[12px] bg-white px-4 py-3">
    <Search className="size-4 text-tinta-2" />
    <input type="search" aria-label={dica} value={valor} onChange={(e) => onChange(e.target.value)} placeholder={dica} className="w-full bg-transparent outline-none" />
  </label>
);
