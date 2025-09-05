// src/modules/trading/services/OrderService.ts - Updated version

import { Order, OrderType, OrderStatus } from '../models/Order';
import { orderApiClient } from '@/modules/trading/api/OrderApiClient';
import { portfolioApiClient } from '@/modules/portfolio/api/PortfolioApiClient';
import { authService } from '@/modules/auth/api/AuthService';
import { ApiError } from '@/modules/shared/HttpClient';

export interface OrderError {
  message: string;
  type: 'INSUFFICIENT_FUNDS' | 'INSUFFICIENT_ASSETS' | 'AUTH_ERROR' | 'NETWORK_ERROR' | 'UNKNOWN';
}

export class OrderService {
  private cachedOrders: Order[] = [];
  private currentPortfolioId: string | null = null;
  private initialized = false;

  /**
   * Initialize the service and fetch existing orders
   */
  public async initialize(): Promise<void> {
    this.currentPortfolioId = authService.getPortfolioId();

    if (this.currentPortfolioId && !this.initialized) {
      console.log('Initializing OrderService with portfolio:', this.currentPortfolioId);
      await this.fetchOrders();
      this.initialized = true;

      // Set up periodic refresh every 30 seconds
      setInterval(() => {
        if (authService.isAuthenticated()) {
          this.fetchOrders().catch(console.error);
        }
      }, 30000);
    }
  }

  /**
   * Get all cached orders
   */
  public getOrders(): Order[] {
    // If not initialized, trigger initialization
    if (!this.initialized && authService.isAuthenticated()) {
      this.initialize().catch(console.error);
    }
    return [...this.cachedOrders];
  }

  /**
   * Get orders filtered by type
   */
  public getOrdersByType(type: OrderType): Order[] {
    return this.getOrders().filter(order => order.type === type);
  }

  /**
   * Get orders filtered by status
   */
  public getOrdersByStatus(status: OrderStatus): Order[] {
    return this.getOrders().filter(order => order.status === status);
  }

  /**
   * Get active (open/pending) orders
   */
  public getActiveOrders(): Order[] {
    return this.getOrders().filter(order =>
      order.status === OrderStatus.OPEN || order.status === OrderStatus.PENDING
    );
  }

  /**
   * Fetch orders from backend
   */
  public async fetchOrders(): Promise<Order[]> {
    try {
      if (!authService.isAuthenticated()) {
        console.warn('Not authenticated - cannot fetch orders');
        this.cachedOrders = [];
        return [];
      }

      console.log('Fetching orders from backend...');
      const backendOrders = await orderApiClient.listOrders();
      console.log(`Fetched ${backendOrders.length} orders from backend`);

      this.cachedOrders = backendOrders.map(dto => this.transformBackendOrder(dto));
      return [...this.cachedOrders];
    } catch (error) {
      console.error('Failed to fetch orders:', error);
      return this.cachedOrders; // Return cached orders on error
    }
  }

  /**
   * Fetch active orders only
   */
  public async fetchActiveOrders(): Promise<Order[]> {
    try {
      if (!authService.isAuthenticated()) {
        console.warn('Not authenticated - cannot fetch active orders');
        return [];
      }

      const activeOrders = await orderApiClient.getActiveOrders();
      const transformedOrders = activeOrders.map(dto => this.transformBackendOrder(dto));

      this.mergeOrdersIntoCache(transformedOrders);

      return transformedOrders;
    } catch (error) {
      console.error('Failed to fetch active orders:', error);
      return this.getActiveOrders(); // Return cached active orders
    }
  }

  /**
   * Create a new order with better error handling
   */
  public async createOrder(
    type: OrderType,
    price: number,
    amount: number,
    symbol = 'BTC',
    currency = 'USD'
  ): Promise<Order> {
    if (!authService.isAuthenticated()) {
      throw this.createOrderError('Not authenticated. Please login first.', 'AUTH_ERROR');
    }

    const portfolioId = authService.getPortfolioId();
    if (!portfolioId) {
      throw this.createOrderError('No portfolio ID available. Please login again.', 'AUTH_ERROR');
    }

    try {
      console.log(`Creating ${type} order:`, { symbol, price, amount, currency });

      let response;

      if (type === OrderType.BUY || type === 'BUY' as any) {
        response = await portfolioApiClient.placeBuyOrder(
          portfolioId,
          symbol,
          price,
          currency,
          amount
        );
      } else {
        response = await portfolioApiClient.placeSellOrder(
          portfolioId,
          symbol,
          price,
          currency,
          amount
        );
      }

      const order: Order = {
        id: response.orderId || `order-${Date.now()}`,
        type: type as any,
        status: this.mapBackendStatus(response.status),
        price,
        amount,
        timestamp: response.timestamp || Date.now(),
        completedAmount: 0
      };

      // Add to cache and also add to orderApiClient cache
      this.cachedOrders.unshift(order);
      orderApiClient.addOrderToCache({
        id: order.id,
        type: type as any,
        status: order.status as any,
        symbol: symbol,
        symbolCode: symbol,
        price: price,
        quantity: amount,
        timestamp: order.timestamp,
        portfolioId: portfolioId
      });

      // Refresh orders after a short delay to get the backend state
      setTimeout(() => {
        this.fetchOrders().catch(console.error);
      }, 1000);

      return order;
    } catch (error: any) {
      console.error('Failed to create order:', error);

      // Handle ApiError from our HttpClient
      if (error instanceof ApiError) {
        const message = error.message;

        // Determine error type based on message content
        if (message.includes('Insufficient funds')) {
          throw this.createOrderError(message, 'INSUFFICIENT_FUNDS');
        } else if (message.includes('Insufficient assets')) {
          throw this.createOrderError(message, 'INSUFFICIENT_ASSETS');
        } else if (error.statusCode === 401 || message.includes('401') || message.includes('Unauthorized')) {
          throw this.createOrderError('Authentication failed. Please login again.', 'AUTH_ERROR');
        } else {
          throw this.createOrderError(message, 'UNKNOWN');
        }
      }

      // Handle other error types
      if (error.message?.includes('401') || error.message?.includes('Unauthorized')) {
        throw this.createOrderError('Authentication failed. Please login again.', 'AUTH_ERROR');
      }

      // Default error
      throw this.createOrderError(
        error.message || 'Failed to create order. Please try again.',
        'UNKNOWN'
      );
    }
  }

