// src/modules/portfolio/api/PortfolioApiClient.ts

import { apiV1Client } from '@/modules/shared/HttpClient';

export interface CashBalance {
  currency: string;
  available: number;
  reserved: number;
  total: number;
}

export interface Position {
  symbol: string;
  quantity: number;
  averagePrice: number;
  currentPrice: number;
  pnl: number;
  pnlPercent: number;
}

export interface PortfolioSnapshot {
  portfolioId: string;
  ownerId: string;
  cashBalances: Record<string, CashBalance>;
  positions: Position[];
  totalValue: number;
  timestamp: number;
}

export interface PortfolioResponse {
  success: boolean;
  message?: string;
  data: any;
}

export interface OrderRequest {
  symbolCode: string;
  price: number;
  currency: string;
  quantity: number;
}

export interface OrderResponse {
  orderId: string;
  portfolioId: string;
  type: 'BUY' | 'SELL';
  status: string;
  symbolCode: string;
  price: number;
  quantity: number;
  timestamp: number;
}

export class PortfolioApiClient {
  /**
   * Create a new portfolio
   */
  public async createPortfolio(portfolioId: string, ownerId: string): Promise<any> {
    return apiV1Client.post('/portfolios', { portfolioId, ownerId });
  }

  /**
   * Get portfolio details
   */
  public async getPortfolio(portfolioId: string): Promise<any> {
    const response = await apiV1Client.get<PortfolioResponse>(`/portfolios/${portfolioId}`);

    // Handle wrapped response
    if (response.success !== undefined) {
      if (!response.success) {
        throw new Error(response.message || 'Failed to fetch portfolio');
      }
      return response.data;
    }

    // Direct response
    return response;
  }

  /**
   * Get portfolio snapshot with current values
   */
  public async getPortfolioSnapshot(portfolioId: string): Promise<PortfolioSnapshot> {
    try {
      const response = await apiV1Client.get<any>(`/portfolios/${portfolioId}/snapshot`);

      // Check if response is wrapped
      const data = response.data || response;

      // Transform the response to match our interface
      return this.transformSnapshot(data, portfolioId);
    } catch (error) {
      console.error(`Failed to fetch portfolio snapshot for ${portfolioId}:`, error);
      // Return empty snapshot
      return {
        portfolioId,
        ownerId: '',
        cashBalances: {},
        positions: [],
        totalValue: 0,
        timestamp: Date.now()
      };
    }
  }

  /**
   * Transform API response to PortfolioSnapshot format
   */
  private transformSnapshot(data: any, portfolioId: string): PortfolioSnapshot {
    const snapshot: PortfolioSnapshot = {
      portfolioId: data.portfolioId || portfolioId,
      ownerId: data.ownerId || '',
      cashBalances: {},
      positions: [],
      totalValue: 0,
      timestamp: data.timestamp || Date.now()
    };

    // Process cash balances
    if (data.cashBalances) {
      for (const [currency, balance] of Object.entries(data.cashBalances)) {
        if (typeof balance === 'object' && balance !== null) {
          const bal = balance as any;
          snapshot.cashBalances[currency] = {
            currency: currency,
            available: bal.available || bal.amount || 0,
            reserved: bal.reserved || 0,
            total: bal.total || (bal.available + bal.reserved) || bal.amount || 0
          };
        }
      }
    }

    // Process positions
    if (data.positions) {
      if (Array.isArray(data.positions)) {
        snapshot.positions = data.positions.map((pos: any) => ({
          symbol: pos.symbol || pos.symbolCode,
          quantity: pos.quantity || 0,
          averagePrice: pos.averagePrice || 0,
          currentPrice: pos.currentPrice || pos.marketPrice || 0,
          pnl: pos.pnl || 0,
          pnlPercent: pos.pnlPercent || 0
        }));
      } else if (typeof data.positions === 'object') {
        // Handle object format (symbol -> quantity mapping)
        for (const [symbol, quantity] of Object.entries(data.positions)) {
          snapshot.positions.push({
            symbol,
            quantity: quantity as number,
            averagePrice: 0,
            currentPrice: 0,
            pnl: 0,
            pnlPercent: 0
          });
        }
      }
    }

    // Calculate total value
    if (data.totalValue) {
      snapshot.totalValue = typeof data.totalValue === 'object'
        ? data.totalValue.amount || 0
        : data.totalValue;
    } else {
      // Calculate from cash and positions
      let total = 0;
      for (const balance of Object.values(snapshot.cashBalances)) {
        total += balance.total;
      }
      for (const position of snapshot.positions) {
        total += position.quantity * position.currentPrice;
      }
      snapshot.totalValue = total;
    }

    return snapshot;
  }

  /**
   * Deposit cash into portfolio
   */
  public async depositCash(portfolioId: string, amount: number, currency = 'USD'): Promise<any> {
    return apiV1Client.post(`/portfolios/${portfolioId}/cash/deposit`, { amount, currency });
  }

  /**
   * Withdraw cash from portfolio
   */
  public async withdrawCash(portfolioId: string, amount: number, currency = 'USD'): Promise<any> {
    return apiV1Client.post(`/portfolios/${portfolioId}/cash/withdraw`, { amount, currency });
  }

  /**
   * Get cash balance for a specific currency
   */
  public async getCashBalance(portfolioId: string, currency = 'USD'): Promise<CashBalance> {
    const response = await apiV1Client.get<any>(`/portfolios/${portfolioId}/cash/${currency}`);

    if (response.success !== undefined && response.data) {
      return response.data;
    }

    return response;
  }

  /**
   * Place a buy order
   */
  public async placeBuyOrder(
    portfolioId: string,
    symbolCode: string,
    price: number,
    currency: string,
    quantity: number
  ): Promise<OrderResponse> {
    const orderRequest: OrderRequest = {
      symbolCode,
      price,
      currency,
      quantity
    };

    const response = await apiV1Client.post<any>(
      `/portfolios/${portfolioId}/orders/buy`,
      orderRequest
    );

    return this.transformOrderResponse(response, 'BUY', portfolioId);
  }

  /**
   * Place a sell order
   */
  public async placeSellOrder(
    portfolioId: string,
    symbolCode: string,
    price: number,
    currency: string,
    quantity: number
  ): Promise<OrderResponse> {
    const orderRequest: OrderRequest = {
      symbolCode,
      price,
      currency,
      quantity
    };

    const response = await apiV1Client.post<any>(
      `/portfolios/${portfolioId}/orders/sell`,
      orderRequest
    );

    return this.transformOrderResponse(response, 'SELL', portfolioId);
  }

  /**
   * Transform order response to standard format
   */
  private transformOrderResponse(response: any, type: 'BUY' | 'SELL', portfolioId: string): OrderResponse {
    return {
      orderId: response.orderId || response.id || `order-${Date.now()}`,
      portfolioId: response.portfolioId || portfolioId,
      type: response.type || type,
      status: response.status || 'OPEN',
      symbolCode: response.symbolCode || response.symbol,
      price: response.price,
      quantity: response.quantity,
      timestamp: response.timestamp || response.createdAt || Date.now()
    };
  }
}

// Export singleton instance
export const portfolioApiClient = new PortfolioApiClient();