"use client"

import { Moon, Sun, Menu, LogOut } from "lucide-react"
import { useEffect, useRef, useState } from "react"
import { useAuth } from "@/lib/auth"
import { useRouter } from "next/navigation"
import { useTheme } from "next-themes"

interface HeaderProps {
  onToggleSidebar?: () => void
}

export function Header({ onToggleSidebar }: HeaderProps) {
  const { theme, setTheme, resolvedTheme } = useTheme()
  const [mounted, setMounted] = useState(false)
  const { signOut, user } = useAuth()
  const router = useRouter()
  const logoRef = useRef<HTMLDivElement | null>(null)

  useEffect(() => { setMounted(true) }, [])

  const isDark = (resolvedTheme || theme) === "dark"

  const toggleTheme = () => {
    const newTheme = isDark ? 'light' : 'dark'

    // Try View Transitions API (smooth circular wipe)
    if (typeof document !== 'undefined' && 'startViewTransition' in document) {
      const logo = logoRef.current
      const cx = logo ? logo.getBoundingClientRect().left + logo.offsetWidth / 2 : window.innerWidth / 2
      const cy = logo ? logo.getBoundingClientRect().top + logo.offsetHeight / 2 : 0
      const maxRadius = Math.hypot(
        Math.max(cx, window.innerWidth - cx),
        Math.max(cy, window.innerHeight - cy)
      )

      // @ts-ignore – startViewTransition is not in TS lib yet
      const transition = document.startViewTransition(() => {
        setTheme(newTheme)
      })

      transition.ready.then(() => {
        document.documentElement.animate(
          {
            clipPath: [
              `circle(0px at ${cx}px ${cy}px)`,
              `circle(${maxRadius}px at ${cx}px ${cy}px)`,
            ],
          },
          {
            duration: 500,
            easing: 'ease-in-out',
            pseudoElement: '::view-transition-new(root)',
          }
        )
      })
    } else {
      // Fallback: instant switch (CSS transitions on elements handle the rest)
      setTheme(newTheme)
    }
  }

  const handleLogout = async () => {
    await signOut()
    router.push("/login")
  }

  return (
    <header className="border-b border-border bg-card/80 backdrop-blur-sm px-4 py-2.5 transition-colors duration-300">
      <div className="flex items-center justify-between">
        {/* Left */}
        <div className="flex items-center gap-2">
          <button
            onClick={onToggleSidebar}
            className="p-2 rounded-xl text-muted-foreground hover:text-foreground hover:bg-muted/60 transition-all duration-150"
          >
            <Menu className="h-[18px] w-[18px]" />
          </button>

          <div className="flex items-center gap-2.5">
            <div
              ref={logoRef}
              onClick={toggleTheme}
              role="button"
              aria-label="Toggle theme"
              tabIndex={0}
              className="w-8 h-8 rounded-xl bg-gradient-to-br from-emerald-500 to-emerald-700 flex items-center justify-center cursor-pointer select-none shadow-sm shadow-emerald-600/20 hover:shadow-md hover:shadow-emerald-600/30 active:scale-95 transition-all duration-200"
            >
              <span className="text-white font-bold text-sm">إ</span>
            </div>
            <div>
              <h1 className="font-bold text-base tracking-tight leading-none">NURRA</h1>
              <p className="text-[9px] text-muted-foreground/50 leading-none mt-0.5">Islamic AI Assistant</p>
            </div>
          </div>
        </div>

        {/* Right */}
        <div className="flex items-center gap-1.5">
          {user && (
            <span className="hidden md:inline text-xs text-muted-foreground/60 mr-2">
              {user.fullName}
            </span>
          )}

          <button
            onClick={toggleTheme}
            className="p-2 rounded-xl text-muted-foreground hover:text-foreground hover:bg-muted/60 relative overflow-hidden transition-all duration-150"
          >
            <Sun className={`h-[18px] w-[18px] absolute inset-0 m-auto transition-all duration-300 ${mounted && isDark ? "opacity-100 rotate-0" : "opacity-0 -rotate-90"}`} />
            <Moon className={`h-[18px] w-[18px] transition-all duration-300 ${mounted && !isDark ? "opacity-100 rotate-0" : "opacity-0 rotate-90"}`} />
          </button>

          <button
            onClick={handleLogout}
            className="p-2 rounded-xl text-muted-foreground hover:text-red-500 hover:bg-red-500/5 transition-all duration-150"
            title="Sign out"
          >
            <LogOut className="h-[18px] w-[18px]" />
          </button>
        </div>
      </div>
    </header>
  )
}
