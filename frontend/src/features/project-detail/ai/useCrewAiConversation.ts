import { useEffect, useRef, useState } from 'react'
import { useCrewAiChat } from '@/api/queries/crewAi'
import {
  appendCrewAiTurn,
  createCrewAiConversationId,
  normalizeCrewAiPrompt,
  readCrewAiConversationId,
  readCrewAiHistory,
  writeCrewAiConversationId,
  writeCrewAiHistory,
  type CrewAiTurn,
} from '@/lib/crewAi'
import { getErrorMessage } from '@/lib/errors'

export function useCrewAiConversation({
  workspaceId,
  currentUserId,
}: {
  workspaceId: string
  currentUserId: string
}) {
  const chat = useCrewAiChat()
  const [conversationId, setConversationId] = useState(() =>
    readCrewAiConversationId(currentUserId, workspaceId),
  )
  const requestId = useRef(0)
  const [turns, setTurns] = useState<CrewAiTurn[]>(() =>
    readCrewAiHistory(currentUserId, workspaceId),
  )
  const [pending, setPending] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [lastPrompt, setLastPrompt] = useState<string | null>(null)

  useEffect(() => {
    writeCrewAiHistory(currentUserId, workspaceId, turns)
  }, [currentUserId, workspaceId, turns])

  const request = async (prompt: string): Promise<boolean> => {
    const activeRequest = ++requestId.current
    setPending(true)
    setError(null)
    setLastPrompt(prompt)

    try {
      const reply = await chat.mutateAsync({ workspaceId, conversationId, prompt })
      if (activeRequest !== requestId.current) return false

      const content = reply.trim()

      if (!content) {
        throw new Error('Crew AI returned an empty reply. Try rephrasing your question.')
      }

      setTurns((previous) =>
        appendCrewAiTurn(previous, {
          role: 'assistant',
          content,
          createdAt: new Date().toISOString(),
        }),
      )
      setLastPrompt(null)
      return true
    } catch (requestError) {
      if (activeRequest !== requestId.current) return false
      setError(getErrorMessage(requestError))
      return false
    } finally {
      if (activeRequest === requestId.current) setPending(false)
    }
  }

  const send = async (value: string): Promise<boolean> => {
    const { text, error: validationError } = normalizeCrewAiPrompt(value)

    if (validationError) {
      setError(validationError)
      setLastPrompt(null)
      return false
    }

    setTurns((previous) =>
      appendCrewAiTurn(previous, {
        role: 'user',
        content: text,
        createdAt: new Date().toISOString(),
      }),
    )

    return request(text)
  }

  const retry = () => {
    if (lastPrompt) void request(lastPrompt)
  }

  const startNewChat = () => {
    requestId.current += 1
    setPending(false)
    setError(null)
    setLastPrompt(null)
    setTurns([])
    writeCrewAiHistory(currentUserId, workspaceId, [])

    const unique =
      typeof crypto !== 'undefined' && 'randomUUID' in crypto
        ? crypto.randomUUID()
        : `${Date.now()}-${Math.random().toString(36).slice(2)}`
    const nextConversationId = createCrewAiConversationId(workspaceId, unique)

    setConversationId(nextConversationId)
    writeCrewAiConversationId(currentUserId, workspaceId, nextConversationId)
  }

  return {
    conversationId,
    turns,
    pending,
    error,
    canRetry: Boolean(lastPrompt),
    send,
    retry,
    startNewChat,
  }
}
