"use client"

import { create } from "zustand"
import { persist } from "zustand/middleware"

export interface Message {
  id: string
  role: "user" | "assistant"
  content: string
  timestamp: Date
  feedback?: "thumbs_up" | "thumbs_down" | null
}

export interface ChatSession {
  id: string
  title: string
  messages: Message[]
  createdAt: Date
  updatedAt: Date
}

interface ChatStore {
  sessionsByUser: Record<string, ChatSession[]>
  activeSessionIdByUser: Record<string, string | null>
  archivedSessionsByUser: Record<string, ChatSession[]>

  // Session management
  createSession: (userId: string, title?: string) => string
  deleteSession: (userId: string, sessionId: string) => void
  setActiveSession: (userId: string, sessionId: string) => void
  updateSessionTitle: (userId: string, sessionId: string, title: string) => void
  archiveSession: (userId: string, sessionId: string) => void
  shareSession: (userId: string, sessionId: string) => string

  // Remote sync helpers (DB-backed)
  loadSessionsFromDb: (userId: string) => Promise<void>
  createSessionRemote: (userId: string, title?: string) => Promise<string>
  updateSessionTitleRemote: (userId: string, sessionId: string, title: string) => Promise<void>
  deleteSessionRemote: (userId: string, sessionId: string) => Promise<void>
  loadMessagesFromDb: (userId: string, sessionId: string) => Promise<void>
  syncMessagesToDb: (userId: string, sessionId: string) => Promise<void>
  ensureRemoteSession: (userId: string, sessionId: string) => Promise<string>

  // Message management
  addMessage: (userId: string, sessionId: string, message: Omit<Message, "id" | "timestamp">) => void
  addMessageRemote: (userId: string, sessionId: string, message: Omit<Message, "id" | "timestamp">) => Promise<void>
  appendToLastMessage: (userId: string, sessionId: string, chunk: string) => void
  updateMessageFeedback: (userId: string, sessionId: string, messageId: string, feedback: "thumbs_up" | "thumbs_down" | null) => void
  getActiveSession: (userId: string) => ChatSession | null
  getSessionMessages: (userId: string, sessionId: string) => Message[]
}

