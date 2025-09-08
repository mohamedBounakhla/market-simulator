// src/modules/trading/api/OrderApiClient.ts

import { apiV1Client } from '@/modules/shared/HttpClient';
import { authService } from '@/modules/auth/api/AuthService';

export interface OrderDto {
  id: string;
  orderId?: string;
  type: 'BUY' | 'SELL';
  status: 'OPEN' | 'FILLED' | 'CANCELLED' | 'CANCELED' | 'PENDING';
  symbol?: string;
  symbolCode?: string;
  price: number;
  quantity: number;
  filledQuantity?: number;
  createdAt?: number;
  timestamp?: number;
  portfolioId?: string;
  reservationId?: string;
}

export interface OrderFilters {
  status?: 'OPEN' | 'FILLED' | 'CANCELLED' | 'PENDING';
  type?: 'BUY' | 'SELL';
  symbol?: string;
}

/**
 * Order API Client
 * Works with portfolio endpoints only - no admin access required
 */
export class OrderApiClient {
  private orderCache: OrderDto[] = [];
  private lastFetchTime = 0;
  private readonly CACHE_DURATION = 10000; // 10 seconds cache

  /**
   * Fetch orders from portfolio snapshot ONLY
   * No admin endpoints required
   */
  public async fetchOrdersFromBackend(): Promise<OrderDto[]> {
    try {
      const portfolioId = authService.getPortfolioId();

      if (!portfolioId) {
        console.warn('No portfolio ID available');
        return [];
      }

      // Get portfolio snapshot which includes recent orders
      const snapshot = await apiV1Client.get<any>(`/portfolios/${portfolioId}/snapshot`);

      // Extract orders from snapshot if available
      if (snapshot && snapshot.orders) {
        return this.transformOrders(snapshot.orders);
      }

      // If no orders in snapshot, return empty array
      // We cannot fetch transaction history without admin access
      console.log('No orders found in portfolio snapshot');
      return [];

    } catch (error) {
      console.error('Failed to fetch orders from portfolio:', error);
      return [];
    }
  }

  /**
   * Transform backend orders to our format
   */
  private transformOrders(orders: any[]): OrderDto[] {
    if (!Array.isArray(orders)) return [];

    return orders.map(order => ({
      id: order.id || order.orderId || `ORDER-${Date.now()}-${Math.random()}`,
      orderId: order.orderId || order.id,
      type: (order.type || 'BUY').toUpperCase() as 'BUY' | 'SELL',
      status: this.normalizeStatus(order.status || 'PENDING'),
      symbol: order.symbolCode || order.symbol || 'BTC',
      symbolCode: order.symbolCode || order.symbol || 'BTC',
      price: parseFloat(order.price) || 0,
      quantity: parseFloat(order.quantity) || 0,
      filledQuantity: parseFloat(order.filledQuantity || order.executedQuantity) || 0,
      createdAt: order.createdAt ? new Date(order.createdAt).getTime() : Date.now(),
      timestamp: order.timestamp || order.createdAt || Date.now(),
      portfolioId: order.portfolioId || authService.getPortfolioId(),
      reservationId: order.reservationId
    }));
  }

  /**
   * Get a specific order by ID from cache
   */
  public async getOrder(orderId: string): Promise<OrderDto | null> {
    // Check cache first
    let order = this.orderCache.find(o => o.id === orderId || o.orderId === orderId);

    if (!order && this.isCacheStale()) {
      // Refresh cache if stale
      await this.listOrders();
      order = this.orderCache.find(o => o.id === orderId || o.orderId === orderId);
    }

    return order || null;
  }

  /**
   * List orders with optional filters
   */
  public async listOrders(filters?: OrderFilters): Promise<OrderDto[]> {
    // Refresh cache if stale
    if (this.isCacheStale()) {
      const backendOrders = await this.fetchOrdersFromBackend();

      // Merge with existing cache (keep any orders created locally)
      const mergedOrders = [...backendOrders];

      // Add any local orders that aren't in backend yet
      this.orderCache.forEach(cachedOrder => {
        if (!mergedOrders.find(o => o.id === cachedOrder.id)) {
          // Only keep recent local orders (last hour)
          const oneHourAgo = Date.now() - 60 * 60 * 1000;
          if ((cachedOrder.timestamp || 0) > oneHourAgo) {
            mergedOrders.push(cachedOrder);
          }
        }
      });

      this.orderCache = mergedOrders;
      this.lastFetchTime = Date.now();
    }

    let orders = [...this.orderCache];

    // Apply filters
    if (filters?.status) {
      orders = orders.filter(o => this.normalizeStatus(o.status) === filters.status);
    }
    if (filters?.type) {
      orders = orders.filter(o => o.type === filters.type);
    }
    if (filters?.symbol) {
      orders = orders.filter(o =>
        o.symbol === filters.symbol || o.symbolCode === filters.symbol
      );
    }

    // Sort by timestamp (newest first)
    orders.sort((a, b) => (b.timestamp || 0) - (a.timestamp || 0));

    return orders;
  }

