import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import {
  CREW_AI_MODELS,
  CREW_AI_PANEL_WIDTH,
  clampCrewAiPanelWidth,
  type CrewAiModelOption,
  type CrewAiReasoning,
} from '@/lib/crewAi'

export type MotionPreference = 'system' | 'reduced' | 'full'

interface PrefsState {
  confetti: boolean
  motion: MotionPreference
  sidebarCompact: boolean
  crewAiPanelWidth: number
  crewAiModelId: string
  crewAiReasoning: CrewAiReasoning
  crewAiCustomModels: CrewAiModelOption[]
  setConfetti: (enabled: boolean) => void
  setMotion: (motion: MotionPreference) => void
  toggleSidebar: () => void
  setCrewAiPanelWidth: (width: number) => void
  setCrewAiModelId: (modelId: string) => void
  setCrewAiReasoning: (reasoning: CrewAiReasoning) => void
  addCrewAiCustomModel: (model: CrewAiModelOption) => void
}

export const usePrefs = create<PrefsState>()(
  persist(
    (set) => ({
      confetti: true,
      motion: 'system',
      sidebarCompact: false,
      crewAiPanelWidth: CREW_AI_PANEL_WIDTH,
      crewAiModelId: CREW_AI_MODELS[0]!.id,
      crewAiReasoning: 'balanced',
      crewAiCustomModels: [],
      setConfetti: (confetti) => set({ confetti }),
      setMotion: (motion) => set({ motion }),
      toggleSidebar: () => set((state) => ({ sidebarCompact: !state.sidebarCompact })),
      setCrewAiPanelWidth: (width) => set({ crewAiPanelWidth: clampCrewAiPanelWidth(width) }),
      setCrewAiModelId: (crewAiModelId) => set({ crewAiModelId }),
      setCrewAiReasoning: (crewAiReasoning) => set({ crewAiReasoning }),
      addCrewAiCustomModel: (model) =>
        set((state) => ({
          crewAiCustomModels: [...state.crewAiCustomModels, model],
          crewAiModelId: model.id,
        })),
    }),
    { name: 'codecrew.prefs' },
  ),
)
