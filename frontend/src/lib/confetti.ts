export async function celebrate() {
  const { default: confetti } = await import('canvas-confetti')

  const colors = ['#6d3cf0', '#a78bfa', '#e11d74', '#22c55e', '#fcd34d']

  confetti({
    particleCount: 70,
    spread: 70,
    startVelocity: 32,
    gravity: 0.9,
    ticks: 160,
    scalar: 0.9,
    origin: { x: 0.5, y: 0.72 },
    colors,
    disableForReducedMotion: true,
  })
}
