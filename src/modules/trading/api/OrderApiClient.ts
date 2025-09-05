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
 * Since there's no direct /orders endpoint, we'll fetch from portfolio or internal endpoints
 */
export class OrderApiClient {
  private orderCache: OrderDto[] = [];
  private lastFetchTime = 0;
  private readonly CACHE_DURATION = 10000; // 10 seconds cache

  /**
   * Fetch orders from portfolio snapshot or internal transactions
   */
  public async fetchOrdersFromBackend(): Promise<OrderDto[]> {
    try {
      const portfolioId = authService.getPortfolioId();

      if (!portfolioId) {
        console.warn('No portfolio ID available');
        return [];
      }

      // Try to get portfolio snapshot which might include orders
      const snapshot = await apiV1Client.get<any>(`/portfolios/${portfolioId}/snapshot`);

      // Extract orders from snapshot if available
      if (snapshot && snapshot.orders) {
        return this.transformOrders(snapshot.orders);
      }

      // If no orders in snapshot, try internal transactions endpoint
      // This requires admin access, so it might fail for regular users
      try {
        const transactions = await apiV1Client.get<any>(
          '/internal/transactions/history',
          {
            from: new Date(Date.now() - 7 * 24 * 60 * 60 * 1000).toISOString(), // Last 7 days
            to: new Date().toISOString()
          }
        );

        if (transactions && Array.isArray(transactions)) {
          return this.transformTransactionsToOrders(transactions);
        }
      } catch (error) {
        console.log('Could not fetch from internal endpoints (requires admin)');
      }

      return [];
    } catch (error) {
      console.error('Failed to fetch orders from backend:', error);
      return [];
    }
  }

  /**
   * Transform backend orders to our format
   */
  private transformOrders(orders: any[]): OrderDto[] {
    if (!Array.isArray(orders)) return [];

    return orders.map(order => ({
      id: order.id || order.orderId || `ORDER-${Date.now()}`,
      orderId: order.orderId || order.id,
      type: (order.executed_side || order.type || 'BUY').toUpperCase() as 'BUY' | 'SELL',
      status: this.normalizeStatus(order.status || 'PENDING'),
      symbol: order.symbol_code || order.symbolCode || order.symbol || 'BTC',
      symbolCode: order.symbol_code || order.symbolCode || order.symbol || 'BTC',
      price: parseFloat(order.price) || 0,
      quantity: parseFloat(order.quantity) || 0,
      filledQuantity: parseFloat(order.filledQuantity || order.executed_quantity) || 0,
      createdAt: order.created_at ? new Date(order.created_at).getTime() : Date.now(),
      timestamp: order.updated_at ? new Date(order.updated_at).getTime() : Date.now(),
      portfolioId: order.portfolio_id || order.portfolioId,
      reservationId: order.reservation_id || order.reservationId
    }));
  }

  /**
   * Transform transaction history to orders
   */
  private transformTransactionsToOrders(transactions: any[]): OrderDto[] {
    return transactions.map(tx => ({
      id: tx.id || `TX-${tx.buy_order_id || tx.sell_order_id}`,
      orderId: tx.buy_order_id || tx.sell_order_id,
      type: tx.buy_order_id ? 'BUY' : 'SELL',
      status: 'FILLED' as const,
      symbol: tx.symbol_code || tx.symbolCode || 'BTC',
      symbolCode: tx.symbol_code || tx.symbolCode || 'BTC',
      price: parseFloat(tx.price) || parseFloat(tx.total_value) / parseFloat(tx.quantity),
      quantity: parseFloat(tx.quantity) || 0,
      filledQuantity: parseFloat(tx.quantity) || 0,
      createdAt: tx.created_at ? new Date(tx.created_at).getTime() : Date.now(),
      timestamp: tx.created_at ? new Date(tx.created_at).getTime() : Date.now(),
      portfolioId: authService.getPortfolioId() || ''
    }));
  }

  /**
   * Get a specific order by ID from cache or fetch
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
          mergedOrders.push(cachedOrder);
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

    return orders;
  }

  /**
   * Cancel an order (update local cache only since no backend endpoint)
   */
  public async cancelOrder(orderId: string): Promise<OrderDto> {
    const order = this.orderCache.find(o => o.id === orderId || o.orderId === orderId);

    if (!order) {
      throw new Error(`Order ${orderId} not found`);
    }

    // Update order status in cache
    order.status = 'CANCELLED';

    console.warn('Order cancellation is not implemented in backend. Updated cache only.');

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
   * Add an order to the cache (called after placing orders through portfolio)
   */
  public addOrderToCache(order: OrderDto): void {
    // Remove existing order with same ID if exists
    this.orderCache = this.orderCache.filter(o =>
      o.id !== order.id && o.orderId !== order.orderId
    );

    // Add new order
    this.orderCache.unshift(order);

    // Keep cache size reasonable (max 100 orders)
    if (this.orderCache.length > 100) {
      this.orderCache = this.orderCache.slice(0, 100);
    }

    // Don't update lastFetchTime to force refresh on next list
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
   * Normalize order status to handle different spellings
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
}

// Export singleton instance
export const orderApiClient = new OrderApiClient();