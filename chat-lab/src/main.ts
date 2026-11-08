import { ChatLabClient, type ChatPayload, type ConnectionStatus } from './stomp-client'
import type { FrameLogEntry } from './stomp-client'
import {
  createElement,
  createFrameRow,
  createMessageRow,
  createTopicChip,
  formatTime,
  preview,
} from './ui'

const NAMES = ['ada', 'grace', 'linus', 'alan', 'margaret', 'edsger', 'barbara', 'dennis']

function element<T extends HTMLElement>(id: string): T {
  const found = document.getElementById(id)
  if (!found) {
    throw new Error(`Missing element #${id}`)
  }
  return found as T
}

const endpoint = element<HTMLInputElement>('endpoint')
const autoReconnect = element<HTMLInputElement>('auto-reconnect')
const connectButton = element<HTMLButtonElement>('connect-btn')
const disconnectButton = element<HTMLButtonElement>('disconnect-btn')
const statusBadge = element<HTMLSpanElement>('status-badge')
const statusDetail = element<HTMLParagraphElement>('status-detail')

const sender = element<HTMLInputElement>('sender')
const uuidMode = element<HTMLSelectElement>('uuid-mode')
const randomNameButton = element<HTMLButtonElement>('random-name-btn')
const messageInput = element<HTMLTextAreaElement>('message-input')
const sendButton = element<HTMLButtonElement>('send-btn')

const rawDestination = element<HTMLInputElement>('raw-destination')
const rawBody = element<HTMLTextAreaElement>('raw-body')
const rawSendButton = element<HTMLButtonElement>('raw-send-btn')
const rawError = element<HTMLSpanElement>('raw-error')

const topicInput = element<HTMLInputElement>('topic-input')
const subscribeButton = element<HTMLButtonElement>('subscribe-btn')
const topicList = element<HTMLUListElement>('topic-list')
const topicCount = element<HTMLSpanElement>('topic-count')

const transcript = element<HTMLDivElement>('transcript')
const jsonMode = element<HTMLInputElement>('json-mode')
const clearTranscript = element<HTMLButtonElement>('clear-transcript')

const frameList = element<HTMLDivElement>('frame-list')
const frameFilter = element<HTMLSelectElement>('frame-filter')
const clearFrames = element<HTMLButtonElement>('clear-frames')

interface TranscriptEntry {
  payload: ChatPayload
  raw: string
  at: Date
}

const transcriptEntries: TranscriptEntry[] = []
const frames: FrameLogEntry[] = []
let topics: string[] = []
let status: ConnectionStatus = 'idle'

const client = new ChatLabClient({
  onStatus: (next, detail) => {
    status = next
    renderStatus(detail)
  },
  onFrame: (entry) => {
    frames.push(entry)
    if (frames.length > 500) {
      frames.shift()
      renderFrames()
      return
    }
    if (matchesFilter(entry)) {
      appendFrame(entry)
    }
  },
  onMessage: (_destination, payload) => {
    const entry: TranscriptEntry = {
      payload: toPayload(payload),
      raw: typeof payload === 'string' ? payload : JSON.stringify(payload, null, 2),
      at: new Date(),
    }
    transcriptEntries.push(entry)
    clearEmptyState(transcript)
    transcript.append(createMessageRow(entry.payload, entry.raw, jsonMode.checked, entry.at))
    transcript.scrollTop = transcript.scrollHeight
  },
  onSubscriptions: (next) => {
    topics = next
    renderTopics()
  },
})

// ---------- connection ----------

connectButton.addEventListener('click', () => {
  client.connect({
    endpoint: endpoint.value.trim(),
    autoReconnect: autoReconnect.checked,
  })
})

disconnectButton.addEventListener('click', () => {
  client.disconnect()
})

// ---------- composer ----------

sender.value = pickName()

randomNameButton.addEventListener('click', () => {
  sender.value = pickName()
})

sendButton.addEventListener('click', sendChatMessage)

messageInput.addEventListener('keydown', (event) => {
  if ((event.metaKey || event.ctrlKey) && event.key === 'Enter') {
    event.preventDefault()
    sendChatMessage()
  }
})

function sendChatMessage(): void {
  const payload: ChatPayload = {
    uuid: uuidMode.value === 'null' ? null : crypto.randomUUID(),
    sender: sender.value.trim() === '' ? null : sender.value.trim(),
    message: messageInput.value === '' ? null : messageInput.value,
  }

  if (client.publish('/app/sendMessage', payload)) {
    messageInput.value = ''
  }
}

