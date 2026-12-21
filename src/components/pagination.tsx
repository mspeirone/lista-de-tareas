"use client";

import { useId } from "react";
import { ChevronLeftIcon, ChevronRightIcon } from "@/components/icons";

/** Tareas por página; "all" muestra la lista entera. */
export type PageSize = number | "all";

export const PAGE_SIZES: PageSize[] = [5, 10, 15, 20, 25, 30, "all"];

type Props = {
  page: number;
  pageCount: number;
  pageSize: PageSize;
  onPageChange: (page: number) => void;
  onPageSizeChange: (pageSize: PageSize) => void;
};

/**
 * Navegación entre páginas y cantidad de tareas por página. Los botones en los
 * extremos quedan con aria-disabled y no con disabled, para que el foco no se
 * pierda al llegar.
 */
export function Pagination({ page, pageCount, pageSize, onPageChange, onPageSizeChange }: Props) {
  const sizeId = useId();
  const pageId = useId();
  const isFirst = page <= 1;
  const isLast = page >= pageCount;

  return (
    <nav className="pagination" aria-label="Páginas de la lista">
      <div className="pagination-field">
        <label htmlFor={sizeId}>Mostrar</label>
        <select
          id={sizeId}
          className="select-input"
          value={String(pageSize)}
          onChange={(event) => {
            const value = event.target.value;
            onPageSizeChange(value === "all" ? "all" : Number(value));
          }}
        >
          {PAGE_SIZES.map((size) => (
            <option key={size} value={String(size)}>
              {size === "all" ? "Todas" : size}
            </option>
          ))}
        </select>
      </div>

      {pageCount > 1 && (
        <div className="pagination-pages">
          <button
            className="button button-link button-icon"
            type="button"
            title="Página anterior"
            aria-label="Página anterior"
            aria-disabled={isFirst}
            onClick={() => !isFirst && onPageChange(page - 1)}
          >
            <ChevronLeftIcon />
          </button>
          <div className="pagination-field">
            <label htmlFor={pageId}>Página</label>
            <select
              id={pageId}
              className="select-input"
              value={page}
              onChange={(event) => onPageChange(Number(event.target.value))}
            >
              {Array.from({ length: pageCount }, (_, index) => (
                <option key={index + 1} value={index + 1}>
                  {index + 1}
                </option>
              ))}
            </select>
            <span>de {pageCount}</span>
          </div>
          <button
            className="button button-link button-icon"
            type="button"
            title="Página siguiente"
            aria-label="Página siguiente"
            aria-disabled={isLast}
            onClick={() => !isLast && onPageChange(page + 1)}
          >
            <ChevronRightIcon />
          </button>
        </div>
      )}
    </nav>
  );
}
