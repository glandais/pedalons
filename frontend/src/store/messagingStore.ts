import { create } from 'zustand'
import type { ErrorCode } from '@/api/dto'

/** A message written here that the server has not confirmed. */
export interface PendingMessage {
  /** Drawn once: sent again under it, it stays one message. */
  clientId: string
  conversationId: string
  text: string
  replyToSeq?: number
  /** `waiting`: no network, sent again by itself. `failed`: refused, the person decides. */
  status: 'sending' | 'waiting' | 'failed'
  errorCode?: ErrorCode
}

interface MessagingState {
  pending: PendingMessage[]
  /** What is being written, by conversation: moving to another one and back does not lose it. */
  drafts: Record<string, string>
  /** Whether the change stream is up: without it, an open conversation is read every 30 s. */
  live: boolean
  add: (message: PendingMessage) => void
  update: (clientId: string, change: Partial<PendingMessage>) => void
  remove: (clientId: string) => void
  setDraft: (key: string, text: string) => void
  setLive: (live: boolean) => void
  /** Signed out: nothing of the person stays. */
  clear: () => void
}

/**
 * In memory only, on purpose (docs/LEDGER_*.md MSG-2): a message written on a shared computer is not
 * left in its storage.
 */
export const useMessagingStore = create<MessagingState>((set) => ({
  pending: [],
  drafts: {},
  live: false,
  add: (message) => set((state) => ({ pending: [...state.pending, message] })),
  update: (clientId, change) =>
    set((state) => ({
      pending: state.pending.map((m) => (m.clientId === clientId ? { ...m, ...change } : m)),
    })),
  remove: (clientId) =>
    set((state) => ({ pending: state.pending.filter((m) => m.clientId !== clientId) })),
  setDraft: (key, text) => set((state) => ({ drafts: { ...state.drafts, [key]: text } })),
  setLive: (live) => set({ live }),
  clear: () => set({ pending: [], drafts: {} }),
}))