// ---------- raw frame ----------

rawSendButton.addEventListener('click', () => {
  rawError.textContent = ''

  let body: unknown
  try {
    body = JSON.parse(rawBody.value)
  } catch {
    rawError.textContent = 'Body is not valid JSON.'
    return
  }

  client.publish(rawDestination.value.trim(), body)
})

// ---------- subscriptions ----------

subscribeButton.addEventListener('click', () => {
  const topic = topicInput.value.trim()
  if (topic === '') {
    return
  }
  client.subscribe(topic)
  topicInput.value = ''
})

topicInput.addEventListener('keydown', (event) => {
  if (event.key === 'Enter') {
    event.preventDefault()
    subscribeButton.click()
  }
})

// ---------- transcript + log controls ----------

jsonMode.addEventListener('change', () => {
  transcript.replaceChildren()
  if (transcriptEntries.length === 0) {
    showEmptyState(transcript, 'No messages yet. Connect, subscribe to /topic/messages, then send.')
    return
  }
  for (const entry of transcriptEntries) {
    transcript.append(createMessageRow(entry.payload, entry.raw, jsonMode.checked, entry.at))
  }
  transcript.scrollTop = transcript.scrollHeight
})

clearTranscript.addEventListener('click', () => {
  transcriptEntries.length = 0
  transcript.replaceChildren()
  showEmptyState(transcript, 'Transcript cleared.')
})

frameFilter.addEventListener('change', renderFrames)

clearFrames.addEventListener('click', () => {
  frames.length = 0
  renderFrames()
})

// ---------- rendering ----------

function renderStatus(detail?: string): void {
  statusBadge.textContent = status
  statusBadge.className = `badge badge--${status}`

  const connected = status === 'connected'
  connectButton.disabled = connected || status === 'connecting'
  disconnectButton.disabled = !client.active

  const fallback: Record<ConnectionStatus, string> = {
    idle: 'Not connected yet.',
    connecting: 'Opening SockJS handshake…',
    connected: 'Connected.',
    disconnected: 'Disconnected.',
    error: 'Something failed — check the frame log.',
  }

  statusDetail.textContent = detail ?? fallback[status]
}

function renderTopics(): void {
  topicList.replaceChildren(
    ...topics.map((topic) =>
      createTopicChip(topic, () => {
        client.unsubscribe(topic)
      }),
    ),
  )
  topicCount.textContent = `${topics.length} ${topics.length === 1 ? 'topic' : 'topics'}`
}

function matchesFilter(entry: FrameLogEntry): boolean {
  return frameFilter.value === 'all' || frameFilter.value === entry.direction
}

function renderFrames(): void {
  frameList.replaceChildren()
  const visible = frames.filter(matchesFilter)
  if (visible.length === 0) {
    showEmptyState(frameList, 'Nothing yet.')
    return
  }
  for (const entry of visible) {
    frameList.append(createFrameRow({ ...entry, body: preview(entry.body) }))
  }
  frameList.scrollTop = frameList.scrollHeight
}

function appendFrame(entry: FrameLogEntry): void {
  clearEmptyState(frameList)
  frameList.append(createFrameRow({ ...entry, body: preview(entry.body) }))
  frameList.scrollTop = frameList.scrollHeight
}

function showEmptyState(host: HTMLElement, message: string): void {
  host.append(createElement('p', 'empty', message))
}

function clearEmptyState(host: HTMLElement): void {
  host.querySelector('.empty')?.remove()
}

function toPayload(value: unknown): ChatPayload {
  if (value && typeof value === 'object' && !Array.isArray(value)) {
    const record = value as Partial<Record<keyof ChatPayload, unknown>>
    return {
      uuid: typeof record.uuid === 'string' ? record.uuid : null,
      sender: typeof record.sender === 'string' ? record.sender : null,
      message: typeof record.message === 'string' ? record.message : null,
    }
  }

  return { uuid: null, sender: null, message: typeof value === 'string' ? value : null }
}

function pickName(): string {
  const name = NAMES[Math.floor(Math.random() * NAMES.length)] ?? 'anon'
  return `${name}-${Math.floor(Math.random() * 90 + 10)}`
}

// ---------- boot ----------

renderStatus()
renderTopics()
renderFrames()
statusDetail.textContent = `Ready to connect to ${endpoint.value}. Make sure the backend is running.`
console.info(`[chat-lab] ${formatTime(new Date())} loaded — endpoint ${endpoint.value}`)
