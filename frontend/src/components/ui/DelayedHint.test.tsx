import { act, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { DelayedHint } from './DelayedHint'

afterEach(() => {
  vi.useRealTimers()
})

describe('DelayedHint', () => {
  it('waits three seconds before showing the hint', () => {
    vi.useFakeTimers()
    render(
      <DelayedHint label="Ask about this project">
        <button type="button">Crew AI</button>
      </DelayedHint>,
    )

    fireEvent.mouseEnter(screen.getByRole('button', { name: 'Crew AI' }))
    act(() => vi.advanceTimersByTime(2999))
    expect(screen.queryByRole('tooltip')).not.toBeInTheDocument()

    act(() => vi.advanceTimersByTime(1))
    expect(screen.getByRole('tooltip')).toHaveTextContent('Ask about this project')

    fireEvent.mouseLeave(screen.getByRole('button', { name: 'Crew AI' }))
    expect(screen.queryByRole('tooltip')).not.toBeInTheDocument()
  })

  it('does not show the hint when the pointer leaves early', () => {
    vi.useFakeTimers()
    render(
      <DelayedHint label="Ask about this project">
        <button type="button">Crew AI</button>
      </DelayedHint>,
    )

    fireEvent.mouseEnter(screen.getByRole('button', { name: 'Crew AI' }))
    act(() => vi.advanceTimersByTime(1000))
    fireEvent.mouseLeave(screen.getByRole('button', { name: 'Crew AI' }))
    act(() => vi.advanceTimersByTime(5000))

    expect(screen.queryByRole('tooltip')).not.toBeInTheDocument()
  })
})