  /**
   * Cancel an order
   */
  public async cancelOrder(orderId: string): Promise<Order | null> {
    try {
      if (!authService.isAuthenticated()) {
        throw this.createOrderError('Not authenticated. Please login first.', 'AUTH_ERROR');
      }

      const cancelledDto = await orderApiClient.cancelOrder(orderId);
      const cancelledOrder = this.transformBackendOrder(cancelledDto);

      const index = this.cachedOrders.findIndex(o => o.id === orderId);
      if (index >= 0) {
        this.cachedOrders[index] = cancelledOrder;
      }

      return cancelledOrder;
    } catch (error: any) {
      console.error('Failed to cancel order:', error);

      if (error instanceof ApiError && error.statusCode === 401) {
        throw this.createOrderError('Authentication failed. Please login again.', 'AUTH_ERROR');
      }

      throw this.createOrderError(
        error.message || 'Failed to cancel order. Please try again.',
        'UNKNOWN'
      );
    }
  }

  /**
   * Create a structured error object
   */
  private createOrderError(message: string, type: OrderError['type']): OrderError {
    return { message, type };
  }

  /**
   * Clear all cached orders
   */
  public clearOrders(): void {
    this.cachedOrders = [];
    this.initialized = false;
    orderApiClient.clearCache();
  }

  /**
   * Refresh orders from backend
   */
  public async refreshOrders(): Promise<void> {
    await this.fetchOrders();
  }

  /**
   * Transform backend order DTO to domain model
   */
  private transformBackendOrder(dto: any): Order {
    // Map status including PENDING
    const status: OrderStatus | 'PENDING' = this.mapBackendStatus(dto.status);

    return {
      id: dto.id || dto.orderId,
      type: dto.type as OrderType,
      status: status as OrderStatus,
      price: dto.price,
      amount: dto.quantity || dto.amount,
      timestamp: dto.createdAt || dto.timestamp || Date.now(),
      completedAmount: dto.filledQuantity || dto.completedAmount || 0
    };
  }

  /**
   * Map backend status to our OrderStatus enum
   */
  private mapBackendStatus(status: string): OrderStatus {
    const upperStatus = status?.toUpperCase();

    switch (upperStatus) {
      case 'OPEN':
        return OrderStatus.OPEN;
      case 'PENDING':
        return 'PENDING' as any; // We'll handle this separately
      case 'FILLED':
      case 'COMPLETED':
      case 'COMPLETE':
        return OrderStatus.FILLED;
      case 'CANCELLED':
      case 'CANCELED':
        return OrderStatus.CANCELED;
      default:
        return OrderStatus.OPEN;
    }
  }

  /**
   * Merge new orders into cache, updating existing ones
   */
  private mergeOrdersIntoCache(newOrders: Order[]): void {
    for (const newOrder of newOrders) {
      const existingIndex = this.cachedOrders.findIndex(o => o.id === newOrder.id);

      if (existingIndex >= 0) {
        this.cachedOrders[existingIndex] = newOrder;
      } else {
        this.cachedOrders.unshift(newOrder);
      }
    }

    this.cachedOrders.sort((a, b) => b.timestamp - a.timestamp);
  }

  /**
   * Check if service is ready (authenticated and initialized)
   */
  public isReady(): boolean {
    return authService.isAuthenticated() && this.currentPortfolioId !== null && this.initialized;
  }

  /**
   * Handle authentication change
   */
  public onAuthenticationChange(authenticated: boolean, portfolioId?: string | null): void {
    if (authenticated && portfolioId) {
      this.currentPortfolioId = portfolioId;
      this.initialized = false;
      this.initialize().catch(console.error);
    } else {
      this.currentPortfolioId = null;
      this.initialized = false;
      this.clearOrders();
    }
  }
}

// Export singleton instance
export const orderService = new OrderService();

// Auto-initialize when authenticated
if (authService.isAuthenticated()) {
  orderService.initialize().catch(console.error);
}