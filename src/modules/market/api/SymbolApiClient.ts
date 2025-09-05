// src/modules/market/api/SymbolApiClient.ts

import { apiV1Client, ApiResponse } from '@/modules/shared/HttpClient';

export interface TradingSymbol {
  code: string;
  name: string;
  description?: string;
  assetType: 'CRYPTO' | 'FOREX' | 'STOCK' | 'COMMODITY';
  baseCurrency: string;
  quoteCurrency: string;
  active: boolean;
  minOrderSize?: number;
  maxOrderSize?: number;
  tickSize?: number;
  lotSize?: number;
}

export interface SymbolsResponse extends ApiResponse {
  data: TradingSymbol[];
}

export interface SymbolResponse extends ApiResponse {
  data: TradingSymbol;
}

export class SymbolApiClient {
  /**
   * Get all symbols, optionally filtered by type
   */
  public async getAllSymbols(type?: 'CRYPTO' | 'FOREX' | 'STOCK' | 'COMMODITY'): Promise<TradingSymbol[]> {
    try {
      const params = type ? { type } : undefined;
      const result = await apiV1Client.get<SymbolsResponse>('/symbols', params);

      // Handle direct array response (old format)
      if (Array.isArray(result)) {
        return result;
      }

      // Handle wrapped response (new format)
      if (!result.success && result.message) {
        throw new Error(result.message || 'Failed to fetch symbols');
      }

      return result.data || [];
    } catch (error) {
      console.error('Error fetching symbols:', error);
      // Return fallback symbols if API fails
      return this.getFallbackSymbols();
    }
  }

  /**
   * Get a single symbol by code
   */
  public async getSymbol(code: string): Promise<TradingSymbol | null> {
    try {
      const result = await apiV1Client.get<SymbolResponse>(`/symbols/${code}`);


      // Handle wrapped response (new format)
      if (!result.success && result.message) {
        throw new Error(result.message || `Failed to fetch symbol ${code}`);
      }

      return result.data;
    } catch (error) {
      console.error(`Error fetching symbol ${code}:`, error);

      // Try to get from all symbols as fallback
      const allSymbols = await this.getAllSymbols();
      return allSymbols.find(s => s.code === code) || null;
    }
  }

  /**
   * Get active trading symbols from market data endpoint
   */
  public async getActiveSymbols(): Promise<string[]> {
    try {
      const symbols = await apiV1Client.get<string[]>('/market-data/symbols');
      return symbols || this.getDefaultActiveSymbols();
    } catch (error) {
      console.error('Error fetching active symbols:', error);
      return this.getDefaultActiveSymbols();
    }
  }

  /**
   * Create a new symbol (Admin only)
   */
  public async createSymbol(symbol: Partial<TradingSymbol>): Promise<TradingSymbol> {
    try {
      const result = await apiV1Client.post<SymbolResponse>('/symbols', symbol);

      if (!result.success) {
        throw new Error(result.message || 'Failed to create symbol');
      }

      return result.data;
    } catch (error) {
      console.error('Error creating symbol:', error);
      throw error;
    }
  }

  /**
   * Update an existing symbol (Admin only)
   */
  public async updateSymbol(code: string, updates: Partial<TradingSymbol>): Promise<TradingSymbol> {
    try {
      const result = await apiV1Client.put<SymbolResponse>(`/symbols/${code}`, updates);

      if (!result.success) {
        throw new Error(result.message || 'Failed to update symbol');
      }

      return result.data;
    } catch (error) {
      console.error(`Error updating symbol ${code}:`, error);
      throw error;
    }
  }

  /**
   * Deactivate a symbol (Admin only)
   */
  public async deactivateSymbol(code: string): Promise<void> {
    try {
      await apiV1Client.delete(`/symbols/${code}`);
    } catch (error) {
      console.error(`Error deactivating symbol ${code}:`, error);
      throw error;
    }
  }

  /**
   * Get market overview
   */
  public async getMarketOverview(): Promise<any> {
    try {
      return await apiV1Client.get('/market-data/overview');
    } catch (error) {
      console.error('Error fetching market overview:', error);
      return null;
    }
  }

  /**
   * Get default active symbols
   */
  private getDefaultActiveSymbols(): string[] {
    return ['BTC', 'ETH', 'EURUSD', 'GBPUSD'];
  }

  /**
   * Get fallback symbols for when API is unavailable
   */
  private getFallbackSymbols(): TradingSymbol[] {
    return [
      {
        code: 'BTC',
        name: 'Bitcoin',
        description: 'Bitcoin cryptocurrency',
        assetType: 'CRYPTO',
        baseCurrency: 'BTC',
        quoteCurrency: 'USD',
        active: true,
        minOrderSize: 0.0001,
        maxOrderSize: 100,
        tickSize: 0.01,
        lotSize: 0.0001
      },
      {
        code: 'ETH',
        name: 'Ethereum',
        description: 'Ethereum cryptocurrency',
        assetType: 'CRYPTO',
        baseCurrency: 'ETH',
        quoteCurrency: 'USD',
        active: true,
        minOrderSize: 0.001,
        maxOrderSize: 1000,
        tickSize: 0.01,
        lotSize: 0.001
      },
      {
        code: 'EURUSD',
        name: 'EUR/USD',
        description: 'Euro vs US Dollar',
        assetType: 'FOREX',
        baseCurrency: 'EUR',
        quoteCurrency: 'USD',
        active: true,
        minOrderSize: 1000,
        maxOrderSize: 1000000,
        tickSize: 0.00001,
        lotSize: 1000
      },
      {
        code: 'GBPUSD',
        name: 'GBP/USD',
        description: 'British Pound vs US Dollar',
        assetType: 'FOREX',
        baseCurrency: 'GBP',
        quoteCurrency: 'USD',
        active: true,
        minOrderSize: 1000,
        maxOrderSize: 1000000,
        tickSize: 0.00001,
        lotSize: 1000
      }
    ];
  }
}

// Export singleton instance
export const symbolApiClient = new SymbolApiClient();