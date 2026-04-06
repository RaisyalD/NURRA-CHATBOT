"use client"

import type React from "react"
import { useState, useEffect } from "react"
import { Plus, MessageSquare, Settings, LogOut, Trash2, MoreHorizontal, Pencil, X } from "lucide-react"
import { useAuth } from "@/lib/auth"
import { useChatStore } from "@/lib/chat-store"
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger, DropdownMenuSeparator } from "@/components/ui/dropdown-menu"
import { formatDistanceToNow } from "date-fns"
import Link from "next/link"
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog"
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "@/components/ui/alert-dialog"

interface SidebarProps {
  isCollapsed?: boolean
  onToggle?: () => void
}

export function Sidebar({ isCollapsed = false, onToggle }: SidebarProps) {
  const { signOut, user } = useAuth()
  const store = useChatStore()
  const userId = user?.id || "guest"

  const [renameDialogOpen, setRenameDialogOpen] = useState(false)
  const [sessionToRename, setSessionToRename] = useState<string | null>(null)
  const [newTitle, setNewTitle] = useState("")
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false)
  const [sessionToDelete, setSessionToDelete] = useState<string | null>(null)

  const sessions = store.sessionsByUser[userId] || []
  const activeSessionId = store.activeSessionIdByUser[userId] || null

  const handleSignOut = async () => {
    try { await signOut() } catch (error) { console.error("Error signing out:", error) }
  }

  const handleNewChat = () => { store.createSessionRemote(userId) }

  useEffect(() => {
    if (sessions.length === 0 && userId && userId !== "guest") {
      store.createSession(userId, "New Chat")
    }
  }, [userId])

  const handleDeleteSession = (sessionId: string, e: React.MouseEvent) => {
    e.stopPropagation()
    setSessionToDelete(sessionId)
    setDeleteDialogOpen(true)
  }

  const confirmDeleteSession = () => {
    if (sessionToDelete) {
      store.deleteSessionRemote(userId, sessionToDelete)
      setDeleteDialogOpen(false)
      setSessionToDelete(null)
    }
  }

  const handleRenameSession = (sessionId: string, e: React.MouseEvent) => {
    e.stopPropagation()
    const session = sessions.find(s => s.id === sessionId)
    if (session) {
      setNewTitle(session.title)
      setSessionToRename(sessionId)
      setRenameDialogOpen(true)
    }
  }

  const handleSaveRename = () => {
    if (sessionToRename && newTitle.trim()) {
      store.updateSessionTitleRemote(userId, sessionToRename, newTitle.trim())
      setRenameDialogOpen(false)
      setSessionToRename(null)
      setNewTitle("")
    }
  }

  return (
    <div className={`${isCollapsed ? 'w-[68px]' : 'w-[260px]'} bg-sidebar border-r border-sidebar-border flex flex-col sticky top-0 h-screen transition-all duration-300 ease-in-out`}>
      {/* New Chat Button */}
      <div className="p-3">
        {!isCollapsed ? (
          <button
            onClick={handleNewChat}
            className="w-full flex items-center gap-2.5 px-3.5 py-2.5 rounded-xl bg-gradient-to-r from-emerald-600 to-emerald-700 text-white text-sm font-medium hover:from-emerald-500 hover:to-emerald-600 active:scale-[0.98] transition-all duration-200 shadow-sm shadow-emerald-600/20"
          >
            <Plus className="h-4 w-4" />
            New Chat
          </button>
        ) : (
          <button
            onClick={handleNewChat}
            className="w-11 h-11 mx-auto flex items-center justify-center rounded-xl bg-gradient-to-br from-emerald-600 to-emerald-700 text-white hover:from-emerald-500 hover:to-emerald-600 active:scale-95 transition-all duration-200 shadow-sm"
            title="New Chat"
          >
            <Plus className="h-4 w-4" />
          </button>
        )}
      </div>

      {/* Chat History */}
      {!isCollapsed && (
        <div className="flex-1 overflow-y-auto px-3 min-h-0 scrollbar-thin">
          <p className="text-[11px] font-medium text-muted-foreground/60 uppercase tracking-wider px-2 mb-2">
            Recent
          </p>

          {sessions.length === 0 ? (
            <p className="text-xs text-muted-foreground/50 text-center py-8">
              No chats yet
            </p>
          ) : (
            <div className="space-y-0.5">
              {sessions.map((session, index) => {
                const isActive = activeSessionId === session.id
                return (
                  <div
                    key={`${userId}-${session.id}-${index}`}
                    className={`group flex items-center rounded-xl cursor-pointer transition-all duration-150 ${
                      isActive
                        ? 'bg-emerald-500/10 dark:bg-emerald-500/[0.08]'
                        : 'hover:bg-muted/60'
                    }`}
                    onClick={() => store.setActiveSession(userId, session.id)}
                  >
                    <div className="flex-1 flex items-center gap-2.5 px-3 py-2.5 min-w-0">
                      <MessageSquare className={`h-3.5 w-3.5 flex-shrink-0 ${isActive ? 'text-emerald-600 dark:text-emerald-400' : 'text-muted-foreground/40'}`} />
                      <div className="flex-1 min-w-0">
                        <p className={`text-[13px] truncate ${isActive ? 'font-medium text-foreground' : 'text-foreground/80'}`}>
                          {session.title}
                        </p>
                        <p className="text-[10px] text-muted-foreground/50">
                          {formatDistanceToNow(new Date(session.updatedAt), { addSuffix: true })}
                        </p>
                      </div>
                    </div>

                    {/* Actions */}
                    <div className="flex-shrink-0 pr-1.5 opacity-0 group-hover:opacity-100 transition-opacity">
                      <DropdownMenu>
                        <DropdownMenuTrigger asChild>
                          <button
                            className="p-1.5 rounded-lg hover:bg-muted/80 transition-colors"
                            onClick={(e) => e.stopPropagation()}
                          >
                            <MoreHorizontal className="h-3.5 w-3.5 text-muted-foreground" />
                          </button>
                        </DropdownMenuTrigger>
                        <DropdownMenuContent align="end" className="w-40">
                          <DropdownMenuItem onClick={(e) => handleRenameSession(session.id, e)} className="cursor-pointer text-xs">
                            <Pencil className="h-3.5 w-3.5 mr-2" />
                            Rename
                          </DropdownMenuItem>
                          <DropdownMenuSeparator />
                          <DropdownMenuItem
                            onClick={(e) => handleDeleteSession(session.id, e)}
                            className="text-destructive focus:text-destructive cursor-pointer text-xs"
                          >
                            <Trash2 className="h-3.5 w-3.5 mr-2" />
                            Delete
                          </DropdownMenuItem>
                        </DropdownMenuContent>
                      </DropdownMenu>
                    </div>
                  </div>
                )
              })}
            </div>
          )}
        </div>
      )}

      {/* Collapsed icons */}
      {isCollapsed && (
        <div className="flex-1 overflow-y-auto px-2 min-h-0">
          <div className="space-y-1">
            {sessions.map((session, index) => (
              <button
                key={`${userId}-${session.id}-${index}`}
                className={`w-11 h-11 mx-auto rounded-xl flex items-center justify-center transition-all duration-150 ${
                  activeSessionId === session.id
                    ? 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400'
                    : 'text-muted-foreground/50 hover:bg-muted/60 hover:text-foreground/70'
                }`}
                onClick={() => store.setActiveSession(userId, session.id)}
                title={session.title}
              >
                <MessageSquare className="h-4 w-4" />
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Bottom actions */}
      <div className="p-3 border-t border-sidebar-border">
        {!isCollapsed ? (
          <div className="space-y-0.5">
            <Link href="/settings">
              <button className="w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-sm text-muted-foreground hover:text-foreground hover:bg-muted/60 transition-all duration-150">
                <Settings className="h-4 w-4" />
                Settings
              </button>
            </Link>
            <button
              className="w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-sm text-muted-foreground hover:text-red-500 hover:bg-red-500/5 transition-all duration-150"
              onClick={handleSignOut}
            >
              <LogOut className="h-4 w-4" />
              Sign Out
            </button>
          </div>
        ) : (
          <div className="flex flex-col items-center gap-1">
            <Link href="/settings">
              <button className="w-11 h-11 rounded-xl flex items-center justify-center text-muted-foreground hover:text-foreground hover:bg-muted/60 transition-all" title="Settings">
                <Settings className="h-4 w-4" />
              </button>
            </Link>
            <button
              className="w-11 h-11 rounded-xl flex items-center justify-center text-muted-foreground hover:text-red-500 hover:bg-red-500/5 transition-all"
              onClick={handleSignOut}
              title="Sign Out"
            >
              <LogOut className="h-4 w-4" />
            </button>
          </div>
        )}
      </div>

      {/* Rename Dialog */}
      <Dialog open={renameDialogOpen} onOpenChange={setRenameDialogOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Rename Chat</DialogTitle>
          </DialogHeader>
          <div className="py-4">
            <input
              value={newTitle}
              onChange={(e) => setNewTitle(e.target.value)}
              placeholder="Enter new chat name"
              className="w-full px-3 py-2 rounded-xl border border-border bg-background text-sm outline-none focus:border-emerald-500/40 focus:ring-1 focus:ring-emerald-500/20 transition-all"
              autoFocus
              maxLength={100}
              onKeyDown={(e) => {
                if (e.key === 'Enter') handleSaveRename()
                if (e.key === 'Escape') setRenameDialogOpen(false)
              }}
            />
            <p className="text-[10px] text-muted-foreground/50 mt-1.5 px-1">
              {newTitle.length}/100
            </p>
          </div>
          <DialogFooter>
            <button
              onClick={() => setRenameDialogOpen(false)}
              className="px-4 py-2 rounded-xl text-sm border border-border hover:bg-muted transition-colors"
            >
              Cancel
            </button>
            <button
              onClick={handleSaveRename}
              disabled={!newTitle.trim() || newTitle.trim() === sessions.find(s => s.id === sessionToRename)?.title}
              className="px-4 py-2 rounded-xl text-sm bg-emerald-600 text-white hover:bg-emerald-700 disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
            >
              Save
            </button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Delete Dialog */}
      <AlertDialog open={deleteDialogOpen} onOpenChange={setDeleteDialogOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete Chat</AlertDialogTitle>
            <AlertDialogDescription>
              Are you sure? This action cannot be undone.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction
              onClick={confirmDeleteSession}
              className="bg-destructive text-white hover:bg-destructive/90"
            >
              Delete
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  )
}
