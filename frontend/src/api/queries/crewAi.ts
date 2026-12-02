import { useMutation } from '@tanstack/react-query'
import { crewAiApi } from '../endpoints/crewAi'

export interface CrewAiPromptVariables {
  workspaceId: string
  conversationId: string
  prompt: string
}

export function useCrewAiChat() {
  return useMutation({
    mutationFn: ({ workspaceId, conversationId, prompt }: CrewAiPromptVariables) =>
      crewAiApi.chat({ workspaceId, conversationId, userPrompt: prompt }),
  })
}
