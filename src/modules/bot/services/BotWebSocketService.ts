import SockJS from 'sockjs-client';
import { Client, IMessage, StompSubscription } from '@stomp/stompjs';

// Type definitions
type ConnectionCallback = (frame?: any) => void;
type ErrorCallback = (error: any) => void;
type MessageCallback = (message: IMessage) => void;

class BotWebSocketService {
  private stompClient: Client | null = null;
  private connected = false;
  private subscriptions: Map<string, StompSubscription> = new Map();
  private pendingSubscriptions: Array<{destination: string, callback: MessageCallback}> = [];

  connect(onConnect: ConnectionCallback, onError: ErrorCallback): void {
    // Create STOMP client with SockJS
    this.stompClient = new Client({
      webSocketFactory: () => new SockJS('http://localhost:8080/ws'),

      debug: (str: string): void => {
        // Enable debug for troubleshooting
        console.log('STOMP: ' + str);
      },

      onConnect: (frame: any) => {
        this.connected = true;
        console.log('WebSocket connected:', frame);

        // Process any pending subscriptions
        this.processPendingSubscriptions();

        onConnect(frame);
      },

      onStompError: (frame: any) => {
        this.connected = false;
        console.error('WebSocket error:', frame);
        onError(frame);
      },

      onWebSocketClose: () => {
        this.connected = false;
        console.log('WebSocket connection closed');
        // Clear subscriptions on disconnect
        this.subscriptions.clear();
      },

      reconnectDelay: 5000, // Reconnect after 5 seconds
      heartbeatIncoming: 4000,
      heartbeatOutgoing: 4000,
    });

    // Activate the client
    this.stompClient.activate();
  }

  private processPendingSubscriptions(): void {
    console.log(`Processing ${this.pendingSubscriptions.length} pending subscriptions`);
    for (const pending of this.pendingSubscriptions) {
      this.subscribe(pending.destination, pending.callback);
    }
    this.pendingSubscriptions = [];
  }

  subscribe(destination: string, callback: MessageCallback): StompSubscription | null {
    if (this.stompClient && this.connected) {
      console.log('Subscribing to:', destination);
      const subscription = this.stompClient.subscribe(destination, callback);
      this.subscriptions.set(destination, subscription);
      return subscription;
    } else {
      console.warn('Cannot subscribe yet - queuing for later:', destination);
      // Queue the subscription for when we connect
      this.pendingSubscriptions.push({destination, callback});
      return null;
    }
  }

  send(destination: string, body: any = {}): void {
    if (this.stompClient && this.connected) {
      console.log('Sending to:', destination, body);
      this.stompClient.publish({
        destination: destination,
        body: JSON.stringify(body)
      });
    } else {
      console.warn('Cannot send - not connected. Destination:', destination);
      // You might want to queue messages here too
    }
  }

  unsubscribe(destination: string): void {
    const subscription = this.subscriptions.get(destination);
    if (subscription) {
      subscription.unsubscribe();
      this.subscriptions.delete(destination);
      console.log('Unsubscribed from:', destination);
    }
  }

  disconnect(): void {
    if (this.stompClient) {
      // Unsubscribe all
      this.subscriptions.forEach(sub => sub.unsubscribe());
      this.subscriptions.clear();

      this.stompClient.deactivate();
      console.log('WebSocket disconnected');
      this.connected = false;
    }
  }

  isConnected(): boolean {
    return this.connected && this.stompClient !== null && this.stompClient.connected;
  }

  // Retry connection if disconnected
  ensureConnected(onConnect: ConnectionCallback, onError: ErrorCallback): void {
    if (!this.isConnected() && !this.stompClient) {
      this.connect(onConnect, onError);
    }
  }
}

export const botWebSocketService = new BotWebSocketService();