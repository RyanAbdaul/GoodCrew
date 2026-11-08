import { useEffect, useRef } from 'react'
import { toast } from 'sonner'
import { Trophy } from 'lucide-react'
import { markAchievementsSeen, readSeenAchievements } from '@/lib/achievementStorage'
import { celebrate } from '@/lib/confetti'
import type { Achievement } from '@/lib/gamification'
import { usePrefs } from '@/stores/prefs'
import { useReducedMotionPreference } from '@/lib/useReducedMotionPreference'

/**
 * Fires a toast (and confetti, if allowed) the first time an achievement is
 * unlocked. Unlocks are cached so they only celebrate once per browser.
 */
export function useAchievementUnlocks(achievements: Achievement[], enabled: boolean) {
  const confettiEnabled = usePrefs((state) => state.confetti)
  const reducedMotion = useReducedMotionPreference()
  const announced = useRef(new Set<string>())

  useEffect(() => {
    if (!enabled || achievements.length === 0) return

    const seen = new Set(readSeenAchievements())
    const fresh = achievements.filter(
      (achievement) =>
        achievement.unlocked && !seen.has(achievement.id) && !announced.current.has(achievement.id),
    )

    if (fresh.length === 0) return

    for (const achievement of fresh) {
      announced.current.add(achievement.id)
    }

    markAchievementsSeen(fresh.map((achievement) => achievement.id))

    if (fresh.length === 1) {
      const [achievement] = fresh
      toast(`${achievement?.title} unlocked`, {
        description: achievement?.description,
        icon: <Trophy className="size-4 text-primary" aria-hidden="true" />,
        duration: 5200,
      })
    } else {
      toast(`${fresh.length} achievements unlocked`, {
        description: fresh.map((achievement) => achievement.title).join(' · '),
        icon: <Trophy className="size-4 text-primary" aria-hidden="true" />,
        duration: 5600,
      })
    }

    if (confettiEnabled && !reducedMotion) {
      void celebrate()
    }
  }, [achievements, enabled, confettiEnabled, reducedMotion])
}
