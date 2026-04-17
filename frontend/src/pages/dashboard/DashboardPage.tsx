import { useNavigate } from "react-router-dom"
import { BookOpen, FlaskConical, Plus, ArrowRight } from "lucide-react"
import { useStrategies } from "../../hooks/useStrategies"
import { useBacktests } from "../../hooks/useBacktests"
import { StatusBadge } from "../../components/ui/StatusBadge"
import { Button } from "../../components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "../../components/ui/card"
import { Skeleton } from "../../components/ui/skeleton"
import { formatDate } from "../../lib/formatters"
import type { LucideIcon } from "lucide-react"

interface StatsCardProps {
  label: string
  value: string | number
  icon: LucideIcon
}

function StatsCard({ label, value, icon: Icon }: StatsCardProps) {
  return (
    <Card>
      <CardContent className="pt-6">
        <div className="flex items-center justify-between">
          <div>
            <p className="text-sm text-gray-500">{label}</p>
            <p className="text-3xl font-bold text-gray-900 mt-1">{value}</p>
          </div>
          <div className="p-3 bg-blue-50 rounded-lg">
            <Icon className="w-6 h-6 text-blue-600" />
          </div>
        </div>
      </CardContent>
    </Card>
  )
}

function RecentBacktestsList() {
  const navigate = useNavigate()
  const { data, isLoading } = useBacktests({ limit: 5 })

  if (isLoading) {
    return (
      <div className="space-y-2">
        {Array.from({ length: 3 }).map((_, i) => (
          <Skeleton key={i} className="h-12 w-full" />
        ))}
      </div>
    )
  }

  if (!data?.data.length) {
    return (
      <p className="text-sm text-gray-500 py-4">No backtests yet.</p>
    )
  }

  return (
    <div className="space-y-2">
      {data.data.map((job) => (
        <div
          key={job._id}
          className="flex items-center justify-between p-3 rounded-lg border border-gray-100 hover:bg-gray-50 cursor-pointer transition-colors"
          onClick={() => navigate(`/app/backtests/${job._id}`)}
        >
          <div className="flex items-center gap-3">
            <StatusBadge status={job.status} />
            <span className="text-sm font-medium">{job.config.symbol}</span>
            <span className="text-xs text-gray-400">{job.config.interval}</span>
          </div>
          <span className="text-xs text-gray-400">{formatDate(job.createdAt)}</span>
        </div>
      ))}
    </div>
  )
}

export function DashboardPage() {
  const navigate = useNavigate()
  const { data: strategies } = useStrategies({ limit: 1 })
  const { data: backtests } = useBacktests({ limit: 1 })

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold text-gray-900">Dashboard</h1>

      {/* Stats */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <StatsCard
          label="Total Strategies"
          value={strategies?.total ?? "—"}
          icon={BookOpen}
        />
        <StatsCard
          label="Total Backtests"
          value={backtests?.total ?? "—"}
          icon={FlaskConical}
        />
      </div>

      {/* Quick actions */}
      <Card>
        <CardHeader>
          <CardTitle>Quick Actions</CardTitle>
        </CardHeader>
        <CardContent className="flex flex-wrap gap-3">
          <Button onClick={() => navigate("/app/strategies/new")}>
            <Plus className="w-4 h-4" />
            New Strategy
          </Button>
          <Button variant="outline" onClick={() => navigate("/app/strategies")}>
            <ArrowRight className="w-4 h-4" />
            View Strategies
          </Button>
          <Button variant="outline" onClick={() => navigate("/app/llm-generator")}>
            Generate with AI
          </Button>
        </CardContent>
      </Card>

      {/* Recent backtests */}
      <Card>
        <CardHeader className="flex flex-row items-center justify-between">
          <CardTitle>Recent Backtests</CardTitle>
          <Button
            variant="ghost"
            size="sm"
            onClick={() => navigate("/app/backtests")}
          >
            View all
          </Button>
        </CardHeader>
        <CardContent>
          <RecentBacktestsList />
        </CardContent>
      </Card>
    </div>
  )
}
