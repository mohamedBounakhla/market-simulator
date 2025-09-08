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
type CompletedCallback = (candle: any) => void;
type ConnectionCallback = () => void;
type ErrorCallback = (error: any) => void;

class OHLCWebSocketService {
  private stompClient: Client | null = null;
  private connected = false;
  private subscriptions: Map<string, StompSubscription> = new Map();
  private updateCallbacks: Map<string, UpdateCallback[]> = new Map();
  private completedCallbacks: Map<string, CompletedCallback[]> = new Map();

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
   */
  public subscribeToOHLC(
    symbol: string,
    interval: string,
    onUpdate: UpdateCallback,
    onCompleted?: CompletedCallback
  ): void {
    const updateTopic = `/topic/ohlc/${symbol}/${interval}`;
    const completeTopic = `/topic/ohlc/complete/${symbol}/${interval}`;

    // Store callbacks
    const updateKey = `${symbol}-${interval}`;
    if (!this.updateCallbacks.has(updateKey)) {
      this.updateCallbacks.set(updateKey, []);
    }
    this.updateCallbacks.get(updateKey)?.push(onUpdate);

    if (onCompleted) {
      if (!this.completedCallbacks.has(updateKey)) {
        this.completedCallbacks.set(updateKey, []);
      }
      this.completedCallbacks.get(updateKey)?.push(onCompleted);
    }

    if (!this.connected || !this.stompClient) {
      console.warn('Not connected, queuing subscription for', updateTopic);
      // Connect and retry
      this.connect(() => {
        this.subscribeToOHLC(symbol, interval, onUpdate, onCompleted);
      });
      return;
    }

    // Subscribe to real-time updates
    if (!this.subscriptions.has(updateTopic)) {
      console.log('Subscribing to OHLC updates:', updateTopic);

      const subscription = this.stompClient.subscribe(updateTopic, (message: IMessage) => {
        try {
          const data = JSON.parse(message.body);
          console.log('Received OHLC update:', data);

          // Call all registered callbacks
          const callbacks = this.updateCallbacks.get(updateKey) || [];
          callbacks.forEach(cb => cb(data));
        } catch (error) {
          console.error('Error processing OHLC update:', error);
        }
      });

      this.subscriptions.set(updateTopic, subscription);
    }

    // Subscribe to completed candles if callback provided
    if (onCompleted && !this.subscriptions.has(completeTopic)) {
      console.log('Subscribing to completed candles:', completeTopic);

      const completedSub = this.stompClient.subscribe(completeTopic, (message: IMessage) => {
        try {
          const data = JSON.parse(message.body);
          console.log('Candle completed:', data);

          // Call all registered callbacks
          const callbacks = this.completedCallbacks.get(updateKey) || [];
          callbacks.forEach(cb => cb(data));
        } catch (error) {
          console.error('Error processing completed candle:', error);
        }
      });

      this.subscriptions.set(completeTopic, completedSub);
    }
  }

  /**
   * Unsubscribe from OHLC updates
   */
  public unsubscribeFromOHLC(symbol: string, interval: string): void {
    const updateTopic = `/topic/ohlc/${symbol}/${interval}`;
    const completeTopic = `/topic/ohlc/complete/${symbol}/${interval}`;
    const updateKey = `${symbol}-${interval}`;

    // Unsubscribe from topics
    [updateTopic, completeTopic].forEach(topic => {
      const subscription = this.subscriptions.get(topic);
      if (subscription) {
        subscription.unsubscribe();
        this.subscriptions.delete(topic);
        console.log('Unsubscribed from:', topic);
      }
    });

    // Clear callbacks
    this.updateCallbacks.delete(updateKey);
    this.completedCallbacks.delete(updateKey);
  }

  /**
   * Request historical OHLC data
   */
  public requestHistoricalData(
    symbol: string,
    interval: string,
    from: Date,
    to: Date
  ): void {
    if (!this.connected || !this.stompClient) {
      console.warn('Not connected, cannot request historical data');
      return;
    }

    const destination = `/app/ohlc/${symbol}/${interval}/history`;
    const payload = {
      from: from.toISOString(),
      to: to.toISOString()
    };

    console.log('Requesting historical OHLC data:', destination, payload);

    this.stompClient.publish({
      destination,
      body: JSON.stringify(payload)
    });
  }

  /**
   * Request latest candle
   */
  public requestLatestCandle(symbol: string, interval: string): void {
    if (!this.connected || !this.stompClient) {
      console.warn('Not connected, cannot request latest candle');
      return;
    }

    const destination = `/app/ohlc/${symbol}/${interval}/latest`;

    console.log('Requesting latest candle:', destination);

    this.stompClient.publish({
      destination,
      body: '{}'
    });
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
      this.completedCallbacks.clear();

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