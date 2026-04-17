import { NavLink } from "react-router-dom"
import {
  LayoutDashboard,
  BookOpen,
  FlaskConical,
  Sparkles,
  TrendingUp,
  ChevronLeft,
  ChevronRight,
  GitCompare,
  LayoutTemplate,
} from "lucide-react"
import { cn } from "../../lib/utils"

interface SidebarProps {
  collapsed: boolean
  onCollapse: (v: boolean) => void
}

const navItems = [
  { to: "/app/dashboard", icon: LayoutDashboard, label: "Dashboard" },
  { to: "/app/strategies", icon: BookOpen, label: "Strategies" },
  { to: "/app/strategies/templates", icon: LayoutTemplate, label: "Templates" },
  { to: "/app/backtests", icon: FlaskConical, label: "Backtests" },
  { to: "/app/compare", icon: GitCompare, label: "Compare" },
  { to: "/app/llm-generator", icon: Sparkles, label: "LLM Generator" },
  { to: "/app/market", icon: TrendingUp, label: "Market Data" },
]

export function Sidebar({ collapsed, onCollapse }: SidebarProps) {
  return (
    <aside
      className={cn(
        "h-full bg-gray-900 text-white flex flex-col transition-all duration-200 shrink-0",
        collapsed ? "w-14" : "w-56"
      )}
    >
      <nav className="flex-1 py-4 space-y-1 px-2">
        {navItems.map(({ to, icon: Icon, label }) => (
          <NavLink
            key={to}
            to={to}
            className={({ isActive }) =>
              cn(
                "flex items-center gap-3 px-2 py-2 rounded text-sm transition-colors",
                isActive
                  ? "bg-blue-600 text-white"
                  : "text-gray-400 hover:bg-gray-800 hover:text-white"
              )
            }
          >
            <Icon className="w-5 h-5 shrink-0" />
            {!collapsed && <span>{label}</span>}
          </NavLink>
        ))}
      </nav>

      <button
        onClick={() => onCollapse(!collapsed)}
        className="flex items-center justify-center p-3 text-gray-400 hover:text-white hover:bg-gray-800 transition-colors"
        aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
      >
        {collapsed ? (
          <ChevronRight className="w-4 h-4" />
        ) : (
          <ChevronLeft className="w-4 h-4" />
        )}
      </button>
    </aside>
  )
}
