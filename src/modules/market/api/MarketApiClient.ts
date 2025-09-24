// src/modules/market/api/MarketApiClient.ts

import { apiV1Client } from '@/modules/shared/HttpClient';

export interface ApiCandlestickData {
    time: string; // ISO date string from backend
    open: number;
    high: number;
    low: number;
    close: number;
    volume: number;
}

export interface ApiResponse<T> {
    success: boolean;
    message: string;
    data: T;
}

export class MarketApiClient {
    /**
     * Get available trading symbols from market-data endpoint
     */
    public async getAvailableSymbols(): Promise<string[]> {
        try {
            const symbols = await apiV1Client.get<string[]>('/market-data/symbols');
            console.log('Available symbols from API:', symbols);
            return symbols || ["BTC"];
        } catch (error) {
            console.error('Error fetching available symbols:', error);
            return ["BTC"];
        }
    }

    /**
     * Get available intervals - now supporting new backend format
     */
    public async getAvailableIntervals(): Promise<string[]> {
        try {
            const response = await apiV1Client.get<ApiResponse<any[]>>('/charts/intervals');
            if (response.success && response.data) {
                return response.data.map((interval: any) => interval.code);
            }
            return ["1m", "5m", "15m", "1h", "1d"];
        } catch (error) {
            console.error('Error fetching intervals:', error);
            return ["1m", "5m", "15m", "1h", "1d"];
        }
    }

    /**
     * Format date for backend API (ISO format without timezone)
     */
    private formatDateForBackend(date: Date): string {
        const year = date.getFullYear();
        const month = String(date.getMonth() + 1).padStart(2, '0');
        const day = String(date.getDate()).padStart(2, '0');
        const hours = String(date.getHours()).padStart(2, '0');
        const minutes = String(date.getMinutes()).padStart(2, '0');
        const seconds = String(date.getSeconds()).padStart(2, '0');

        return `${year}-${month}-${day}T${hours}:${minutes}:${seconds}`;
    }

    /**
     * Get candlestick data using the NEW /charts/ohlc endpoint
     */
    public async getCandlesticks(
      symbol: string,
      interval: string,
      startTime: number,
      endTime: number
    ): Promise<ApiCandlestickData[]> {
        try {
            // Convert timestamps to Date objects
            const fromDate = new Date(startTime);
            const toDate = new Date(endTime);

            // Format dates for backend (ISO without timezone)
            const fromDateStr = this.formatDateForBackend(fromDate);
            const toDateStr = this.formatDateForBackend(toDate);

            console.log(`Fetching OHLC data for ${symbol}`, {
                interval,
                from: fromDateStr,
                to: toDateStr,
                fromTimestamp: startTime,
                toTimestamp: endTime
            });

            // Build URL with query parameters manually to ensure correct encoding
            const params = new URLSearchParams();
            params.append('interval', interval);
            params.append('from', fromDateStr);
            params.append('to', toDateStr);

            const url = `/charts/ohlc/${symbol}?${params.toString()}`;
            console.log('Final request URL:', url);

            // Make the request without passing params to get() to avoid conversion issues
            const response = await apiV1Client.get<ApiResponse<ApiCandlestickData[]>>(url);

            // Handle the wrapped response
            if (response.success && response.data) {
                console.log(`Received ${response.data.length} candles for ${symbol}/${interval}`);
                return response.data;
            } else if (Array.isArray(response)) {
                // Handle direct array response (backward compatibility)
                return response;
            } else {
                console.warn('No data in response for', symbol, interval);
                return [];
            }
        } catch (error) {
            console.error(`Error fetching OHLC data for ${symbol}/${interval}:`, error);
            return [];
        }
    }

    /**
     * Get the latest candlestick using the new endpoint
     */
    public async getLatestCandlestick(
      symbol: string,
      interval: string
    ): Promise<ApiCandlestickData | null> {
        try {
            // Build URL with query parameter
            const params = new URLSearchParams();
            params.append('interval', interval);

            const url = `/charts/ohlc/${symbol}/latest?${params.toString()}`;

            const response = await apiV1Client.get<ApiResponse<ApiCandlestickData>>(url);

            if (response.success && response.data) {
                return response.data;
            }

            return null;
        } catch (error) {
            console.error(`Error fetching latest candle for ${symbol}/${interval}:`, error);
            return null;
        }
    }
}

// Export singleton instance
export const marketApiClient = new MarketApiClient();