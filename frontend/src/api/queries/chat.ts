import {
  useInfiniteQuery,
  useMutation,
  useQueryClient,
  type QueryClient,
} from '@tanstack/react-query'
import { chatApi } from '../endpoints/chat'
import { qk } from '../keys'
import type { ChatEventResponse, ChatMessageResponse, UpdateMessageInput } from '../types'
import { applyChatEventToCache, type ChatPages } from '@/lib/chat'

const PAGE_SIZE = 50

export function applyChatEvent(
  queryClient: QueryClient,
  workspaceId: string,
  event: ChatEventResponse,
) {
  const key = qk.messages(workspaceId)
  const cached = queryClient.getQueryData<ChatPages>(key)

  if (!cached && event.type === 'CREATED') {
    // History was not in cache (or failed to load). Refetch so the new
    // message appears instead of being dropped on the floor.
    void queryClient.invalidateQueries({ queryKey: key })
    return
  }

  queryClient.setQueryData<ChatPages>(key, (data) => applyChatEventToCache(data, event))
}

export function useChatMessages(workspaceId: string | undefined) {
  return useInfiniteQuery({
    queryKey: qk.messages(workspaceId ?? ''),
    queryFn: ({ pageParam, signal }) =>
      chatApi.list(workspaceId as string, { page: pageParam, size: PAGE_SIZE }, signal),
    initialPageParam: 0,
    getNextPageParam: (lastPage) =>
      lastPage.page + 1 < lastPage.totalPages ? lastPage.page + 1 : undefined,
    enabled: Boolean(workspaceId),
    staleTime: 10_000,
    refetchOnWindowFocus: false,
  })
}

export function useUpdateChatMessage(workspaceId: string) {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: ({ messageId, input }: { messageId: string; input: UpdateMessageInput }) =>
      chatApi.update(workspaceId, messageId, input),
    onSuccess: (message: ChatMessageResponse) => {
      applyChatEvent(queryClient, workspaceId, { type: 'UPDATED', message })
    },
  })
}

export function useDeleteChatMessage(workspaceId: string) {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: (message: ChatMessageResponse) => chatApi.remove(workspaceId, message.messageId),
    onSuccess: (_result, message) => {
      applyChatEvent(queryClient, workspaceId, { type: 'DELETED', message })
    },
  })
}
