import type { ChatPayload, FrameLogEntry } from './stomp-client'

export function createElement<K extends keyof HTMLElementTagNameMap>(
  tag: K,
  className?: string,
  text?: string,
): HTMLElementTagNameMap[K] {
  const element = document.createElement(tag)
  if (className) {
    element.className = className
  }
  if (text !== undefined) {
    element.textContent = text
  }
  return element
}

export function createFrameRow(entry: FrameLogEntry): HTMLElement {
  const row = createElement('div', `frame frame--${entry.direction.toLowerCase()}`)

  const head = createElement('div', 'frame__head')
  head.append(
    createElement('span', 'frame__direction', entry.direction),
    createElement('span', 'frame__destination', entry.destination),
    createElement('time', 'frame__time', formatTime(entry.at)),
  )

  const body = createElement('pre', 'frame__body', entry.body)

  row.append(head, body)
  return row
}

export function createMessageRow(
  payload: ChatPayload,
  raw: string,
  jsonMode: boolean,
  at: Date,
): HTMLElement {
  const row = createElement('article', 'bubble')

  const meta = createElement('header', 'bubble__meta')
  meta.append(
    createElement('span', 'bubble__sender', payload.sender ?? '(no sender)'),
    createElement('code', 'bubble__uuid', payload.uuid ?? '(no uuid)'),
    createElement('time', 'bubble__time', formatTime(at)),
  )

  row.append(meta)

  if (jsonMode) {
    row.append(createElement('pre', 'bubble__body bubble__body--json', raw))
  } else {
    row.append(createElement('p', 'bubble__body', payload.message ?? '(no message)'))
  }

  return row
}

export function createTopicChip(topic: string, onRemove: () => void): HTMLElement {
  const chip = createElement('li', 'chip')

  const label = createElement('span', 'chip__label', topic)
  const remove = createElement('button', 'chip__remove', '×')
  remove.type = 'button'
  remove.setAttribute('aria-label', `Unsubscribe from ${topic}`)
  remove.addEventListener('click', onRemove)

  chip.append(label, remove)
  return chip
}

export function formatTime(at: Date): string {
  return at.toLocaleTimeString([], {
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  })
}

/** Trim long payloads so the log stays readable; the raw body is always available in the file. */
export function preview(body: string, limit = 400): string {
  return body.length > limit ? `${body.slice(0, limit)}…` : body
}
