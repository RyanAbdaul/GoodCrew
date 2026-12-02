import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it } from 'vitest'
import { CREW_AI_MODELS } from '@/lib/crewAi'
import { usePrefs } from '@/stores/prefs'
import { CrewAiControls } from './CrewAiControls'

beforeEach(() => {
  usePrefs.setState({
    crewAiModelId: CREW_AI_MODELS[0]!.id,
    crewAiReasoning: 'balanced',
    crewAiCustomModels: [],
  })
})

describe('CrewAiControls', () => {
  it('selects a model and a reasoning level', async () => {
    const user = userEvent.setup()
    render(<CrewAiControls />)

    await user.click(screen.getByRole('button', { name: 'Choose model' }))
    await user.click(await screen.findByRole('menuitem', { name: /Claude Sonnet 4.5/ }))

    expect(screen.getByRole('button', { name: 'Choose model' })).toHaveTextContent(
      'Claude Sonnet 4.5',
    )

    await user.click(screen.getByRole('button', { name: 'Choose reasoning level' }))
    await user.click(await screen.findByRole('menuitem', { name: /Deep/ }))

    expect(screen.getByRole('button', { name: 'Choose reasoning level' })).toHaveTextContent('Deep')
  })

  it('adds a custom model through the demo form', async () => {
    const user = userEvent.setup()
    render(<CrewAiControls />)

    await user.click(screen.getByRole('button', { name: 'Choose model' }))
    await user.click(await screen.findByRole('menuitem', { name: 'Customize…' }))

    expect(await screen.findByRole('dialog', { name: 'Custom model' })).toBeInTheDocument()

    await user.type(screen.getByLabelText(/^Name/), 'My Crew model')
    await user.type(screen.getByLabelText(/^Model ID/), 'my-model')
    await user.type(screen.getByLabelText(/^API key/), 'sk-demo')
    await user.click(screen.getByRole('button', { name: 'Add model' }))

    expect(screen.getByRole('button', { name: 'Choose model' })).toHaveTextContent('My Crew model')
  })
})
