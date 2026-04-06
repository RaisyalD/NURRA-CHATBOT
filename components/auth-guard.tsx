"use client"

import type React from "react"
import { useAuth } from "@/lib/auth"
import { useRouter } from "next/navigation"
import { useEffect, useState } from "react"

interface AuthGuardProps {
  children: React.ReactNode
  requireAuth?: boolean
}

export function AuthGuard({ children, requireAuth = true }: AuthGuardProps) {
  const { user, loading } = useAuth()
  const router = useRouter()
  const [mounted, setMounted] = useState(false)

  useEffect(() => { setMounted(true) }, [])

  useEffect(() => {
    if (mounted && !loading) {
      if (requireAuth && !user) {
        router.push("/login")
      } else if (!requireAuth && user) {
        router.push("/")
      }
    }
  }, [user, loading, requireAuth, router, mounted])

  if (!mounted || loading) {
    return <LoadingScreen />
  }

  if (requireAuth && !user) return null
  if (!requireAuth && user) return null

  return <>{children}</>
}

function LoadingScreen() {
  return (
    <div className="min-h-screen bg-background flex items-center justify-center">
      <div className="flex flex-col items-center gap-5 animate-fade-in">
        {/* Animated logo */}
        <div className="relative">
          <div className="absolute inset-0 bg-emerald-500/20 rounded-2xl rotate-6 animate-pulse" />
          <div className="relative w-16 h-16 bg-gradient-to-br from-emerald-500 to-emerald-700 rounded-2xl flex items-center justify-center shadow-lg shadow-emerald-600/20">
            <span className="text-white font-bold text-2xl">إ</span>
          </div>
        </div>

        {/* Loading dots */}
        <div className="flex items-center gap-1.5">
          <span className="w-1.5 h-1.5 rounded-full bg-emerald-600 animate-pulse-dot" style={{ animationDelay: '0ms' }} />
          <span className="w-1.5 h-1.5 rounded-full bg-emerald-600 animate-pulse-dot" style={{ animationDelay: '200ms' }} />
          <span className="w-1.5 h-1.5 rounded-full bg-emerald-600 animate-pulse-dot" style={{ animationDelay: '400ms' }} />
        </div>

        <p className="text-xs text-muted-foreground/50">Loading NURRA...</p>
      </div>
    </div>
  )
}
