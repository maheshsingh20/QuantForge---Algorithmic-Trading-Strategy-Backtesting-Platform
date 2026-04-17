import { Outlet } from "react-router-dom"
import { Navbar } from "./Navbar"
import { Sidebar } from "./Sidebar"
import { useUIStore } from "../../store/ui.store"
import { Toaster } from "../ui/toaster"

export function AppLayout() {
  const { sidebarCollapsed, setSidebarCollapsed, toggleSidebar } = useUIStore()

  return (
    <div className="flex flex-col h-screen bg-gray-50">
      <Navbar onMenuToggle={toggleSidebar} />
      <div className="flex flex-1 overflow-hidden">
        <Sidebar
          collapsed={sidebarCollapsed}
          onCollapse={setSidebarCollapsed}
        />
        <main className="flex-1 overflow-auto p-6">
          <Outlet />
        </main>
      </div>
      <Toaster />
    </div>
  )
}
