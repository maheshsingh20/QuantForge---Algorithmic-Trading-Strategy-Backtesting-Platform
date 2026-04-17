import { useState, useMemo } from "react"
import { useVirtualizer } from "@tanstack/react-virtual"
import { useRef } from "react"
import { ArrowUpDown } from "lucide-react"
import type { Trade } from "../../types"
import { formatDate, formatCurrency, formatPct } from "../../lib/formatters"
import { cn } from "../../lib/utils"

interface TradesListProps {
  trades: Trade[]
  pageSize?: number
}

type SortKey = "entryTime" | "side" | "entryPrice" | "exitPrice" | "pnl" | "pnlPct"
type SortDir = "asc" | "desc"

const VIRTUAL_THRESHOLD = 100

export function TradesList({ trades, pageSize = 20 }: TradesListProps) {
  const [sortKey, setSortKey] = useState<SortKey>("entryTime")
  const [sortDir, setSortDir] = useState<SortDir>("desc")
  const [page, setPage] = useState(1)

  const sorted = useMemo(() => {
    return [...trades].sort((a, b) => {
      let cmp = 0
      if (sortKey === "entryTime") {
        cmp = new Date(a.entryTime).getTime() - new Date(b.entryTime).getTime()
      } else if (sortKey === "side") {
        cmp = a.side.localeCompare(b.side)
      } else {
        cmp = (a[sortKey] as number) - (b[sortKey] as number)
      }
      return sortDir === "asc" ? cmp : -cmp
    })
  }, [trades, sortKey, sortDir])

  const handleSort = (key: SortKey) => {
    if (key === sortKey) {
      setSortDir((d) => (d === "asc" ? "desc" : "asc"))
    } else {
      setSortKey(key)
      setSortDir("desc")
    }
    setPage(1)
  }

  const useVirtual = sorted.length > VIRTUAL_THRESHOLD
  const parentRef = useRef<HTMLDivElement>(null)

  const rowVirtualizer = useVirtualizer({
    count: sorted.length,
    getScrollElement: () => parentRef.current,
    estimateSize: () => 44,
    enabled: useVirtual,
  })

  const columns: { key: SortKey; label: string }[] = [
    { key: "entryTime", label: "Entry Time" },
    { key: "side", label: "Side" },
    { key: "entryPrice", label: "Entry Price" },
    { key: "exitPrice", label: "Exit Price" },
    { key: "pnl", label: "PnL" },
    { key: "pnlPct", label: "PnL %" },
  ]

  const renderRow = (trade: Trade, index: number) => (
    <tr key={index} className="border-b border-gray-100 hover:bg-gray-50">
      <td className="px-4 py-2.5 text-sm text-gray-600">{formatDate(trade.entryTime)}</td>
      <td className="px-4 py-2.5">
        <span
          className={cn(
            "text-xs font-semibold px-2 py-0.5 rounded-full",
            trade.side === "long"
              ? "bg-green-100 text-green-700"
              : "bg-red-100 text-red-700"
          )}
        >
          {trade.side.toUpperCase()}
        </span>
      </td>
      <td className="px-4 py-2.5 text-sm">{formatCurrency(trade.entryPrice)}</td>
      <td className="px-4 py-2.5 text-sm">{formatCurrency(trade.exitPrice)}</td>
      <td
        className={cn(
          "px-4 py-2.5 text-sm font-medium",
          trade.pnl >= 0 ? "text-green-600" : "text-red-600"
        )}
      >
        {trade.pnl >= 0 ? "+" : ""}{formatCurrency(trade.pnl)}
      </td>
      <td
        className={cn(
          "px-4 py-2.5 text-sm font-medium",
          trade.pnlPct >= 0 ? "text-green-600" : "text-red-600"
        )}
      >
        {trade.pnlPct >= 0 ? "+" : ""}{formatPct(trade.pnlPct)}
      </td>
    </tr>
  )

  if (useVirtual) {
    return (
      <div>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-gray-200">
                {columns.map(({ key, label }) => (
                  <th
                    key={key}
                    className="px-4 py-2.5 text-left text-xs font-medium text-gray-500 cursor-pointer hover:text-gray-900"
                    onClick={() => handleSort(key)}
                  >
                    <span className="flex items-center gap-1">
                      {label}
                      <ArrowUpDown className="w-3 h-3" />
                    </span>
                  </th>
                ))}
              </tr>
            </thead>
          </table>
        </div>
        <div ref={parentRef} className="overflow-auto max-h-[500px]">
          <div style={{ height: `${rowVirtualizer.getTotalSize()}px`, position: "relative" }}>
            {rowVirtualizer.getVirtualItems().map((virtualRow) => (
              <div
                key={virtualRow.index}
                style={{
                  position: "absolute",
                  top: 0,
                  left: 0,
                  width: "100%",
                  transform: `translateY(${virtualRow.start}px)`,
                }}
              >
                <table className="w-full">
                  <tbody>
                    {renderRow(sorted[virtualRow.index], virtualRow.index)}
                  </tbody>
                </table>
              </div>
            ))}
          </div>
        </div>
        <p className="text-xs text-gray-500 mt-2 px-4">
          {sorted.length} trades total
        </p>
      </div>
    )
  }

  // Paginated view for smaller datasets
  const totalPages = Math.ceil(sorted.length / pageSize)
  const paginated = sorted.slice((page - 1) * pageSize, page * pageSize)

  return (
    <div className="space-y-3">
      <div className="overflow-x-auto">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b border-gray-200">
              {columns.map(({ key, label }) => (
                <th
                  key={key}
                  className="px-4 py-2.5 text-left text-xs font-medium text-gray-500 cursor-pointer hover:text-gray-900"
                  onClick={() => handleSort(key)}
                >
                  <span className="flex items-center gap-1">
                    {label}
                    <ArrowUpDown className="w-3 h-3" />
                  </span>
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {paginated.map((trade, i) => renderRow(trade, i))}
          </tbody>
        </table>
      </div>

      {totalPages > 1 && (
        <div className="flex items-center justify-between px-4">
          <p className="text-xs text-gray-500">
            {sorted.length} trades · Page {page} of {totalPages}
          </p>
          <div className="flex gap-2">
            <button
              className="text-xs px-2 py-1 border rounded disabled:opacity-40"
              disabled={page <= 1}
              onClick={() => setPage((p) => p - 1)}
            >
              Prev
            </button>
            <button
              className="text-xs px-2 py-1 border rounded disabled:opacity-40"
              disabled={page >= totalPages}
              onClick={() => setPage((p) => p + 1)}
            >
              Next
            </button>
          </div>
        </div>
      )}
    </div>
  )
}
