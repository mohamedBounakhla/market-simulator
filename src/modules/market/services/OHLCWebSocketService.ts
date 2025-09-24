// src/modules/market/services/OHLCWebSocketService.ts

import SockJS from 'sockjs-client';
import { Client, IMessage, StompSubscription } from '@stomp/stompjs';

export interface OHLCUpdate {
  symbol: string;
  interval: string;
  candle: {
    time: string;
    open: number;
    high: number;
    low: number;
    close: number;
    volume: number;
  };
  timestamp: string;
}

type UpdateCallback = (update: OHLCUpdate) => void;
type DataCallback = (data: any[]) => void;
type ConnectionCallback = () => void;
type ErrorCallback = (error: any) => void;

class OHLCWebSocketService {
  private stompClient: Client | null = null;
  private connected = false;
  private subscriptions: Map<string, StompSubscription> = new Map();
  private updateCallbacks: Map<string, UpdateCallback[]> = new Map();

  /**
   * Connect to WebSocket
   */
  public connect(onConnect?: ConnectionCallback, onError?: ErrorCallback): void {
    if (this.stompClient && this.connected) {
      console.log('Already connected to OHLC WebSocket');
      onConnect?.();
      return;
    }

    this.stompClient = new Client({
      // Use the market-data endpoint as shown in your config
      webSocketFactory: () => new SockJS('http://localhost:8080/ws/market-data'),

      debug: (str: string): void => {
        if (str.includes('OHLC') || str.includes('candle')) {
          console.log('OHLC WS:', str);
        }
      },

      onConnect: (frame: any) => {
        this.connected = true;
        console.log('OHLC WebSocket connected');
        onConnect?.();
      },

      onStompError: (frame: any) => {
        this.connected = false;
        console.error('OHLC WebSocket error:', frame);
        onError?.(frame);
      },

      onWebSocketClose: () => {
        this.connected = false;
        console.log('OHLC WebSocket closed');
        this.handleDisconnect();
      },

      reconnectDelay: 5000,
      heartbeatIncoming: 4000,
      heartbeatOutgoing: 4000,
    });

    this.stompClient.activate();
  }

  /**
   * Subscribe to OHLC updates for a symbol and interval
   * Backend provides initial data on subscription via @SubscribeMapping
   */
  public subscribeToOHLC(
    symbol: string,
    interval: string,
    onUpdate: UpdateCallback,
    onInitialData?: DataCallback
  ): void {
    const topic = `/topic/ohlc/${symbol}/${interval}`;
    const key = `${symbol}-${interval}`;

    // Store callbacks
    if (!this.updateCallbacks.has(key)) {
      this.updateCallbacks.set(key, []);
    }
    this.updateCallbacks.get(key)?.push(onUpdate);

    if (!this.connected || !this.stompClient) {
      console.warn('Not connected, queuing subscription for', topic);
      // Connect and retry
      this.connect(() => {
        this.subscribeToOHLC(symbol, interval, onUpdate, onInitialData);
      });
      return;
    }

    // Subscribe to real-time updates
    if (!this.subscriptions.has(topic)) {
      console.log('Subscribing to OHLC updates:', topic);

      const subscription = this.stompClient.subscribe(topic, (message: IMessage) => {
        try {
          const data = JSON.parse(message.body);
          console.log('Received OHLC data:', data);

          // Check if it's initial data (array) or update (single object)
          if (Array.isArray(data)) {
            // Initial data from @SubscribeMapping
            onInitialData?.(data);
          } else {
            // Real-time update
            const callbacks = this.updateCallbacks.get(key) || [];
            callbacks.forEach(cb => cb(data));
          }
        } catch (error) {
          console.error('Error processing OHLC message:', error);
        }
      });

      this.subscriptions.set(topic, subscription);
    }
  }

