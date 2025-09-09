import { formatISO } from 'date-fns';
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
     * Get candlestick data using the NEW /charts/ohlc endpoint
     */
    public async getCandlesticks(
        symbol: string,
        interval: string,
        startTime: number,
        endTime: number
    ): Promise<ApiCandlestickData[]> {
        try {
            // Convert timestamps to ISO strings using date-fns
            const fromDate = formatISO(new Date(startTime));
            const toDate = formatISO(new Date(endTime));

            console.log(`Fetching OHLC data for ${symbol}`, {
                interval,
                from: fromDate,
                to: toDate
            });

            // Use the NEW endpoint format
            const response = await apiV1Client.get<ApiResponse<ApiCandlestickData[]>>(
                `/charts/ohlc/${symbol}`,
                {
                    interval: interval,
                    from: fromDate,
                    to: toDate
                }
            );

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
            const response = await apiV1Client.get<ApiResponse<ApiCandlestickData>>(
                `/charts/ohlc/${symbol}/latest`,
                { interval }
            );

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