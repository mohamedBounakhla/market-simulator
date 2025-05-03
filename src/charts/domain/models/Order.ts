// charts/domain/models/Order.ts

/**
 * Enum for order types
 */
export enum OrderType {
  BUY = 'BUY',
  SELL = 'SELL'
}

/**
 * Enum for order status
 */
export enum OrderStatus {
  OPEN = 'OPEN',
  FILLED = 'FILLED',
  CANCELED = 'CANCELED'
}

/**
 * Interface for order data
 */
export interface Order {
  id: string;
  type: OrderType;
  status: OrderStatus;
  price: number;
  amount: number;
  timestamp: number;
  completedAmount: number;
}