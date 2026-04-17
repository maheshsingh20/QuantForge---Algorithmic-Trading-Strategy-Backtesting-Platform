import { useState } from "react"
import { useNavigate } from "react-router-dom"
import { Plus, Search } from "lucide-react"
import { useStrategies, useDeleteStrategy } from "../../hooks/useStrategies"
import { StatusBadge } from "../../components/ui/StatusBadge"
import { Button } from "../../components/ui/button"
import { Input } from "../../components/ui/input"
import { Card, CardContent, CardHeader, CardTitle } from "../../components/ui/card"
import { Skeleton } from "../../components/ui/skeleton"
import type { Strategy, StrategyStatus } from "../../types"
import type { StrategyQuery } from "../../api/strategy.api"

interface StrategyFilters {
  symbol?: string
  status?: StrategyStatus
  search?: string
}

function StrategyCard({
  strategy,
  onEdit,
  onDelete,
  onRunBacktest,
}: {
  strategy: Strategy
  onEdit: (id: string) => void
  onDelete: (id: string) => void
  onRunBacktest: (id: string) => void
}) {
  return (
    <Card>
      <CardHeader className="pb-2">
        <div className="flex items-start justify-between">
          <CardTitle className="text-base">{strategy.name}</CardTitle>
          <StatusBadge status={strategy.status} />
        </div>
        {strategy.description && (
          <p className="text-sm text-gray-500 mt-1">{strategy.description}</p>
        )}
      </CardHeader>
      <CardContent>
        <div className="flex items-center gap-4 text-xs text-gray-500 mb-3">
          <span>{strategy.symbol}</span>
          <span>{strategy.interval}</span>
          <span>{strategy.type}</span>
        </div>
        <div className="flex gap-2">
          <Button size="sm" variant="outline" onClick={() => onEdit(strategy._id)}>
            Edit
          </Button>
          <Button size="sm" onClick={() => onRunBacktest(strategy._id)}>
            Run Backtest
          </Button>
          <Button
            size="sm"
            variant="destructive"
            onClick={() => onDelete(strategy._id)}
          >
            Delete
          </Button>
        </div>
      </CardContent>
    </Card>
  )
}

export function StrategiesPage() {
  const navigate = useNavigate()
  const [filters, setFilters] = useState<StrategyFilters>({})
  const [page, setPage] = useState(1)

  const query: StrategyQuery = {
    page,
    limit: 12,
    symbol: filters.symbol || undefined,
    status: filters.status || undefined,
  }

  const { data, isLoading } = useStrategies(query)
  const { mutate: deleteStrategy } = useDeleteStrategy()

  const handleDelete = (id: string) => {
    if (confirm("Delete this strategy?")) deleteStrategy(id)
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold text-gray-900">Strategies</h1>
        <div className="flex gap-2">
          <Button variant="outline" onClick={() => navigate("/app/strategies/templates")}>
            Templates
          </Button>
          <Button onClick={() => navigate("/app/strategies/new")}>
            <Plus className="w-4 h-4" />
            New Strategy
          </Button>
        </div>
      </div>

      {/* Filter bar */}
      <div className="flex gap-3">
        <div className="relative flex-1 max-w-xs">
          <Search className="absolute left-2.5 top-2.5 w-4 h-4 text-gray-400" />
          <Input
            placeholder="Search strategies…"
            className="pl-8"
            value={filters.search ?? ""}
            onChange={(e) =>
              setFilters((f) => ({ ...f, search: e.target.value }))
            }
          />
        </div>
        <Input
          placeholder="Symbol (e.g. BTCUSDT)"
          className="max-w-[160px]"
          value={filters.symbol ?? ""}
          onChange={(e) =>
            setFilters((f) => ({ ...f, symbol: e.target.value || undefined }))
          }
        />
        <select
          className="h-9 rounded-md border border-gray-300 bg-white px-3 text-sm"
          value={filters.status ?? ""}
          onChange={(e) =>
            setFilters((f) => ({
              ...f,
              status: (e.target.value as StrategyStatus) || undefined,
            }))
          }
        >
          <option value="">All statuses</option>
          <option value="draft">Draft</option>
          <option value="active">Active</option>
          <option value="archived">Archived</option>
        </select>
      </div>

      {/* Strategy grid */}
      {isLoading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {Array.from({ length: 6 }).map((_, i) => (
            <Skeleton key={i} className="h-40" />
          ))}
        </div>
      ) : data?.data.length === 0 ? (
        <div className="text-center py-16 text-gray-500">
          <p>No strategies yet.</p>
          <Button
            variant="link"
            className="mt-2"
            onClick={() => navigate("/app/strategies/new")}
          >
            Create your first strategy
          </Button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {data?.data.map((strategy) => (
            <StrategyCard
              key={strategy._id}
              strategy={strategy}
              onEdit={(id) => navigate(`/app/strategies/${id}/edit`)}
              onDelete={handleDelete}
              onRunBacktest={(id) => navigate(`/app/strategies/${id}`)}
            />
          ))}
        </div>
      )}

      {/* Pagination */}
      {data && data.totalPages > 1 && (
        <div className="flex justify-center gap-2">
          <Button
            variant="outline"
            size="sm"
            disabled={page <= 1}
            onClick={() => setPage((p) => p - 1)}
          >
            Previous
          </Button>
          <span className="flex items-center text-sm text-gray-600">
            Page {page} of {data.totalPages}
          </span>
          <Button
            variant="outline"
            size="sm"
            disabled={page >= data.totalPages}
            onClick={() => setPage((p) => p + 1)}
          >
            Next
          </Button>
        </div>
      )}
    </div>
  )
}
