import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { SidePanel } from './SidePanel'

function renderPanel(onWidthChange = vi.fn(), width = 440) {
  render(
    <SidePanel
      open
      onOpenChange={vi.fn()}
      title="Panel"
      description="Resizable"
      resizable
      width={width}
      defaultWidth={440}
      minWidth={360}
      maxWidth={748}
      onWidthChange={onWidthChange}
    >
      <p>Panel content</p>
    </SidePanel>,
  )

  return onWidthChange
}

describe('SidePanel', () => {
  it('expands to 70% more than the default width', async () => {
    const user = userEvent.setup()
    const onWidthChange = renderPanel()

    await user.click(screen.getByRole('button', { name: 'Expand panel width' }))

    expect(onWidthChange).toHaveBeenCalledWith(748)
  })

  it('resizes with the keyboard handle', async () => {
    const user = userEvent.setup()
    const onWidthChange = renderPanel()

    screen.getByRole('separator', { name: 'Resize panel' }).focus()
    await user.keyboard('{ArrowLeft}')

    expect(onWidthChange).toHaveBeenCalledWith(464)
  })

  it('restores the default width when already expanded', async () => {
    const user = userEvent.setup()
    const onWidthChange = renderPanel(vi.fn(), 748)

    await user.click(screen.getByRole('button', { name: 'Restore panel width' }))

    expect(onWidthChange).toHaveBeenCalledWith(440)
  })
})
