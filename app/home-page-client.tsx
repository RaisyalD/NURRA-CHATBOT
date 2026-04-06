"use client"

import { useState, useEffect } from "react"
import { ChatInterface } from "@/components/chat-interface"
import { Sidebar } from "@/components/sidebar"
import { Header } from "@/components/header"
import { AuthGuard } from "@/components/auth-guard"
import { ClientWrapper } from "@/components/client-wrapper"

export function HomePageClient() {
  const [isSidebarCollapsed, setIsSidebarCollapsed] = useState(false)
  const [isMobileSidebarOpen, setIsMobileSidebarOpen] = useState(false)
  const [isMobile, setIsMobile] = useState(false)

  // Detect mobile viewport
  useEffect(() => {
    const check = () => {
      const mobile = window.innerWidth < 768
      setIsMobile(mobile)
      if (mobile) setIsSidebarCollapsed(true)
    }
    check()
    window.addEventListener("resize", check)
    return () => window.removeEventListener("resize", check)
  }, [])

  const toggleSidebar = () => {
    if (isMobile) {
      setIsMobileSidebarOpen(!isMobileSidebarOpen)
    } else {
      setIsSidebarCollapsed(!isSidebarCollapsed)
    }
  }

  return (
    <ClientWrapper>
      <AuthGuard requireAuth={true}>
        <div className="flex h-screen bg-background overflow-hidden">
          {/* Mobile sidebar overlay */}
          {isMobile && isMobileSidebarOpen && (
            <div
              className="fixed inset-0 bg-black/40 backdrop-blur-sm z-40 animate-fade-in"
              onClick={() => setIsMobileSidebarOpen(false)}
            />
          )}

          {/* Sidebar — desktop: inline, mobile: slide-over */}
          <div className={`
            ${isMobile
              ? `fixed inset-y-0 left-0 z-50 transition-transform duration-300 ease-in-out ${isMobileSidebarOpen ? 'translate-x-0' : '-translate-x-full'}`
              : 'relative flex-shrink-0'
            }
          `}>
            <Sidebar
              isCollapsed={isMobile ? false : isSidebarCollapsed}
              onToggle={toggleSidebar}
            />
          </div>

          {/* Main content */}
          <div className="flex-1 min-w-0 flex flex-col overflow-hidden">
            <Header onToggleSidebar={toggleSidebar} />
            <div className="flex-1 min-h-0">
              <ChatInterface />
            </div>
          </div>
        </div>
      </AuthGuard>
    </ClientWrapper>
  )
}
