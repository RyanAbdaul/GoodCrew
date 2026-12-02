import { Maximize2, Sparkles, SquarePen } from 'lucide-react'
import { useNavigate } from 'react-router-dom'
import type { WorkspaceResponse } from '@/api/types'
import { Badge } from '@/components/ui/Badge'
import { SidePanel } from '@/components/ui/SidePanel'
import { CREW_AI_PANEL_MAX_WIDTH, CREW_AI_PANEL_MIN_WIDTH, CREW_AI_PANEL_WIDTH } from '@/lib/crewAi'
import { usePrefs } from '@/stores/prefs'
import { CrewAiComposer } from './CrewAiComposer'
import { CrewAiControls } from './CrewAiControls'
import { CrewAiMessageList } from './CrewAiMessageList'
import { useCrewAiConversation } from './useCrewAiConversation'

export default function CrewAiPanel({
  open,
  onOpenChange,
  workspace,
  currentUserId,
  currentUserName,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  workspace: WorkspaceResponse
  currentUserId: string
  currentUserName: string
}) {
  const navigate = useNavigate()
  const panelWidth = usePrefs((state) => state.crewAiPanelWidth)
  const setPanelWidth = usePrefs((state) => state.setCrewAiPanelWidth)
  const conversation = useCrewAiConversation({ workspaceId: workspace.id, currentUserId })

  return (
    <SidePanel
      open={open}
      onOpenChange={onOpenChange}
      resizable
      width={panelWidth}
      defaultWidth={CREW_AI_PANEL_WIDTH}
      minWidth={CREW_AI_PANEL_MIN_WIDTH}
      maxWidth={CREW_AI_PANEL_MAX_WIDTH}
      onWidthChange={setPanelWidth}
      headerActions={
        <>
          <button
            type="button"
            onClick={conversation.startNewChat}
            className="flex size-8 items-center justify-center rounded-lg text-muted transition hover:bg-primary-softer hover:text-ink"
            aria-label="Start new chat"
          >
            <SquarePen className="size-4" aria-hidden="true" />
          </button>
          <button
            type="button"
            onClick={() => navigate(`/app/projects/${workspace.id}/ai`)}
            className="flex size-8 items-center justify-center rounded-lg text-muted transition hover:bg-primary-softer hover:text-ink"
            aria-label="Open full page"
          >
            <Maximize2 className="size-4" aria-hidden="true" />
          </button>
        </>
      }
      title={
        <span className="flex items-center gap-2">
          <span className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-primary-soft text-primary">
            <Sparkles className="size-4" aria-hidden="true" />
          </span>
          <span>Crew AI</span>
          <Badge tone="primary" className="px-2 py-0.5 text-[9px] uppercase tracking-[0.08em]">
            Beta
          </Badge>
        </span>
      }
      description={`One conversation for ${workspace.title}`}
    >
      <CrewAiMessageList
        key={`messages-${conversation.conversationId}`}
        turns={conversation.turns}
        workspaceTitle={workspace.title}
        currentUserName={currentUserName}
        pending={conversation.pending}
        error={conversation.error}
        canRetry={conversation.canRetry}
        onRetry={conversation.retry}
        onSuggestion={(prompt) => void conversation.send(prompt)}
      />

      <CrewAiComposer
        key={`composer-${conversation.conversationId}`}
        pending={conversation.pending}
        onSend={conversation.send}
      />

      <CrewAiControls className="border-t border-line pb-[max(0.5rem,env(safe-area-inset-bottom))]" />
    </SidePanel>
  )
}
