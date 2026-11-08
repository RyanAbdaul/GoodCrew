import { Client, type IMessage, type StompSubscription } from '@stomp/stompjs'
import SockJS from 'sockjs-client'

export type ConnectionStatus = 'idle' | 'connecting' | 'connected' | 'disconnected' | 'error'

/** Where a logged STOMP frame came from. */
export type FrameDirection = 'OUT' | 'IN' | 'SYS'

export interface FrameLogEntry {
  id: number
  at: Date
  direction: FrameDirection
  destination: string
  body: string
}

/** Mirrors com.codecrew.app.dto.ChatMessage. */
export interface ChatPayload {
  uuid: string | null
  sender: string | null
  message: string | null
}

export interface ChatClientEvents {
  onStatus: (status: ConnectionStatus, detail?: string) => void
  onFrame: (entry: FrameLogEntry) => void
  onMessage: (destination: string, payload: unknown) => void
  onSubscriptions: (topics: string[]) => void
}

export interface ConnectOptions {
  endpoint: string
  autoReconnect: boolean
}

const HEARTBEAT_MS = 10_000

export class ChatLabClient {
  private client: Client | null = null
  private readonly subscriptions = new Map<string, StompSubscription>()
  private readonly desiredTopics = new Set<string>()
  private frameSeq = 0

  constructor(private readonly events: ChatClientEvents) {}

  get active(): boolean {
    return this.client?.active ?? false
  }

  get connected(): boolean {
    return this.client?.connected ?? false
  }

  connect({ endpoint, autoReconnect }: ConnectOptions): void {
    this.disconnect()
    this.events.onStatus('connecting', endpoint)

    const client = new Client({
      webSocketFactory: () => new SockJS(endpoint),
      reconnectDelay: autoReconnect ? 3_000 : 0,
      heartbeatIncoming: HEARTBEAT_MS,
      heartbeatOutgoing: HEARTBEAT_MS,
      debug: (line) => this.log('SYS', '-', line),
      onConnect: () => {
        this.events.onStatus('connected', 'STOMP session established')
        this.restoreSubscriptions()
      },
      onDisconnect: () => {
        this.subscriptions.clear()
        this.events.onStatus('disconnected', 'Session ended by client')
      },
      onWebSocketClose: () => {
        this.subscriptions.clear()
        this.events.onStatus('disconnected', 'Socket closed')
      },
      onWebSocketError: () => {
        this.events.onStatus('error', 'WebSocket transport failed')
      },
      onStompError: (frame) => {
        this.log('IN', frame.headers['destination'] ?? '-', frame.body)
        this.events.onStatus('error', frame.headers['message'] ?? 'STOMP error frame')
      },
    })

    // Frames the app does not subscribe to are interesting in a lab, not noise.
    client.onUnhandledMessage = (message: IMessage) =>
      this.log('IN', message.headers.destination ?? '-', message.body)
    client.onUnhandledReceipt = (frame) =>
      this.log('IN', frame.headers['receipt-id'] ?? 'receipt', '(receipt)')

    this.client = client
    void client.activate()
  }

  disconnect(): void {
    const client = this.client
    if (!client) {
      return
    }

    this.subscriptions.clear()
    this.client = null
    void client.deactivate()
    this.events.onStatus('idle', 'Disconnected')
  }

  subscribe(topic: string): void {
    this.desiredTopics.add(topic)
    this.events.onSubscriptions([...this.desiredTopics])
    this.openSubscription(topic)
  }

  unsubscribe(topic: string): void {
    this.desiredTopics.delete(topic)
    this.subscriptions.get(topic)?.unsubscribe()
    this.subscriptions.delete(topic)
    this.events.onSubscriptions([...this.desiredTopics])
  }

  publish(destination: string, payload: unknown): boolean {
    const client = this.client
    if (!client?.connected) {
      this.events.onStatus('error', 'Not connected: cannot publish')
      return false
    }

    const body = JSON.stringify(payload)
    client.publish({ destination, body })
    this.log('OUT', destination, body)
    return true
  }

  private restoreSubscriptions(): void {
    for (const topic of this.desiredTopics) {
      this.openSubscription(topic)
    }
  }

  private openSubscription(topic: string): void {
    const client = this.client
    if (!client?.connected || this.subscriptions.has(topic)) {
      return
    }

    const subscription = client.subscribe(topic, (message) => {
      this.log('IN', topic, message.body)
      this.events.onMessage(topic, safeParse(message.body))
    })

    this.subscriptions.set(topic, subscription)
  }

  private log(direction: FrameDirection, destination: string, body: string): void {
    this.frameSeq += 1
    this.events.onFrame({
      id: this.frameSeq,
      at: new Date(),
      direction,
      destination,
      body,
    })
  }
}

function safeParse(body: string): unknown {
  try {
    return JSON.parse(body)
  } catch {
    return body
  }
}