  /**
   * Subscribe to order book updates
   */
  public subscribeToOrderBook(
    symbol: string,
    onUpdate: (data: any) => void
  ): void {
    const topic = `/topic/orderbook/${symbol}`;

    if (!this.connected || !this.stompClient) {
      console.warn('Not connected, queuing subscription for', topic);
      this.connect(() => {
        this.subscribeToOrderBook(symbol, onUpdate);
      });
      return;
    }

    if (!this.subscriptions.has(topic)) {
      console.log('Subscribing to order book:', topic);

      const subscription = this.stompClient.subscribe(topic, (message: IMessage) => {
        try {
          const data = JSON.parse(message.body);
          console.log('Received order book update:', data);
          onUpdate(data);
        } catch (error) {
          console.error('Error processing order book update:', error);
        }
      });

      this.subscriptions.set(topic, subscription);
    }
  }

  /**
   * Subscribe to ticker updates (best bid/ask)
   */
  public subscribeToTicker(
    symbol: string,
    onUpdate: (data: any) => void
  ): void {
    const topic = `/topic/ticker/${symbol}`;

    if (!this.connected || !this.stompClient) {
      console.warn('Not connected, queuing subscription for', topic);
      this.connect(() => {
        this.subscribeToTicker(symbol, onUpdate);
      });
      return;
    }

    if (!this.subscriptions.has(topic)) {
      console.log('Subscribing to ticker:', topic);

      const subscription = this.stompClient.subscribe(topic, (message: IMessage) => {
        try {
          const data = JSON.parse(message.body);
          console.log('Received ticker update:', data);
          onUpdate(data);
        } catch (error) {
          console.error('Error processing ticker update:', error);
        }
      });

      this.subscriptions.set(topic, subscription);
    }
  }

  /**
   * Request order book snapshot (client-initiated)
   */
  public requestOrderBookSnapshot(symbol: string): void {
    if (!this.connected || !this.stompClient) {
      console.warn('Not connected, cannot request snapshot');
      return;
    }

    const destination = `/app/orderbook/${symbol}`;
    console.log('Requesting order book snapshot:', destination);

    this.stompClient.publish({
      destination,
      body: '{}'
    });
  }

  /**
   * Unsubscribe from OHLC updates
   */
  public unsubscribeFromOHLC(symbol: string, interval: string): void {
    const topic = `/topic/ohlc/${symbol}/${interval}`;
    const key = `${symbol}-${interval}`;

    const subscription = this.subscriptions.get(topic);
    if (subscription) {
      subscription.unsubscribe();
      this.subscriptions.delete(topic);
      console.log('Unsubscribed from:', topic);
    }

    this.updateCallbacks.delete(key);
  }

  /**
   * Unsubscribe from order book
   */
  public unsubscribeFromOrderBook(symbol: string): void {
    const topic = `/topic/orderbook/${symbol}`;

    const subscription = this.subscriptions.get(topic);
    if (subscription) {
      subscription.unsubscribe();
      this.subscriptions.delete(topic);
      console.log('Unsubscribed from order book:', topic);
    }
  }

  /**
   * Disconnect from WebSocket
   */
  public disconnect(): void {
    if (this.stompClient) {
      // Unsubscribe all
      this.subscriptions.forEach(sub => sub.unsubscribe());
      this.subscriptions.clear();
      this.updateCallbacks.clear();

      this.stompClient.deactivate();
      this.stompClient = null;
      this.connected = false;

      console.log('OHLC WebSocket disconnected');
    }
  }

  /**
   * Check if connected
   */
  public isConnected(): boolean {
    return this.connected && this.stompClient !== null;
  }

  /**
   * Handle disconnection
   */
  private handleDisconnect(): void {
    // Clear subscriptions but keep callbacks for reconnection
    this.subscriptions.clear();

    // Attempt to reconnect after 3 seconds
    setTimeout(() => {
      if (!this.connected) {
        console.log('Attempting to reconnect OHLC WebSocket...');
        this.connect();
      }
    }, 3000);
  }
}

// Export singleton instance
export const ohlcWebSocketService = new OHLCWebSocketService();