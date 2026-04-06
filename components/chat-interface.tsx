"use client"

import type React from "react"
import { useState, useEffect, useRef } from "react"
import { Send, ThumbsUp, ThumbsDown, Brain, Search, BookOpen, Sparkles, MessageCircle } from "lucide-react"
import { useI18n } from "@/lib/i18n"
import { useChatStore } from "@/lib/chat-store"
import { useAuth } from "@/lib/auth"
import { MarkdownText } from "@/components/markdown-text"

const getUserInitials = (fullName: string): string => {
  if (!fullName) return "U"
  const words = fullName.trim().split(" ")
  if (words.length === 1) return words[0].charAt(0).toUpperCase()
  return (words[0].charAt(0) + words[words.length - 1].charAt(0)).toUpperCase()
}

export function ChatInterface() {
  const { t, language } = useI18n()
  const { user } = useAuth()
  const userId = user?.id || "guest"

  const [input, setInput] = useState("")
  const [isLoading, setIsLoading] = useState(false)
  const [thinkingIndex, setThinkingIndex] = useState(0)
  const scrollAreaRef = useRef<HTMLDivElement>(null)
  const textareaRef = useRef<HTMLTextAreaElement>(null)

  const store = useChatStore()
  const activeSession = store.getActiveSession(userId)
  const activeSessionId = activeSession?.id || null
  const messages = activeSession?.messages || []

  useEffect(() => {
    if (!activeSessionId && !activeSession) {
      const userSessions = store.sessionsByUser[userId] || []
      if (userSessions.length === 0) {
        store.createSession(userId)
      } else {
        store.setActiveSession(userId, userSessions[0].id)
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeSessionId, activeSession, userId])

  useEffect(() => {
    if (scrollAreaRef.current) {
      scrollAreaRef.current.scrollTop = scrollAreaRef.current.scrollHeight
    }
  }, [messages])

  const thinkingSteps = [
    { icon: Brain, label: t('thinking.analyze'), detail: t('thinking.analyzeDetail') },
    { icon: Search, label: t('thinking.search'), detail: t('thinking.searchDetail') },
    { icon: BookOpen, label: t('thinking.summarize'), detail: t('thinking.summarizeDetail') },
  ] as const

  useEffect(() => {
    if (!isLoading) {
      setThinkingIndex(0)
      return
    }
    let cancelled = false
    const interval = setInterval(() => {
      if (cancelled) return
      setThinkingIndex((i) => (i + 1) % thinkingSteps.length)
    }, 1200)
    return () => { cancelled = true; clearInterval(interval) }
  }, [isLoading])

  // Auto-resize textarea
  useEffect(() => {
    const ta = textareaRef.current
    if (ta) {
      ta.style.height = 'auto'
      ta.style.height = Math.min(ta.scrollHeight, 160) + 'px'
    }
  }, [input])

  const handleSend = async () => {
    if (!input.trim() || !activeSessionId) return

    const userMessageContent = input.trim()
    setInput("")
    setIsLoading(true)

    store.addMessageRemote(userId, activeSessionId, {
      role: "user",
      content: userMessageContent,
    })

    try {
      const response = await fetch("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          messages: [
            ...messages.map((msg) => ({ role: msg.role, content: msg.content })),
            { role: "user" as const, content: userMessageContent },
          ],
        }),
      })

      if (!response.ok) {
        try {
          const errJson = await response.json()
          throw new Error(errJson?.error || errJson?.details || "Failed to get response")
        } catch {
          throw new Error("Failed to get response")
        }
      }

      const contentType = response.headers.get("Content-Type") || ""

      if (contentType.includes("application/json")) {
        const data = await response.json()
        const assistantMessage = data?.content || data?.message || ""
        if (assistantMessage) {
          store.addMessageRemote(userId, activeSessionId, {
            role: "assistant",
            content: assistantMessage,
          })
        }
        setIsLoading(false)
        return
      }

      const reader = response.body?.getReader()
      if (!reader) throw new Error("No response body")

      // Create an empty assistant message first, then stream into it
      store.addMessageRemote(userId, activeSessionId, {
        role: "assistant",
        content: "",
      })
      setIsLoading(false) // Hide thinking indicator, show the growing message

      const decoder = new TextDecoder()
      let hasContent = false

      while (true) {
        const { done, value } = await reader.read()
        if (done) break

        const chunk = decoder.decode(value)
        const lines = chunk.split("\n")
        let textChunk = ""

        for (const line of lines) {
          if (line.startsWith("data: ")) {
            const data = line.slice(6)
            if (data === "[DONE]") break
            try {
              const parsed = JSON.parse(data)
              if (parsed.type === "text-delta" && parsed.textDelta) {
                textChunk += parsed.textDelta
              }
            } catch { /* not JSON */ }
          }
        }

        // Fallback: treat as raw text if no SSE parsed
        if (!textChunk && chunk) textChunk = chunk

        if (textChunk) {
          hasContent = true
          store.appendToLastMessage(userId, activeSessionId, textChunk)
        }
      }

      // If stream produced nothing, replace with error
      if (!hasContent) {
        store.appendToLastMessage(userId, activeSessionId, t('error.generic'))
      }
    } catch (error: unknown) {
      console.error("Error sending message:", error)
      store.addMessageRemote(userId, activeSessionId, {
        role: "assistant",
        content: t('error.generic'),
      })
    } finally {
      setIsLoading(false)
    }
  }

  const handleKeyPress = (e: React.KeyboardEvent) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault()
      handleSend()
    }
  }

  const handleFeedback = (messageId: string, feedback: "thumbs_up" | "thumbs_down" | null) => {
    if (!activeSessionId) return
    store.updateMessageFeedback(userId, activeSessionId, messageId, feedback)
  }

  // Welcome / empty state
  if (!activeSession) {
    return (
      <div className="h-full w-full flex items-center justify-center bg-background">
        <div className="text-center px-6 animate-fade-in">
          <div className="relative mx-auto mb-6 w-20 h-20">
            <div className="absolute inset-0 bg-emerald-500/20 rounded-2xl rotate-6" />
            <div className="relative w-20 h-20 bg-gradient-to-br from-emerald-500 to-emerald-700 rounded-2xl flex items-center justify-center shadow-lg">
              <span className="text-white font-bold text-3xl">إ</span>
            </div>
          </div>
          <h2 className="text-2xl font-bold mb-2 bg-gradient-to-r from-emerald-600 to-emerald-400 bg-clip-text text-transparent">
            {t('chat.welcomeTitle')}
          </h2>
          <p className="text-muted-foreground max-w-sm mx-auto">{t('chat.welcomeSubtitle')}</p>
        </div>
      </div>
    )
  }

  return (
    <div className="h-full w-full flex flex-col bg-background">
      {/* Messages area */}
      <div className="flex-1 min-h-0">
        <div className="h-full overflow-y-auto scroll-smooth" ref={scrollAreaRef}>
          <div className="mx-auto max-w-3xl px-4 py-6 space-y-5">
            {/* Empty chat prompt */}
            {messages.length === 0 && !isLoading && (
              <div className="flex flex-col items-center justify-center py-16 animate-fade-in">
                <div className="relative mb-6">
                  <div className="absolute inset-0 bg-emerald-500/10 rounded-2xl rotate-6" />
                  <div className="relative w-16 h-16 bg-gradient-to-br from-emerald-500 to-emerald-700 rounded-2xl flex items-center justify-center shadow-md">
                    <Sparkles className="h-7 w-7 text-white" />
                  </div>
                </div>
                <h3 className="text-lg font-semibold mb-1">{t('chat.welcomeTitle')}</h3>
                <p className="text-sm text-muted-foreground text-center max-w-xs">
                  {t('chat.welcomeSubtitle')}
                </p>

                {/* Quick suggestions */}
                <div className="mt-6 flex flex-wrap gap-2 justify-center max-w-md">
                  {[
                    "Apa hukum sholat tahajjud?",
                    "Bacaan doa sebelum tidur",
                    "Rukun Islam",
                  ].map((suggestion) => (
                    <button
                      key={suggestion}
                      onClick={() => { setInput(suggestion) }}
                      className="px-3 py-1.5 text-xs rounded-full border border-border bg-card hover:bg-accent hover:border-emerald-500/30 text-muted-foreground hover:text-foreground transition-all duration-200"
                    >
                      {suggestion}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {/* Messages */}
            {messages.map((message, idx) => (
              <div
                key={message.id}
                className={`flex gap-3 animate-message-in ${message.role === "user" ? "justify-end" : "justify-start"}`}
                style={{ animationDelay: `${Math.min(idx * 0.05, 0.3)}s` }}
              >
                {/* Assistant avatar */}
                {message.role === "assistant" && (
                  <div className="w-8 h-8 bg-gradient-to-br from-emerald-500 to-emerald-700 rounded-xl flex items-center justify-center flex-shrink-0 shadow-sm">
                    <span className="text-white font-bold text-xs">إ</span>
                  </div>
                )}

                {/* Message bubble */}
                <div
                  className={`max-w-[80%] rounded-2xl px-4 py-3 ${
                    message.role === "user"
                      ? "bg-gradient-to-br from-emerald-600 to-emerald-700 text-white shadow-md shadow-emerald-600/10"
                      : "bg-card border border-border shadow-sm"
                  }`}
                >
                  <MarkdownText>{message.content}</MarkdownText>

                  {/* Footer */}
                  <div className="flex items-center justify-between mt-2 gap-3">
                    <p className={`text-[10px] ${message.role === "user" ? "text-emerald-200/70" : "text-muted-foreground/60"}`}>
                      {new Date(message.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                    </p>

                    {message.role === "assistant" && (
                      <div className="flex items-center gap-0.5">
                        <button
                          className={`p-1 rounded-md transition-colors ${
                            message.feedback === "thumbs_up"
                              ? "text-emerald-600"
                              : "text-muted-foreground/40 hover:text-emerald-600"
                          }`}
                          onClick={() => handleFeedback(message.id, message.feedback === "thumbs_up" ? null : "thumbs_up")}
                        >
                          <ThumbsUp className="h-3 w-3" />
                        </button>
                        <button
                          className={`p-1 rounded-md transition-colors ${
                            message.feedback === "thumbs_down"
                              ? "text-red-500"
                              : "text-muted-foreground/40 hover:text-red-500"
                          }`}
                          onClick={() => handleFeedback(message.id, message.feedback === "thumbs_down" ? null : "thumbs_down")}
                        >
                          <ThumbsDown className="h-3 w-3" />
                        </button>
                      </div>
                    )}
                  </div>
                </div>

                {/* User avatar */}
                {message.role === "user" && (
                  <div className="w-8 h-8 bg-gradient-to-br from-slate-600 to-slate-800 dark:from-slate-500 dark:to-slate-700 rounded-xl flex items-center justify-center flex-shrink-0 shadow-sm">
                    <span className="text-white font-semibold text-xs">{getUserInitials(user?.fullName || "")}</span>
                  </div>
                )}
              </div>
            ))}

            {/* Thinking indicator */}
            {isLoading && (
              <div className="flex gap-3 justify-start animate-fade-in">
                <div className="w-8 h-8 bg-gradient-to-br from-emerald-500 to-emerald-700 rounded-xl flex items-center justify-center flex-shrink-0 shadow-sm">
                  <span className="text-white font-bold text-xs">إ</span>
                </div>

                <div className="bg-card border border-border rounded-2xl px-4 py-3 shadow-sm max-w-[80%]">
                  {/* Thinking chips */}
                  <div className="flex flex-wrap items-center gap-2 text-[13px]">
                    {thinkingSteps.map((step, idx) => {
                      const Icon = step.icon
                      const isActive = idx === thinkingIndex
                      const isDone = idx < thinkingIndex
                      return (
                        <span
                          key={step.label}
                          className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full border transition-all duration-300 ${
                            isDone
                              ? 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border-emerald-500/20'
                              : isActive
                                ? 'bg-emerald-500/5 text-foreground border-emerald-500/30 animate-shimmer'
                                : 'bg-muted/50 text-muted-foreground/50 border-transparent'
                          }`}
                        >
                          <Icon className="h-3.5 w-3.5" />
                          <span className="whitespace-nowrap">{step.label}</span>
                        </span>
                      )
                    })}
                  </div>

                  <p className="mt-2 text-xs text-muted-foreground">{thinkingSteps[thinkingIndex].detail}</p>

                  {/* Progress bar */}
                  <div className="mt-3 h-1 w-full bg-muted rounded-full overflow-hidden">
                    <div
                      className="h-full rounded-full bg-gradient-to-r from-emerald-400 to-emerald-600 transition-all duration-700 ease-out"
                      style={{ width: `${((thinkingIndex + 1) / thinkingSteps.length) * 100}%` }}
                    />
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Input area — floating card style */}
      <div className="p-3 pb-4 md:px-6">
        <div className="mx-auto max-w-3xl">
          <div className="flex items-end gap-2 bg-card border border-border rounded-2xl px-3 py-2 shadow-lg shadow-black/[0.03] dark:shadow-black/20 focus-within:border-emerald-500/40 focus-within:shadow-emerald-500/5 transition-all duration-200">
            <textarea
              ref={textareaRef}
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={handleKeyPress}
              placeholder={t('chat.placeholder')}
              rows={1}
              className="flex-1 bg-transparent border-0 outline-none resize-none text-sm placeholder:text-muted-foreground/50 py-2 px-1 max-h-40"
              disabled={isLoading}
            />
            <button
              onClick={handleSend}
              disabled={!input.trim() || isLoading || !activeSessionId}
              className="flex-shrink-0 w-9 h-9 rounded-xl bg-gradient-to-br from-emerald-500 to-emerald-700 text-white flex items-center justify-center disabled:opacity-30 disabled:cursor-not-allowed hover:shadow-md hover:shadow-emerald-500/20 active:scale-95 transition-all duration-200"
            >
              <Send className="h-4 w-4" />
            </button>
          </div>
          <p className="text-[10px] text-muted-foreground/50 mt-1.5 text-center">
            {t('chat.footerNote')}
          </p>
        </div>
      </div>
    </div>
  )
}
