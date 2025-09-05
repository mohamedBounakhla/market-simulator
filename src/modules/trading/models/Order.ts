// src/modules/trading/models/Order.ts

/**
 * Enum for order types
 */
export enum OrderType {
  BUY = 'BUY',
  SELL = 'SELL'
}

/**
 * Enum for order status - Updated to include PENDING
 */
export enum OrderStatus {
  OPEN = 'OPEN',
  PENDING = 'PENDING',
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