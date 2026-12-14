import React from 'react';
import { ChevronLeftIcon, ChevronRightIcon } from './Icons.js';

export interface PaginationProps {
  page: number;
  totalPages: number;
  onPageChange: (nextPage: number) => void;
}

export const Pagination: React.FC<PaginationProps> = ({
  page,
  totalPages,
  onPageChange,
}) => {
  if (totalPages <= 1) return null;

  const pages: Array<number | 'ellipsis'> = [];
  for (let p = 1; p <= totalPages; p++) {
    const nearCurrent = Math.abs(p - page) <= 1;
    const isEdge = p === 1 || p === totalPages;
    if (nearCurrent || isEdge) {
      pages.push(p);
    } else if (pages[pages.length - 1] !== 'ellipsis') {
      pages.push('ellipsis');
    }
  }

  return (
    <nav className="pagination" aria-label="Navigasi halaman">
      <button
        type="button"
        className="pagination-btn"
        onClick={() => onPageChange(page - 1)}
        disabled={page <= 1}
        aria-label="Halaman sebelumnya"
      >
        <ChevronLeftIcon size={16} />
      </button>

      {pages.map((item, idx) =>
        item === 'ellipsis' ? (
          <span key={`el-${idx}`} style={{ padding: '0 4px', color: 'var(--muted)' }}>
            ...
          </span>
        ) : (
          <button
            key={item}
            type="button"
            className={`pagination-btn ${item === page ? 'is-active' : ''}`.trim()}
            onClick={() => onPageChange(item)}
            aria-current={item === page ? 'page' : undefined}
          >
            {item}
          </button>
        )
      )}

      <button
        type="button"
        className="pagination-btn"
        onClick={() => onPageChange(page + 1)}
        disabled={page >= totalPages}
        aria-label="Halaman berikutnya"
      >
        <ChevronRightIcon size={16} />
      </button>
    </nav>
  );
};
