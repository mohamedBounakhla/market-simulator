// charts/infrastructure/api/OhlcApiClient.ts

/**
 * Interface for candlestick data returned from the API
 */
export interface ApiCandlestickData {
  id: string;
  timestamp: number;
  interval: string;
  open: number;
  high: number;
  low: number;
  close: number;
  volume: number;
  tradeCount: number;
}

/**
 * Client for interacting with the ms-back OHLC API
 */
export class OhlcApiClient {
  private readonly baseUrl: string;

  /**
   * Creates a new OhlcApiClient instance
   * @param baseUrl The base URL of the API
   */
  constructor(baseUrl = 'http://localhost:3000/api/ohlc') {
    this.baseUrl = baseUrl;
    console.log("OhlcApiClient initialized with baseUrl:", baseUrl);
  }

  /**
   * Gets available symbols
   * @returns A promise resolving to an array of symbol strings
   */
  public async getAvailableSymbols(): Promise<string[]> {
    try {
      console.log("Fetching available symbols");
      const response = await fetch(`${this.baseUrl}/symbols`);
      
      if (!response.ok) {
        throw new Error(`Failed to fetch symbols: ${response.statusText}`);
      }
      
      const symbols = await response.json();
      console.log("Available symbols:", symbols);
      
      if (!symbols || !Array.isArray(symbols) || symbols.length === 0) {
        console.warn("API returned no symbols, using mock symbols");
        return ["BTC-USD", "ETH-USD", "SOL-USD", "DOGE-USD", "XRP-USD"];
      }
      
      return symbols;
    } catch (error) {
      console.error('Error fetching symbols:', error);
      console.warn("Using mock symbols due to error");
      return ["BTC-USD", "ETH-USD", "SOL-USD", "DOGE-USD", "XRP-USD"];
    }
  }

  /**
   * Gets available intervals for a symbol
   * @param symbol The trading symbol/instrument
   * @returns A promise resolving to an array of interval strings
   */
  public async getAvailableIntervals(symbol: string): Promise<string[]> {
    try {
      console.log(`Fetching available intervals for symbol: ${symbol}`);
      const response = await fetch(`${this.baseUrl}/intervals?symbol=${encodeURIComponent(symbol)}`);
      
      if (!response.ok) {
        throw new Error(`Failed to fetch intervals: ${response.statusText}`);
      }
      
      const intervals = await response.json();
      console.log("Available intervals:", intervals);
      
      if (!intervals || !Array.isArray(intervals) || intervals.length === 0) {
        console.warn("API returned no intervals, using mock intervals");
        return ["1m", "5m", "15m", "30m", "1h", "4h", "1d", "1w", "1M"];
      }
      
      return intervals;
    } catch (error) {
      console.error(`Error fetching intervals for ${symbol}:`, error);
      console.warn("Using mock intervals due to error");
      return ["1m", "5m", "15m", "30m", "1h", "4h", "1d", "1w", "1M"];
    }
  }

  /**
   * Gets candlestick data for a specific symbol, time range, and interval
   * @param symbol The trading symbol/instrument
   * @param interval The time interval
   * @param startTime The start of the time range (Unix timestamp in ms)
   * @param endTime The end of the time range (Unix timestamp in ms)
   * @returns A promise resolving to an array of candlestick data
   */
  public async getCandlesticks(
    symbol: string,
    interval: string,
    startTime: number,
    endTime: number
  ): Promise<ApiCandlestickData[]> {
    try {
      const url = new URL(`${this.baseUrl}/candlesticks`);
      url.searchParams.append('symbol', symbol);
      url.searchParams.append('interval', interval);
      url.searchParams.append('startTime', startTime.toString());
      url.searchParams.append('endTime', endTime.toString());

      console.log("Fetching candlesticks from URL:", url.toString());
      
      const response = await fetch(url.toString());
      console.log("Response status:", response.status, response.statusText);
      
      if (!response.ok) {
        throw new Error(`Failed to fetch candlesticks: ${response.statusText}`);
      }

      const data = await response.json();
      console.log("API response data:", data && data.length ? `${data.length} candlesticks` : "empty data");
      
      // For debugging purposes, generate random data if the API returns empty
      if (!data || data.length === 0) {
        console.warn("API returned no data, generating mock data for testing");
        return this.generateMockData(symbol, interval, startTime, endTime, 20);
      }
      
      return data;
    } catch (error) {
      console.error(`Error fetching candlesticks for ${symbol}/${interval}:`, error);
      
      // Return mock data in case of error for testing purposes
      console.warn("Error occurred, generating mock data for testing");
      return this.generateMockData(symbol, interval, startTime, endTime, 20);
    }
  }
  
