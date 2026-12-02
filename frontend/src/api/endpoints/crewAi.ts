import { apiTextRequest } from '../client'
import type { CrewAiChatInput } from '../types'

export const crewAiApi = {
  chat(input: CrewAiChatInput, signal?: AbortSignal) {
    return apiTextRequest('/ai/chat', { method: 'POST', body: input, signal })
  },
}
