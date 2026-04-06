"use client"

import type React from "react"
import { useEffect, useState } from "react"
import { ArrowLeft, Save, User, Bell, Shield, Globe, Palette, MessageSquare, Loader2, ChevronDown } from "lucide-react"
import Link from "next/link"
import { useAuth } from "@/lib/auth"
import { ClientWrapper } from "@/components/client-wrapper"
import { useI18n } from "@/lib/i18n"
import { AuthGuard } from "@/components/auth-guard"

export function SettingsPageClient() {
  const { user, signOut } = useAuth()
  const { language, setLanguage } = useI18n()
  const [settings, setSettings] = useState({
    notifications: true,
    autoSave: true,
    theme: "system",
    language: language,
    maxTokens: "1000",
    enableHistory: true,
  })
  const [isLoading, setIsLoading] = useState(false)

  const handleSaveSettings = async () => {
    setIsLoading(true)
    await new Promise(resolve => setTimeout(resolve, 1000))
    setIsLoading(false)
    localStorage.setItem('islamic-chat-settings', JSON.stringify(settings))
  }

  useEffect(() => {
    setSettings(prev => ({ ...prev, language }))
  }, [language])

  const handleSignOut = async () => { await signOut() }

  return (
    <ClientWrapper>
      <AuthGuard requireAuth={true}>
        <div className="min-h-screen bg-background">
          {/* Header */}
          <header className="border-b border-border bg-card/80 backdrop-blur-sm px-4 py-2.5 sticky top-0 z-10">
            <div className="flex items-center gap-3 max-w-3xl mx-auto">
              <Link href="/">
                <button className="p-2 rounded-xl text-muted-foreground hover:text-foreground hover:bg-muted/60 transition-all">
                  <ArrowLeft className="h-[18px] w-[18px]" />
                </button>
              </Link>
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-xl bg-gradient-to-br from-emerald-500 to-emerald-700 flex items-center justify-center shadow-sm">
                  <span className="text-white font-bold text-sm">إ</span>
                </div>
                <h1 className="font-bold text-base">Settings</h1>
              </div>
            </div>
          </header>

          <div className="max-w-3xl mx-auto p-4 md:p-6 space-y-4">
            {/* Profile */}
            <SettingsCard icon={<User className="h-4 w-4" />} title="Profile" description="Your account information">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                <SettingsInput label="Full Name" value={user?.fullName || ""} disabled />
                <SettingsInput label="Email" value={user?.email || ""} disabled />
              </div>
              <button
                onClick={handleSignOut}
                className="mt-3 px-4 py-2 rounded-xl text-sm border border-border text-muted-foreground hover:text-red-500 hover:border-red-500/30 hover:bg-red-500/5 transition-all"
              >
                Sign Out
              </button>
            </SettingsCard>

            {/* Chat Settings */}
            <SettingsCard icon={<MessageSquare className="h-4 w-4" />} title="Chat Settings" description="Configure your chat experience">
              <SettingsToggle
                label="Auto-save conversations"
                description="Automatically save your chat history"
                checked={settings.autoSave}
                onChange={(checked) => setSettings(prev => ({ ...prev, autoSave: checked }))}
              />
              <div className="border-t border-border my-3" />
              <SettingsToggle
                label="Enable chat history"
                description="Keep track of your previous conversations"
                checked={settings.enableHistory}
                onChange={(checked) => setSettings(prev => ({ ...prev, enableHistory: checked }))}
              />
              <div className="border-t border-border my-3" />
              <div className="space-y-1.5">
                <label className="text-sm font-medium">Maximum Response Length</label>
                <SettingsSelect
                  value={settings.maxTokens}
                  onChange={(value) => setSettings(prev => ({ ...prev, maxTokens: value }))}
                  options={[
                    { value: "500", label: "Short (500 tokens)" },
                    { value: "1000", label: "Medium (1000 tokens)" },
                    { value: "2000", label: "Long (2000 tokens)" },
                  ]}
                />
              </div>
            </SettingsCard>

            {/* Notifications */}
            <SettingsCard icon={<Bell className="h-4 w-4" />} title="Notifications" description="Notification preferences">
              <SettingsToggle
                label="Enable notifications"
                description="Receive notifications for new features and updates"
                checked={settings.notifications}
                onChange={(checked) => setSettings(prev => ({ ...prev, notifications: checked }))}
              />
            </SettingsCard>

            {/* Appearance */}
            <SettingsCard icon={<Palette className="h-4 w-4" />} title="Appearance" description="Look and feel">
              <div className="space-y-3">
                <div className="space-y-1.5">
                  <label className="text-sm font-medium">Theme</label>
                  <SettingsSelect
                    value={settings.theme}
                    onChange={(value) => setSettings(prev => ({ ...prev, theme: value }))}
                    options={[
                      { value: "light", label: "Light" },
                      { value: "dark", label: "Dark" },
                      { value: "system", label: "System" },
                    ]}
                  />
                </div>
                <div className="space-y-1.5">
                  <label className="text-sm font-medium">Language</label>
                  <SettingsSelect
                    value={settings.language}
                    onChange={(value) => {
                      const lang = value as typeof language
                      setSettings(prev => ({ ...prev, language: lang }))
                      setLanguage(lang)
                    }}
                    options={[
                      { value: "en", label: "English" },
                      { value: "ar", label: "العربية" },
                      { value: "id", label: "Bahasa Indonesia" },
                    ]}
                  />
                </div>
              </div>
            </SettingsCard>

            {/* Privacy */}
            <SettingsCard icon={<Shield className="h-4 w-4" />} title="Privacy & Security" description="Data and security info">
              <div className="space-y-3">
                <div>
                  <p className="text-sm font-medium mb-1">Data Usage</p>
                  <p className="text-xs text-muted-foreground leading-relaxed">
                    Your conversations are processed to provide Islamic guidance. We do not store personal information beyond what&apos;s necessary for the service.
                  </p>
                </div>
                <div className="border-t border-border pt-3">
                  <p className="text-sm font-medium mb-1">Islamic Guidelines</p>
                  <p className="text-xs text-muted-foreground leading-relaxed">
                    This AI assistant provides guidance based on authentic Islamic sources. For complex religious matters, please consult with qualified Islamic scholars.
                  </p>
                </div>
              </div>
            </SettingsCard>

            {/* Save */}
            <div className="flex justify-end pb-6">
              <button
                onClick={handleSaveSettings}
                disabled={isLoading}
                className="px-5 py-2.5 rounded-xl bg-gradient-to-r from-emerald-600 to-emerald-700 text-white text-sm font-medium hover:from-emerald-500 hover:to-emerald-600 disabled:opacity-50 active:scale-[0.98] transition-all duration-200 shadow-sm shadow-emerald-600/20 flex items-center gap-2"
              >
                {isLoading ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    Saving...
                  </>
                ) : (
                  <>
                    <Save className="h-4 w-4" />
                    Save Settings
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      </AuthGuard>
    </ClientWrapper>
  )
}

// ===== Reusable sub-components (no extra deps) =====

function SettingsCard({ icon, title, description, children }: {
  icon: React.ReactNode; title: string; description: string; children: React.ReactNode
}) {
  return (
    <div className="bg-card border border-border rounded-2xl overflow-hidden">
      <div className="px-5 py-4 border-b border-border/50">
        <div className="flex items-center gap-2 text-sm font-semibold">
          <span className="text-emerald-600 dark:text-emerald-400">{icon}</span>
          {title}
        </div>
        <p className="text-xs text-muted-foreground mt-0.5">{description}</p>
      </div>
      <div className="px-5 py-4">{children}</div>
    </div>
  )
}

function SettingsInput({ label, value, disabled }: { label: string; value: string; disabled?: boolean }) {
  return (
    <div className="space-y-1.5">
      <label className="text-sm font-medium">{label}</label>
      <input
        value={value}
        disabled={disabled}
        readOnly
        className="w-full px-3.5 py-2.5 rounded-xl border border-border bg-muted/30 text-sm text-muted-foreground"
      />
    </div>
  )
}

function SettingsToggle({ label, description, checked, onChange }: {
  label: string; description: string; checked: boolean; onChange: (v: boolean) => void
}) {
  return (
    <div className="flex items-center justify-between gap-4">
      <div>
        <p className="text-sm font-medium">{label}</p>
        <p className="text-xs text-muted-foreground">{description}</p>
      </div>
      <button
        role="switch"
        aria-checked={checked}
        onClick={() => onChange(!checked)}
        className={`relative inline-flex h-6 w-11 shrink-0 rounded-full transition-colors duration-200 ${
          checked ? 'bg-emerald-600' : 'bg-muted'
        }`}
      >
        <span className={`pointer-events-none block h-5 w-5 rounded-full bg-white shadow-sm transform transition-transform duration-200 mt-0.5 ${
          checked ? 'translate-x-[22px]' : 'translate-x-0.5'
        }`} />
      </button>
    </div>
  )
}

function SettingsSelect({ value, onChange, options }: {
  value: string; onChange: (v: string) => void; options: { value: string; label: string }[]
}) {
  return (
    <div className="relative">
      <select
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="w-full appearance-none px-3.5 py-2.5 pr-10 rounded-xl border border-border bg-background text-sm outline-none focus:border-emerald-500/40 focus:ring-2 focus:ring-emerald-500/10 transition-all cursor-pointer"
      >
        {options.map((opt) => (
          <option key={opt.value} value={opt.value}>{opt.label}</option>
        ))}
      </select>
      <ChevronDown className="absolute right-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground pointer-events-none" />
    </div>
  )
}
