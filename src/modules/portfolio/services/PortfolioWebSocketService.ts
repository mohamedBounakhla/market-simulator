// src/modules/portfolio/services/PortfolioWebSocketService.ts

import SockJS from 'sockjs-client';
import { Client, IMessage, StompSubscription } from '@stomp/stompjs';

export interface PortfolioUpdate {
  portfolioId: string;
  updateType: 'CASH_CHANGE' | 'POSITION_CHANGE' | 'ORDER_UPDATE' | 'FULL_UPDATE';
  cashBalances?: Record<string, any>;
  assetPositions?: Record<string, number>;
  timestamp: string;
}

type UpdateCallback = (update: PortfolioUpdate) => void;
type SnapshotCallback = (snapshot: any) => void;

class PortfolioWebSocketService {
  private stompClient: Client | null = null;
  private connected = false;
  private subscriptions: Map<string, StompSubscription> = new Map();
  private updateCallbacks: Map<string, UpdateCallback[]> = new Map();
  private snapshotCallbacks: Map<string, SnapshotCallback[]> = new Map();

  public connect(onConnect?: () => void, onError?: (error: any) => void): void {
    if (this.stompClient && this.connected) {
      console.log('Already connected to Portfolio WebSocket');
      onConnect?.();
      return;
    }

    this.stompClient = new Client({
      // Use the portfolio endpoint from your backend config
      webSocketFactory: () => new SockJS('http://localhost:8080/ws/portfolio'),

      debug: (str: string): void => {
        if (str.includes('portfolio')) {
          console.log('Portfolio WS:', str);
        }
      },

      onConnect: (frame: any) => {
        this.connected = true;
        console.log('Portfolio WebSocket connected');
        onConnect?.();
      },

      onStompError: (frame: any) => {
        this.connected = false;
        console.error('Portfolio WebSocket error:', frame);
        onError?.(frame);
      },

      onWebSocketClose: () => {
        this.connected = false;
        console.log('Portfolio WebSocket closed');
        this.handleDisconnect();
      },

      reconnectDelay: 5000,
      heartbeatIncoming: 4000,
      heartbeatOutgoing: 4000,
    });

    this.stompClient.activate();
  }

  public subscribeToPortfolio(
    portfolioId: string,
    onUpdate?: UpdateCallback,
    onSnapshot?: SnapshotCallback
  ): void {
    if (!this.connected || !this.stompClient) {
      console.warn('Not connected, queuing subscription for portfolio:', portfolioId);
      this.connect(() => {
        this.subscribeToPortfolio(portfolioId, onUpdate, onSnapshot);
      });
      return;
    }

    const updateTopic = `/topic/portfolio/${portfolioId}`;

    // Store callbacks
    if (onUpdate) {
      if (!this.updateCallbacks.has(portfolioId)) {
        this.updateCallbacks.set(portfolioId, []);
      }
      this.updateCallbacks.get(portfolioId)?.push(onUpdate);
    }

    if (onSnapshot) {
      if (!this.snapshotCallbacks.has(portfolioId)) {
        this.snapshotCallbacks.set(portfolioId, []);
      }
      this.snapshotCallbacks.get(portfolioId)?.push(onSnapshot);
    }

    // Subscribe to updates
    if (!this.subscriptions.has(updateTopic)) {
      console.log('Subscribing to portfolio updates:', updateTopic);

      const subscription = this.stompClient.subscribe(updateTopic, (message: IMessage) => {
        try {
          const data = JSON.parse(message.body);
          console.log('Received portfolio update:', data);

          // Check if it's a full snapshot or an update
          if (data.portfolioId && data.updateType) {
            // It's an update
            const callbacks = this.updateCallbacks.get(portfolioId) || [];
            callbacks.forEach(cb => cb(data));
          } else if (data.cashBalances || data.positions) {
            // It's a snapshot
            const callbacks = this.snapshotCallbacks.get(portfolioId) || [];
            callbacks.forEach(cb => cb(data));
          }
        } catch (error) {
          console.error('Error processing portfolio update:', error);
        }
      });

      this.subscriptions.set(updateTopic, subscription);
    }

    // Request initial snapshot
    this.requestSnapshot(portfolioId);
  }

  public requestSnapshot(portfolioId: string): void {
    if (!this.connected || !this.stompClient) {
      console.warn('Not connected, cannot request snapshot');
      return;
    }

    const destination = `/app/portfolio/${portfolioId}/refresh`;
    console.log('Requesting portfolio snapshot:', destination);

    this.stompClient.publish({
      destination,
      body: portfolioId
    });
  }

  public unsubscribeFromPortfolio(portfolioId: string): void {
    const updateTopic = `/topic/portfolio/${portfolioId}`;

    const subscription = this.subscriptions.get(updateTopic);
    if (subscription) {
      subscription.unsubscribe();
      this.subscriptions.delete(updateTopic);
      console.log('Unsubscribed from portfolio:', portfolioId);
    }

    this.updateCallbacks.delete(portfolioId);
    this.snapshotCallbacks.delete(portfolioId);
  }

  public disconnect(): void {
    if (this.stompClient) {
      this.subscriptions.forEach(sub => sub.unsubscribe());
      this.subscriptions.clear();
      this.updateCallbacks.clear();
      this.snapshotCallbacks.clear();

      this.stompClient.deactivate();
      this.stompClient = null;
      this.connected = false;

      console.log('Portfolio WebSocket disconnected');
    }
  }

  public isConnected(): boolean {
    return this.connected && this.stompClient !== null;
  }

  private handleDisconnect(): void {
    this.subscriptions.clear();

    // Attempt to reconnect after 3 seconds
    setTimeout(() => {
      if (!this.connected) {
        console.log('Attempting to reconnect Portfolio WebSocket...');
        this.connect();
      }
    }, 3000);
  }
}

export const portfolioWebSocketService = new PortfolioWebSocketService();