  /**
   * Cancel an order (local cache update only)
   */
  public async cancelOrder(orderId: string): Promise<OrderDto> {
    const order = this.orderCache.find(o => o.id === orderId || o.orderId === orderId);

    if (!order) {
      throw new Error(`Order ${orderId} not found`);
    }

    // Update order status in cache
    order.status = 'CANCELLED';

    console.warn('Order cancellation is simulated locally. Backend implementation pending.');

    return order;
  }

  /**
   * Get all active (open/pending) orders
   */
  public async getActiveOrders(): Promise<OrderDto[]> {
    const orders = await this.listOrders();
    return orders.filter(o => {
      const status = this.normalizeStatus(o.status);
      return status === 'OPEN' || status === 'PENDING';
    });
  }

  /**
   * Get orders for current portfolio
   */
  public async getPortfolioOrders(portfolioId?: string, filters?: OrderFilters): Promise<OrderDto[]> {
    const actualPortfolioId = portfolioId || authService.getPortfolioId();

    if (!actualPortfolioId) {
      console.warn('No portfolio ID available');
      return [];
    }

    let orders = await this.listOrders(filters);

    // Filter by portfolio if specified
    if (actualPortfolioId) {
      orders = orders.filter(o =>
        !o.portfolioId || o.portfolioId === actualPortfolioId
      );
    }

    return orders;
  }

  /**
   * Add an order to the cache (called after placing orders)
   */
  public addOrderToCache(order: OrderDto): void {
    // Ensure order has unique ID
    if (!order.id) {
      order.id = `ORDER-${Date.now()}-${Math.random()}`;
    }

    // Remove existing order with same ID if exists
    this.orderCache = this.orderCache.filter(o =>
      o.id !== order.id && o.orderId !== order.orderId
    );

    // Add new order to beginning
    this.orderCache.unshift(order);

    // Keep cache size reasonable (max 100 orders)
    if (this.orderCache.length > 100) {
      this.orderCache = this.orderCache.slice(0, 100);
    }
  }

  /**
   * Clear the order cache
   */
  public clearCache(): void {
    this.orderCache = [];
    this.lastFetchTime = 0;
  }

  /**
   * Check if cache is stale
   */
  public isCacheStale(): boolean {
    return Date.now() - this.lastFetchTime > this.CACHE_DURATION;
  }

  /**
   * Normalize order status
   */
  private normalizeStatus(status: string): 'OPEN' | 'FILLED' | 'CANCELLED' | 'CANCELED' | 'PENDING' {
    const upperStatus = status?.toUpperCase();

    switch (upperStatus) {
      case 'OPEN':
        return 'OPEN';
      case 'PENDING':
        return 'PENDING';
      case 'FILLED':
      case 'COMPLETED':
      case 'COMPLETE':
      case 'EXECUTED':
        return 'FILLED';
      case 'CANCELLED':
      case 'CANCELED':
        return 'CANCELLED';
      default:
        return 'PENDING';
    }
  }

  /**
   * Update order in cache
   */
  public updateOrderInCache(orderId: string, updates: Partial<OrderDto>): void {
    const order = this.orderCache.find(o => o.id === orderId || o.orderId === orderId);
    if (order) {
      Object.assign(order, updates);
    }
  }

  /**
   * Simulate order execution for demo purposes
   * This should be removed when backend implements proper order tracking
   */
  public simulateOrderExecution(orderId: string): void {
    const order = this.orderCache.find(o => o.id === orderId || o.orderId === orderId);
    if (order && order.status === 'PENDING') {
      // Simulate partial or full execution
      const executionPercent = Math.random();
      if (executionPercent > 0.7) {
        // Full execution
        order.status = 'FILLED';
        order.filledQuantity = order.quantity;
      } else if (executionPercent > 0.3) {
        // Partial execution
        order.filledQuantity = order.quantity * executionPercent;
      }
    }
  }
}

// Export singleton instance
export const orderApiClient = new OrderApiClient();