  /**
   * Generates mock candlestick data for testing purposes
   * Only used when the API doesn't return data
   */
  private generateMockData(
    symbol: string,
    interval: string,
    startTime: number,
    endTime: number,
    count: number
  ): ApiCandlestickData[] {
    const data: ApiCandlestickData[] = [];
    const timeStep = (endTime - startTime) / count;
    let lastClose = 50000; // Start price for testing
    
    for (let i = 0; i < count; i++) {
      const timestamp = startTime + i * timeStep;
      const change = (Math.random() * 2 - 1) * 100; // Random price change
      const open = lastClose;
      const close = open + change;
      const high = Math.max(open, close) + Math.random() * 50;
      const low = Math.min(open, close) - Math.random() * 50;
      const volume = Math.floor(Math.random() * 10) + 1;
      
      data.push({
        id: `${symbol}-${interval}-${timestamp}`,
        timestamp,
        interval,
        open,
        high,
        low,
        close,
        volume,
        tradeCount: Math.floor(Math.random() * 100) + 1
      });
      
      lastClose = close;
    }
    
    return data;
  }

  /**
   * Gets the latest candlestick for a specific symbol and interval
   * @param symbol The trading symbol/instrument
   * @param interval The time interval
   * @returns A promise resolving to the latest candlestick or null if none exists
   */
  public async getLatestCandlestick(
    symbol: string,
    interval: string
  ): Promise<ApiCandlestickData | null> {
    try {
      const url = new URL(`${this.baseUrl}/latest`);
      url.searchParams.append('symbol', symbol);
      url.searchParams.append('interval', interval);

      console.log("Fetching latest candlestick from URL:", url.toString());
      
      const response = await fetch(url.toString());
      console.log("Response status:", response.status, response.statusText);
      
      if (!response.ok) {
        throw new Error(`Failed to fetch latest candlestick: ${response.statusText}`);
      }

      const data = await response.json();
      console.log("Latest candlestick data:", data || "null");
      
      if (!data) {
        console.warn("API returned no latest data, generating mock latest candlestick");
        return this.generateMockLatestCandlestick(symbol, interval);
      }
      
      return data;
    } catch (error) {
      console.error(`Error fetching latest candlestick for ${symbol}/${interval}:`, error);
      
      // Generate mock data for testing purposes
      console.warn("Error occurred, generating mock latest candlestick for testing");
      return this.generateMockLatestCandlestick(symbol, interval);
    }
  }
  
  /**
   * Generates a mock latest candlestick for testing purposes
   */
  private generateMockLatestCandlestick(symbol: string, interval: string): ApiCandlestickData {
    const timestamp = Date.now();
    const basePrice = 50000 + (Math.random() * 2000 - 1000);
    const change = (Math.random() * 2 - 1) * 50;
    const open = basePrice;
    const close = basePrice + change;
    const high = Math.max(open, close) + Math.random() * 25;
    const low = Math.min(open, close) - Math.random() * 25;
    
    return {
      id: `${symbol}-${interval}-${timestamp}`,
      timestamp,
      interval,
      open,
      high,
      low,
      close,
      volume: Math.floor(Math.random() * 5) + 1,
      tradeCount: Math.floor(Math.random() * 50) + 1
    };
  }
}

// Export a singleton instance
export const ohlcApiClient = new OhlcApiClient();