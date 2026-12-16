"use client";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { useState } from "react";

export function usePagination<T>(list: T[], perPage = 10) {
  const [wanted, setPage] = useState(1);
  const pages = Math.max(1, Math.ceil(list.length / perPage));
  const page = Math.min(wanted, pages);
  const items = list.slice((page - 1) * perPage, page * perPage);
  return { items, page, pages, setPage, total: list.length };
}

export function Pagination({ page, pages, setPage, total }: { page: number; pages: number; setPage: (p: number) => void; total: number }) {
  if (pages <= 1) return null;
  return (
    <div className="mt-4 flex items-center justify-between text-base text-tinta-2">
      <span>{total} no total</span>
      <div className="flex items-center gap-2">
        <button aria-label="Página anterior" disabled={page === 1} onClick={() => setPage(page - 1)}
          className="rounded-[12px] bg-white p-2.5 text-tinta transition hover:bg-loucca-2 active:scale-90 disabled:opacity-40"><ChevronLeft className="size-4" /></button>
        <span className="preco font-bold text-tinta">{page} / {pages}</span>
        <button aria-label="Próxima página" disabled={page === pages} onClick={() => setPage(page + 1)}
          className="rounded-[12px] bg-white p-2.5 text-tinta transition hover:bg-loucca-2 active:scale-90 disabled:opacity-40"><ChevronRight className="size-4" /></button>
      </div>
    </div>
  );
}
