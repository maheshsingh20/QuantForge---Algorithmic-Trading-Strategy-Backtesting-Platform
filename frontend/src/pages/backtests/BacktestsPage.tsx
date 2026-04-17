import { useState } from "react"
import { useNavigate } from "react-router-dom"
import { useBacktests, useCancelBacktest } from "../../hooks/useBacktests"
import { StatusBadge } from "../../components/ui/StatusBadge"
import { Button } from "../../components/ui/button"
import { Skeleton } from "../../components/ui/skeleton"
import { formatDate } from "../../lib/formatters"
import type { BacktestJob } from "../../types"

function BacktestRow({
  job,
  onCancel,
}: {
  job: BacktestJob
  onCancel: (id: string) => void
}) {
  const navigate = useNavigate()

  return (
    <tr className="border-b border-gray-100 hover:bg-gray-50">
      <td className="px-4 py-3 text-sm font-mono text-gray-500">
        {job._id.slice(-8)}
      </td>
      <td className="px-4 py-3 text-sm">{job.config.symbol}</td>
      <td className="px-4 py-3 text-sm">{job.config.interval}</td>
      <td className="px-4 py-3">
        <StatusBadge status={job.status} />
      </td>
      <td className="px-4 py-3 text-sm text-gray-500">
        {formatDate(job.createdAt)}
      </td>
      <td className="px-4 py-3">
        <div className="flex gap-2">
          <Button
            size="sm"
            variant="outline"
            onClick={() => navigate(`/app/backtests/${job._id}`)}
          >
            View
          </Button>
          {(job.status === "pending" || job.status === "running") && (
            <Button
              size="sm"
              variant="destructive"
              onClick={() => onCancel(job._id)}
            >
              Cancel
            </Button>
          )}
        </div>
      </td>
    </tr>
  )
}

export function BacktestsPage() {
  const [page, setPage] = useState(1)
  const { data, isLoading } = useBacktests({ page, limit: 20 })
  const { mutate: cancelBacktest } = useCancelBacktest()

  const handleCancel = (id: string) => {
    if (confirm("Cancel this backtest?")) cancelBacktest(id)
  }

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold text-gray-900">Backtests</h1>

      {isLoading ? (
        <div className="space-y-2">
          {Array.from({ length: 5 }).map((_, i) => (
            <Skeleton key={i} className="h-12 w-full" />
          ))}
        </div>
      ) : data?.data.length === 0 ? (
        <div className="text-center py-16 text-gray-500">
          No backtests yet. Run one from a strategy page.
        </div>
      ) : (
        <div className="overflow-x-auto rounded-lg border border-gray-200">
          <table className="w-full text-sm">
            <thead className="bg-gray-50">
              <tr>
                {["ID", "Symbol", "Interval", "Status", "Created", "Actions"].map(
                  (h) => (
                    <th
                      key={h}
                      className="px-4 py-3 text-left text-xs font-medium text-gray-500"
                    >
                      {h}
                    </th>
                  )
                )}
              </tr>
            </thead>
            <tbody>
              {data?.data.map((job) => (
                <BacktestRow key={job._id} job={job} onCancel={handleCancel} />
              ))}
            </tbody>
          </table>
        </div>
      )}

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
