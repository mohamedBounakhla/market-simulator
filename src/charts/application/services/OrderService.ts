// charts/application/services/OrderService.ts

import { Order, OrderType, OrderStatus } from '../../domain/models/Order';

/**
 * Service for managing orders
 */
export class OrderService {
  private orders: Order[] = [];
  
  /**
   * Get all orders
   */
  public getOrders(): Order[] {
    return [...this.orders];
  }
  
  /**
   * Get orders filtered by type
   */
  public getOrdersByType(type: OrderType): Order[] {
    return this.orders.filter(order => order.type === type);
  }
  
  /**
   * Get orders filtered by status
   */
  public getOrdersByStatus(status: OrderStatus): Order[] {
    return this.orders.filter(order => order.status === status);
  }
  
  /**
   * Create a new order
   */
  public createOrder(type: OrderType, price: number, amount: number): Order {
    const order: Order = {
      id: `order-${Date.now()}-${Math.random().toString(36).substring(2, 9)}`,
      type,
      status: OrderStatus.OPEN,
      price,
      amount,
      timestamp: Date.now(),
      completedAmount: 0
    };
    
    this.orders.push(order);
    return order;
  }
  
  /**
   * Cancel an order
   */
  public cancelOrder(orderId: string): Order | null {
    const order = this.orders.find(o => o.id === orderId);
    
    if (order && order.status === OrderStatus.OPEN) {
      order.status = OrderStatus.CANCELED;
      return order;
    }
    
    return null;
  }
  
  /**
   * Mark an order as filled
   */
  public fillOrder(orderId: string): Order | null {
    const order = this.orders.find(o => o.id === orderId);
    
    if (order && order.status === OrderStatus.OPEN) {
      order.status = OrderStatus.FILLED;
      order.completedAmount = order.amount;
      return order;
    }
    
    return null;
  }
  
  /**
   * Clear all orders (for testing)
   */
  public clearOrders(): void {
    this.orders = [];
  }
  
  /**
   * Generate sample orders for testing
   */
  public generateSampleOrders(symbol: string, timeframe: string, candlesticks: any[]): Order[] {
    // Clear existing orders
    this.clearOrders();
    
    if (!candlesticks || candlesticks.length < 10) {
      return [];
    }
    
    // Create sample buy and sell orders around the candlestick prices
    for (let i = 0; i < 5; i++) {
      // Random index within the last 80% of candlesticks
      const startIdx = Math.floor(candlesticks.length * 0.2);
      const idx = startIdx + Math.floor(Math.random() * (candlesticks.length - startIdx));
      const candle = candlesticks[idx];
      
      // Buy slightly below, sell slightly above
      const timestamp = (candle.time || candle.timestamp) * 1000; // Convert to ms if needed
      
      // Create buy order
      this.orders.push({
        id: `buy-${i}-${Date.now()}`,
        type: OrderType.BUY,
        status: OrderStatus.OPEN,
        price: candle.low * (0.98 + Math.random() * 0.01), // Buy slightly below low
        amount: 0.1 + Math.random() * 0.9,
        timestamp,
        completedAmount: 0
      });
      
      // Create sell order
      this.orders.push({
        id: `sell-${i}-${Date.now()}`,
        type: OrderType.SELL,
        status: OrderStatus.OPEN,
        price: candle.high * (1.01 + Math.random() * 0.01), // Sell slightly above high
        amount: 0.1 + Math.random() * 0.9,
        timestamp,
        completedAmount: 0
      });
    }
    
    return this.orders;
  }
}

// Export a singleton instance
export const orderService = new OrderService();