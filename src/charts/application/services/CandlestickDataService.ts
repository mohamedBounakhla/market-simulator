// charts/application/services/CandlestickDataService.ts

import { ohlcApiClient } from '../../infrastructure/api/OhlcApiClient';
import { ChartCandlestick } from '../../domain/models/Candlestick';
import { Time } from 'lightweight-charts';

/**
 * Service for accessing and processing candlestick data from the API
 */
export class CandlestickDataService {
  // Cache for symbols and intervals
  private availableSymbolsCache: string[] | null = null;
  private availableIntervalsCache: Map<string, string[]> = new Map();
  // Cache for candlestick data to prevent losing data on change
  private candlestickCache: Map<string, ChartCandlestick[]> = new Map();

  /**
   * Get available symbols
   */
  public async getAvailableSymbols(): Promise<string[]> {
    // Use cached data if available
    if (this.availableSymbolsCache) {
      return [...this.availableSymbolsCache];
    }

    try {
      const symbols = await ohlcApiClient.getAvailableSymbols();
      this.availableSymbolsCache = symbols;
      return symbols;
    } catch (error) {
      console.error('Failed to fetch available symbols:', error);
      return ['BTC-USD']; // Fallback to a default symbol
    }
  }

  /**
   * Get available intervals for a symbol
   */
  public async getAvailableIntervals(symbol: string): Promise<string[]> {
    // Use cached data if available
    if (this.availableIntervalsCache.has(symbol)) {
      const intervals = this.availableIntervalsCache.get(symbol);
      if (intervals) {
        return [...intervals];
      }
    }

    try {
      const intervals = await ohlcApiClient.getAvailableIntervals(symbol);
      this.availableIntervalsCache.set(symbol, intervals);
      return intervals;
    } catch (error) {
      console.error(`Failed to fetch available intervals for ${symbol}:`, error);
      // Fallback to common intervals
      return ['5m', '15m', '1h', '1d'];
    }
  }

  /**
   * Get data for a specific symbol, timeframe and time range
   */
  public async getDataForRange(
    symbol: string,
    interval: string,
    range: 'all' | '1d' | '4h' | '1h' = 'all'
  ): Promise<ChartCandlestick[]> {
    // Validate inputs
    if (!symbol) {
      console.error('Symbol is required for getDataForRange');
      return [];
    }
    
    if (!interval) {
      console.error('Interval is required for getDataForRange');
      return [];
    }
    
    // Validate range parameter
    const validRanges = ['all', '1d', '4h', '1h'];
    if (!validRanges.includes(range)) {
      console.error(`Invalid range: ${range}. Using default 'all' instead.`);
      range = 'all';
    }
    
    // Create a cache key
    const cacheKey = `${symbol}-${interval}-${range}`;
    
    // Check if we have cached data
    if (this.candlestickCache.has(cacheKey)) {
      const cachedData = this.candlestickCache.get(cacheKey);
      if (cachedData) {
        return [...cachedData];
      }
    }
    
    // Calculate time range based on the selected range option
    const endTime = Date.now();
    let startTime: number;

    switch (range) {
      case '1h':
        startTime = endTime - 60 * 60 * 1000; // 1 hour ago
        break;
      case '4h':
        startTime = endTime - 4 * 60 * 60 * 1000; // 4 hours ago
        break;
      case '1d':
        startTime = endTime - 24 * 60 * 60 * 1000; // 1 day ago
        break;
      default:
        // For 'all', use a reasonable default (e.g., 1 week)
        startTime = endTime - 7 * 24 * 60 * 60 * 1000; // 1 week ago
        break;
    }

    try {
      // Fetch data from API
      const apiData = await ohlcApiClient.getCandlesticks(symbol, interval, startTime, endTime);
      
      if (!apiData || apiData.length === 0) {
        console.warn(`No data returned for ${symbol}/${interval} in the specified time range`);
        return [];
      }

      // Convert API data to chart-ready format
      const chartData = apiData.map(candle => ({
        // Convert timestamp from milliseconds to seconds for the chart
        time: Math.floor(candle.timestamp / 1000) as Time,
        open: candle.open || 0, // Default to 0 if null
        high: candle.high || 0,
        low: candle.low || 0,
        close: candle.close || 0,
        volume: candle.volume
      }));
      
      // Cache the data
      this.candlestickCache.set(cacheKey, chartData);
      
      return chartData;
    } catch (error) {
      console.error(`Failed to fetch candlestick data for ${symbol}/${interval}:`, error);
      return [];
    }
  }

  /**
   * Get the latest candlestick for a specific symbol and interval
   */
  public async getLatestCandlestick(
    symbol: string,
    interval: string
  ): Promise<ChartCandlestick | null> {
    try {
      const latestCandle = await ohlcApiClient.getLatestCandlestick(symbol, interval);
      
      if (!latestCandle) {
        return null;
      }
      
      const chartCandle = {
        time: Math.floor(latestCandle.timestamp / 1000) as Time,
        open: latestCandle.open || 0,
        high: latestCandle.high || 0,
        low: latestCandle.low || 0,
        close: latestCandle.close || 0,
        volume: latestCandle.volume
      };
      
      // Update cache with the latest candle
      const cacheKeys = Array.from(this.candlestickCache.keys())
        .filter(key => key.startsWith(`${symbol}-${interval}`));
      
      for (const key of cacheKeys) {
        const cachedData = this.candlestickCache.get(key);
        if (cachedData) {
          // Check if we already have this candle (by time)
          const existingIndex = cachedData.findIndex(c => c.time === chartCandle.time);
          
          if (existingIndex >= 0) {
            // Update existing candle
            cachedData[existingIndex] = chartCandle;
          } else {
            // Add new candle
            cachedData.push(chartCandle);
          }
        }
      }
      
      return chartCandle;
    } catch (error) {
      console.error(`Failed to fetch latest candlestick for ${symbol}/${interval}:`, error);
      return null;
    }
  }
  
  /**
   * Clear cached data for a specific symbol and interval
   */
  public clearCache(symbol?: string, interval?: string): void {
    if (!symbol && !interval) {
      // Clear all cache
      this.candlestickCache.clear();
      return;
    }
    
    // Clear specific cache entries
    const keysToRemove: string[] = [];
    
    for (const key of this.candlestickCache.keys()) {
      if (symbol && interval) {
        if (key.startsWith(`${symbol}-${interval}`)) {
          keysToRemove.push(key);
        }
      } else if (symbol) {
        if (key.startsWith(`${symbol}-`)) {
          keysToRemove.push(key);
        }
      } else if (interval) {
        if (key.includes(`-${interval}-`)) {
          keysToRemove.push(key);
        }
      }
    }
    
    keysToRemove.forEach(key => this.candlestickCache.delete(key));
  }
}

// Export a singleton instance
export const candlestickDataService = new CandlestickDataService();