export const useChatStore = create<ChatStore>()(
  persist(
    (set, get) => ({
      sessionsByUser: {},
      activeSessionIdByUser: {},
      archivedSessionsByUser: {},

      createSession: (userId, title = "New Chat") => {
        const newSession: ChatSession = {
          id: Date.now().toString(),
          title,
          messages: [
            {
              id: "welcome",
              role: "assistant",
              content:
                "Bismillah! I'm NURRA, your Islamic AI assistant. I'm here to help you with questions about Islam, Quran, Hadith, and Islamic guidance. How can I assist you today?",
              timestamp: new Date(),
            },
          ],
          createdAt: new Date(),
          updatedAt: new Date(),
        }

        set((state) => {
          const userSessions = state.sessionsByUser[userId] || []
          return {
            sessionsByUser: { ...state.sessionsByUser, [userId]: [newSession, ...userSessions] },
            activeSessionIdByUser: { ...state.activeSessionIdByUser, [userId]: newSession.id },
          }
        })

        return newSession.id
      },

      async loadSessionsFromDb(userId: string) {
        const userSessions = get().sessionsByUser[userId] || []
        if (userSessions.length === 0) {
          get().createSession(userId, "New Chat")
        }
      },

      async createSessionRemote(userId: string, title?: string) {
        const newSessionId = get().createSession(userId, title)
        set((state) => ({
          activeSessionIdByUser: { ...state.activeSessionIdByUser, [userId]: newSessionId },
        }))
        return newSessionId
      },

      deleteSession: (userId, sessionId) => {
        set((state) => {
          const userSessions = state.sessionsByUser[userId] || []
          const filtered = userSessions.filter((s) => s.id !== sessionId)
          const currentActive = state.activeSessionIdByUser[userId]
          const nextActive =
            currentActive === sessionId ? (filtered.length > 0 ? filtered[0].id : null) : currentActive
          return {
            sessionsByUser: { ...state.sessionsByUser, [userId]: filtered },
            activeSessionIdByUser: { ...state.activeSessionIdByUser, [userId]: nextActive || null },
          }
        })
      },

      async deleteSessionRemote(userId, sessionId) {
        get().deleteSession(userId, sessionId)
      },

      setActiveSession: (userId, sessionId) => {
        set((state) => ({
          activeSessionIdByUser: { ...state.activeSessionIdByUser, [userId]: sessionId },
        }))
      },

      updateSessionTitle: (userId, sessionId, title) => {
        set((state) => {
          const userSessions = state.sessionsByUser[userId] || []
          return {
            sessionsByUser: {
              ...state.sessionsByUser,
              [userId]: userSessions.map((session) =>
                session.id === sessionId ? { ...session, title, updatedAt: new Date() } : session,
              ),
            },
          }
        })
      },

      async updateSessionTitleRemote(userId: string, sessionId: string, title: string) {
        get().updateSessionTitle(userId, sessionId, title)
      },

      addMessage: (userId, sessionId, messageData) => {
        const message: Message = {
          ...messageData,
          id: Date.now().toString(),
          timestamp: new Date(),
        }

        set((state) => {
          const userSessions = state.sessionsByUser[userId] || []
          return {
            sessionsByUser: {
              ...state.sessionsByUser,
              [userId]: userSessions.map((session) =>
                session.id === sessionId
                  ? {
                      ...session,
                      messages: [...session.messages, message],
                      updatedAt: new Date(),
                      title:
                        session.messages.length === 1 && messageData.role === "user"
                          ? messageData.content.slice(0, 50) + (messageData.content.length > 50 ? "..." : "")
                          : session.title,
                    }
                  : session,
              ),
            },
          }
        })
      },

      async addMessageRemote(userId: string, sessionId: string, messageData: Omit<Message, 'id' | 'timestamp'>) {
        get().addMessage(userId, sessionId, messageData)
      },

      // Append text chunk to the last message in the session (for real-time streaming)
      appendToLastMessage: (userId, sessionId, chunk) => {
        set((state) => {
          const userSessions = state.sessionsByUser[userId] || []
          return {
            sessionsByUser: {
              ...state.sessionsByUser,
              [userId]: userSessions.map((session) => {
                if (session.id !== sessionId) return session
                const msgs = [...session.messages]
                const last = msgs[msgs.length - 1]
                if (last && last.role === "assistant") {
                  msgs[msgs.length - 1] = { ...last, content: last.content + chunk }
                }
                return { ...session, messages: msgs, updatedAt: new Date() }
              }),
            },
          }
        })
      },

      async ensureRemoteSession(userId: string, sessionId: string) {
        return sessionId
      },

      async loadMessagesFromDb(_userId: string, _sessionId: string) {
        // Messages already in localStorage
      },

      async syncMessagesToDb(_userId: string, _sessionId: string) {
        // All data in localStorage
      },

      updateMessageFeedback: (userId, sessionId, messageId, feedback) => {
        set((state) => {
          const userSessions = state.sessionsByUser[userId] || []
          return {
            sessionsByUser: {
              ...state.sessionsByUser,
              [userId]: userSessions.map((session) =>
                session.id === sessionId
                  ? {
                      ...session,
                      messages: session.messages.map((message) =>
                        message.id === messageId ? { ...message, feedback } : message
                      ),
                      updatedAt: new Date(),
                    }
                  : session,
              ),
            },
          }
        })
      },

      getActiveSession: (userId) => {
        const state = get()
        const id = state.activeSessionIdByUser[userId]
        const userSessions = state.sessionsByUser[userId] || []
        return userSessions.find((s) => s.id === id) || null
      },

      getSessionMessages: (userId, sessionId) => {
        const state = get()
        const userSessions = state.sessionsByUser[userId] || []
        return userSessions.find((s) => s.id === sessionId)?.messages || []
      },

      archiveSession: (userId, sessionId) => {
        set((state) => {
          const userSessions = state.sessionsByUser[userId] || []
          const sessionToArchive = userSessions.find((s) => s.id === sessionId)

          if (!sessionToArchive) return state

          const filteredSessions = userSessions.filter((s) => s.id !== sessionId)
          const archivedSessions = state.archivedSessionsByUser[userId] || []
          const currentActive = state.activeSessionIdByUser[userId]
          const nextActive =
            currentActive === sessionId ? (filteredSessions.length > 0 ? filteredSessions[0].id : null) : currentActive

          return {
            sessionsByUser: { ...state.sessionsByUser, [userId]: filteredSessions },
            archivedSessionsByUser: {
              ...state.archivedSessionsByUser,
              [userId]: [sessionToArchive, ...archivedSessions],
            },
            activeSessionIdByUser: { ...state.activeSessionIdByUser, [userId]: nextActive || null },
          }
        })
      },

      shareSession: (userId, sessionId) => {
        const sessionData = get().sessionsByUser[userId]?.find(s => s.id === sessionId)
        if (!sessionData) return ""
        return `${window.location.origin}/shared-chat/${sessionId}`
      },
    }),
    {
      name: "islamic-chat-storage",
      partialize: (state) => ({
        sessionsByUser: state.sessionsByUser,
        activeSessionIdByUser: state.activeSessionIdByUser,
        archivedSessionsByUser: state.archivedSessionsByUser,
      }),
    },
  ),
)
