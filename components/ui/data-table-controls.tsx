'use client'

import React, { useState, useMemo, useEffect } from 'react'
import { ArrowUpDown, ArrowUp, ArrowDown, ChevronLeft, ChevronRight } from 'lucide-react'

export type SortDirection = 'asc' | 'desc'

export function useTableSort<T extends Record<string, any>>(
  items: T[],
  getValue?: (item: T, key: string) => string | number | Date | null | undefined,
  defaultKey?: string,
  defaultDir: SortDirection = 'asc'
) {
  const [sortKey, setSortKey] = useState<string | null>(defaultKey ?? null)
  const [sortDir, setSortDir] = useState<SortDirection>(defaultDir)

  const toggleSort = (key: string) => {
    if (sortKey === key) {
      setSortDir((prev) => (prev === 'asc' ? 'desc' : 'asc'))
    } else {
      setSortKey(key)
      setSortDir('asc')
    }
  }

  const sortedItems = useMemo(() => {
    if (!sortKey) return items
    const copy = [...items]
    copy.sort((a, b) => {
      const va = getValue ? getValue(a, sortKey) : a[sortKey]
      const vb = getValue ? getValue(b, sortKey) : b[sortKey]
      const na = va instanceof Date ? va.getTime() : typeof va === 'number' ? va : Number.NaN
      const nb = vb instanceof Date ? vb.getTime() : typeof vb === 'number' ? vb : Number.NaN
      let cmp = 0
      if (!Number.isNaN(na) && !Number.isNaN(nb)) {
        cmp = na - nb
      } else {
        cmp = String(va ?? '').localeCompare(String(vb ?? ''), undefined, { numeric: true, sensitivity: 'base' })
      }
      return sortDir === 'asc' ? cmp : -cmp
    })
    return copy
  }, [items, sortKey, sortDir, getValue])

  return { sortKey, sortDir, toggleSort, sortedItems }
}

export function useTablePagination<T>(items: T[], initialPageSize = 15) {
  const [page, setPage] = useState(1)
  const [pageSize, setPageSize] = useState(initialPageSize)

  const totalPages = Math.max(1, Math.ceil(items.length / pageSize))

  useEffect(() => {
    if (page > totalPages) {
      setPage(1)
    }
  }, [page, totalPages])

  const paginatedItems = useMemo(() => {
    const start = (page - 1) * pageSize
    return items.slice(start, start + pageSize)
  }, [items, page, pageSize])

  return { page, setPage, pageSize, setPageSize, totalPages, paginatedItems }
}

export function SortableHeader({
  label,
  sortKey,
  activeKey,
  sortDir,
  onSort,
  align = 'left',
}: {
  label: string
  sortKey: string
  activeKey: string | null
  sortDir: SortDirection
  onSort: (key: string) => void
  align?: 'left' | 'right'
}) {
  const isActive = activeKey === sortKey
  return (
    <>
      {label}
      <button
        type="button"
        onClick={() => onSort(sortKey)}
        aria-label={`Sort by ${label}`}
        className={`inline-flex items-center justify-center ml-1.5 align-middle hover:text-foreground dark:hover:text-white transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring rounded p-0.5 ${
          align === 'right' ? 'ml-1' : ''
        }`}
      >
        {isActive ? (
          sortDir === 'asc' ? (
            <ArrowUp className="w-3 h-3 text-primary" />
          ) : (
            <ArrowDown className="w-3 h-3 text-primary" />
          )
        ) : (
          <ArrowUpDown className="w-3 h-3 opacity-40" />
        )}
      </button>
    </>
  )
}

export function TablePagination({
  totalItems,
  page,
  pageSize,
  onPageChange,
  onPageSizeChange,
}: {
  totalItems: number
  page: number
  pageSize: number
  onPageChange: (page: number) => void
  onPageSizeChange?: (size: number) => void
}) {
  if (totalItems === 0) return null
  const totalPages = Math.max(1, Math.ceil(totalItems / pageSize))
  const start = (page - 1) * pageSize + 1
  const end = Math.min(totalItems, page * pageSize)

  return (
    <div className="px-4 py-3 border-t border-border dark:border-[#1E2227] bg-muted/20 dark:bg-[#141619] flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs font-mono text-muted-foreground dark:text-zinc-400">
      <div>
        Showing <span className="font-semibold text-foreground dark:text-white">{start}–{end}</span> of{' '}
        <span className="font-semibold text-foreground dark:text-white">{totalItems}</span>
      </div>
      <div className="flex items-center gap-2">
        {onPageSizeChange && (
          <select
            aria-label="Rows per page"
            value={pageSize}
            onChange={(e) => {
              onPageSizeChange(Number(e.target.value))
              onPageChange(1)
            }}
            className="h-8 px-2 rounded-md bg-background dark:bg-[#181A1D] border border-border dark:border-[#2B3037] text-xs font-mono text-foreground dark:text-zinc-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            {[10, 15, 25, 50].map((size) => (
              <option key={size} value={size}>
                {size} / page
              </option>
            ))}
          </select>
        )}
        <div className="flex items-center gap-1">
          <button
            type="button"
            disabled={page <= 1}
            onClick={() => onPageChange(Math.max(1, page - 1))}
            aria-label="Previous page"
            className="h-8 px-2.5 rounded-md border border-border dark:border-[#2B3037] bg-background dark:bg-[#181A1D] hover:bg-muted disabled:opacity-40 disabled:pointer-events-none inline-flex items-center gap-1 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            <ChevronLeft className="w-3.5 h-3.5" />
            <span>Prev</span>
          </button>
          <span className="px-2">
            {page} / {totalPages}
          </span>
          <button
            type="button"
            disabled={page >= totalPages}
            onClick={() => onPageChange(Math.min(totalPages, page + 1))}
            aria-label="Next page"
            className="h-8 px-2.5 rounded-md border border-border dark:border-[#2B3037] bg-background dark:bg-[#181A1D] hover:bg-muted disabled:opacity-40 disabled:pointer-events-none inline-flex items-center gap-1 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            <span>Next</span>
            <ChevronRight className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>
    </div>
  )
}
