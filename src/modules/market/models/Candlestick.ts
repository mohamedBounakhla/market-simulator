// charts/domain/models/Candlestick.ts
import { Time } from 'lightweight-charts';

/**
 * Time interval for candlestick data
 */
export enum TimeInterval {
  ONE_MINUTE = '1m',
  FIVE_MINUTES = '5m',
  FIFTEEN_MINUTES = '15m',
  THIRTY_MINUTES = '30m',
  ONE_HOUR = '1h',
  FOUR_HOURS = '4h',
  ONE_DAY = '1d',
  ONE_WEEK = '1w',
  ONE_MONTH = '1M'
}

/**
 * Interface for chart-ready candlestick data for internal use
 */
export interface ChartCandlestick {
  time: Time;  // Using Time type from lightweight-charts
  open: number;
  high: number;
  low: number;
  close: number;
  volume?: number;
}

