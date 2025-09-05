// src/modules/market/api/OrderBookApiClient.ts

import { apiV1Client } from '@/modules/shared/HttpClient';

export interface OrderBookEntry {
  price: number;
  amount: number;
  total?: number;
}

export interface OrderBookData {
  bids: OrderBookEntry[];
  asks: OrderBookEntry[];
  timestamp?: number;
  symbolCode?: string;
  bidLevels?: any[];
  askLevels?: any[];
  spread?: number;
  totalBidVolume?: number;
  totalAskVolume?: number;
}

export interface MarketDepthLevel {
  price: number;
  currency: string;
  totalQuantity: number;
  orderCount: number;
}

export interface MarketDepthResponse {
  symbolCode: string;
  bidLevels: MarketDepthLevel[];
  askLevels: MarketDepthLevel[];
  spread: number;
  totalBidVolume: number;
  totalAskVolume: number;
}

export interface BestPrices {
  bestBid: number;
  bestAsk: number;
  spread: number;
  bidQuantity?: number;
  askQuantity?: number;
}

export interface TickerData {
  symbol: string;
  bidPrice: number;
  bidQuantity: number;
  askPrice: number;
  askQuantity: number;
  currency: string;
  spread: number;
}

export class OrderBookApiClient {
  /**
   * Get the order book for a symbol using the correct market-data endpoint
   * IMPORTANT: There is NO /orderbook endpoint - use /market-data/depth instead
   */
  public async getOrderBook(symbol: string, levels = 10): Promise<OrderBookData> {
    try {
      // CORRECT ENDPOINT: /market-data/depth/{symbol}
      const response = await apiV1Client.get<MarketDepthResponse>(
        `/market-data/depth/${symbol}`,
        { levels: levels.toString() }
      );

      return this.transformMarketDepthToOrderBook(response);
    } catch (error) {
      console.error(`Failed to fetch market depth for ${symbol}:`, error);
      return { bids: [], asks: [], timestamp: Date.now() };
    }
  }

  /**
   * Transform market depth response to OrderBookData format
   */
  private transformMarketDepthToOrderBook(depth: MarketDepthResponse): OrderBookData {
    const bids: OrderBookEntry[] = (depth.bidLevels || []).map(level => ({
      price: level.price,
      amount: level.totalQuantity,
      total: level.price * level.totalQuantity
    }));

    const asks: OrderBookEntry[] = (depth.askLevels || []).map(level => ({
      price: level.price,
      amount: level.totalQuantity,
      total: level.price * level.totalQuantity
    }));

    // Sort bids descending (highest first)
    bids.sort((a, b) => b.price - a.price);

    // Sort asks ascending (lowest first)
    asks.sort((a, b) => a.price - b.price);

    return {
      bids,
      asks,
      timestamp: Date.now(),
      symbolCode: depth.symbolCode,
      spread: depth.spread,
      totalBidVolume: depth.totalBidVolume,
      totalAskVolume: depth.totalAskVolume
    };
  }

  /**
   * Get ticker data for a symbol
   * CORRECT ENDPOINT: /market-data/ticker/{symbol}
   */
  public async getTicker(symbol: string): Promise<TickerData> {
    try {
      const response = await apiV1Client.get<TickerData>(`/market-data/ticker/${symbol}`);
      return response;
    } catch (error) {
      console.error(`Failed to fetch ticker for ${symbol}:`, error);
      return {
        symbol,
        bidPrice: 0,
        bidQuantity: 0,
        askPrice: 0,
        askQuantity: 0,
        currency: 'USD',
        spread: 0
      };
    }
  }

  /**
   * Get best bid and ask prices from ticker
   */
  public async getBestPrices(symbol: string): Promise<BestPrices> {
    try {
      const ticker = await this.getTicker(symbol);

      return {
        bestBid: ticker.bidPrice,
        bestAsk: ticker.askPrice,
        spread: ticker.spread,
        bidQuantity: ticker.bidQuantity,
        askQuantity: ticker.askQuantity
      };
    } catch (error) {
      console.error(`Failed to fetch best prices for ${symbol}:`, error);
      return { bestBid: 0, bestAsk: 0, spread: 0 };
    }
  }

  /**
   * Get current market price
   * Note: This might need to be calculated from ticker data
   */
  public async getMarketPrice(symbol: string): Promise<number> {
    try {
      const ticker = await this.getTicker(symbol);

      // Use midpoint of bid/ask as market price
      if (ticker.bidPrice && ticker.askPrice) {
        return (ticker.bidPrice + ticker.askPrice) / 2;
      }

      return ticker.bidPrice || ticker.askPrice || 0;
    } catch (error) {
      console.error(`Failed to fetch market price for ${symbol}:`, error);
      return 0;
    }
  }

  /**
   * Get market overview
   */
  public async getMarketOverview(): Promise<any> {
    try {
      return await apiV1Client.get('/market-data/overview');
    } catch (error) {
      console.error('Failed to fetch market overview:', error);
      return null;
    }
  }

  /**
   * Get order book summary
   */
  public async getOrderBookSummary(symbol: string): Promise<any> {
    try {
      return await apiV1Client.get(`/market-data/summary/${symbol}`);
    } catch (error) {
      console.error(`Failed to fetch order book summary for ${symbol}:`, error);
      return null;
    }
  }

  /**
   * Note: There is NO /trades endpoint in the backend
   * Recent trades would need to come from a different source
   */
  public async getRecentTrades(symbol: string, limit = 50): Promise<any[]> {
    console.warn('Recent trades endpoint not available in backend');
    return [];
  }
}

// Export singleton instance
export const orderBookApiClient = new OrderBookApiClient();