import { Brain, Check, ChevronDown, Cpu, SlidersHorizontal } from 'lucide-react'
import { useState } from 'react'
import { Badge } from '@/components/ui/Badge'
import {
  Menu,
  MenuContent,
  MenuItem,
  MenuLabel,
  MenuSeparator,
  MenuTrigger,
} from '@/components/ui/DropdownMenu'
import { CREW_AI_MODELS, CREW_AI_REASONING_OPTIONS } from '@/lib/crewAi'
import { cn } from '@/lib/cn'
import { usePrefs } from '@/stores/prefs'
import { CustomModelDialog } from './CustomModelDialog'

export function CrewAiControls({ className }: { className?: string }) {
  const customModels = usePrefs((state) => state.crewAiCustomModels)
  const modelId = usePrefs((state) => state.crewAiModelId)
  const setModelId = usePrefs((state) => state.setCrewAiModelId)
  const reasoning = usePrefs((state) => state.crewAiReasoning)
  const setReasoning = usePrefs((state) => state.setCrewAiReasoning)
  const addCustomModel = usePrefs((state) => state.addCrewAiCustomModel)
  const [customizeOpen, setCustomizeOpen] = useState(false)

  const models = [...CREW_AI_MODELS, ...customModels]
  const selectedModel = models.find((model) => model.id === modelId) ?? models[0]!
  const selectedReasoning =
    CREW_AI_REASONING_OPTIONS.find((option) => option.value === reasoning) ??
    CREW_AI_REASONING_OPTIONS[1]!

  return (
    <div className={cn('flex items-center gap-1.5 px-3 py-2', className)}>
      <Menu>
        <MenuTrigger asChild>
          <button
            type="button"
            aria-label="Choose model"
            className="flex h-8 min-w-0 items-center gap-1.5 rounded-lg border border-line bg-surface px-2 text-[11px] font-semibold text-ink-soft transition hover:border-line-strong hover:bg-surface-muted"
          >
            <Cpu className="size-3.5 shrink-0 text-primary" aria-hidden="true" />
            <span className="max-w-[112px] truncate">{selectedModel.label}</span>
            <ChevronDown className="size-3 shrink-0 text-muted" aria-hidden="true" />
          </button>
        </MenuTrigger>
        <MenuContent align="start" className="w-64">
          <MenuLabel>Models</MenuLabel>
          {models.map((model) => {
            const selected = model.id === selectedModel.id
            return (
              <MenuItem
                key={model.id}
                icon={selected ? Check : Cpu}
                onSelect={() => setModelId(model.id)}
              >
                <span className="flex min-w-0 flex-col">
                  <span className="truncate">{model.label}</span>
                  {model.note && (
                    <span className="text-[10px] font-medium text-muted">{model.note}</span>
                  )}
                </span>
              </MenuItem>
            )
          })}
          <MenuSeparator />
          <MenuItem icon={SlidersHorizontal} onSelect={() => setCustomizeOpen(true)}>
            Customize…
          </MenuItem>
        </MenuContent>
      </Menu>

      <Menu>
        <MenuTrigger asChild>
          <button
            type="button"
            aria-label="Choose reasoning level"
            className="flex h-8 min-w-0 items-center gap-1.5 rounded-lg border border-line bg-surface px-2 text-[11px] font-semibold text-ink-soft transition hover:border-line-strong hover:bg-surface-muted"
          >
            <Brain className="size-3.5 shrink-0 text-primary" aria-hidden="true" />
            <span className="max-w-[84px] truncate">{selectedReasoning.label}</span>
            <ChevronDown className="size-3 shrink-0 text-muted" aria-hidden="true" />
          </button>
        </MenuTrigger>
        <MenuContent align="start" className="w-52">
          <MenuLabel>Reasoning</MenuLabel>
          {CREW_AI_REASONING_OPTIONS.map((option) => {
            const selected = option.value === reasoning
            return (
              <MenuItem
                key={option.value}
                icon={selected ? Check : Brain}
                onSelect={() => setReasoning(option.value)}
              >
                <span className="flex items-center justify-between gap-2">
                  <span>{option.label}</span>
                  <span className="text-[10px] font-medium text-muted">{option.note}</span>
                </span>
              </MenuItem>
            )
          })}
        </MenuContent>
      </Menu>

      <Badge
        tone="neutral"
        className="ml-auto shrink-0 px-2 py-0.5 text-[9px] uppercase tracking-[0.08em]"
      >
        Demo
      </Badge>

      <CustomModelDialog
        open={customizeOpen}
        onOpenChange={setCustomizeOpen}
        onSave={addCustomModel}
      />
    </div>
  )
}
