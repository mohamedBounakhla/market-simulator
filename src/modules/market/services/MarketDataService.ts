// src/modules/market/services/MarketDataService.ts

// @ts-ignore
import { parseISO, getTime, formatISO } from 'date-fns';
import { marketApiClient } from '@/modules/market/api/MarketApiClient';
import { ohlcWebSocketService } from './OHLCWebSocketService';
import { ChartCandlestick } from '../models/Candlestick';
import { Time } from 'lightweight-charts';

/**
 * Service for managing OHLC candlestick data with WebSocket support
 */
export class MarketDataService {
    private candlestickCache: Map<string, ChartCandlestick[]> = new Map();
    private activeSubscriptions: Set<string> = new Set();
    private updateCallbacks: Map<string, ((candle: ChartCandlestick) => void)[]> = new Map();

    /**
     * Get available symbols
     */
    public async getAvailableSymbols(): Promise<string[]> {
        try {
            return await marketApiClient.getAvailableSymbols();
        } catch (error) {
            console.error('Failed to fetch available symbols:', error);
            return ['BTC']; // Fallback
        }
    }

    /**
     * Get available intervals
     */
    public async getAvailableIntervals(): Promise<string[]> {
        try {
            return await marketApiClient.getAvailableIntervals();
        } catch (error) {
            console.error('Failed to fetch available intervals:', error);
            return ['1m', '5m', '15m', '1h', '1d'];
        }
    }

    /**
     * Get candlestick data for a specific symbol, interval and time range
     */
    public async getDataForRange(
        symbol: string,
        interval: string,
        range: 'all' | '1d' | '4h' | '1h' = 'all'
    ): Promise<ChartCandlestick[]> {
        // Validate inputs
        if (!symbol || !interval) {
            console.error('Symbol and interval are required');
            return [];
        }

        // Calculate time range
        const endTime = Date.now();
        let startTime: number;

        switch (range) {
            case '1h':
                startTime = endTime - 60 * 60 * 1000;
                break;
            case '4h':
                startTime = endTime - 4 * 60 * 60 * 1000;
                break;
            case '1d':
                startTime = endTime - 24 * 60 * 60 * 1000;
                break;
            case 'all':
            default:
                // For 'all', use different ranges based on interval
                startTime = this.getDefaultStartTime(interval, endTime);
                break;
        }

        try {
            // Fetch data from API
            const apiData = await marketApiClient.getCandlesticks(symbol, interval, startTime, endTime);

            if (!apiData || apiData.length === 0) {
                console.warn(`No OHLC data for ${symbol}/${interval}`);
                return [];
            }

            // Convert to chart format
            const chartData = this.convertToChartFormat(apiData);

            // Cache the data
            const cacheKey = `${symbol}-${interval}`;
            this.candlestickCache.set(cacheKey, chartData);

            // Subscribe to WebSocket updates for this symbol/interval
            this.subscribeToUpdates(symbol, interval);

            return chartData;
        } catch (error) {
            console.error(`Failed to fetch OHLC data for ${symbol}/${interval}:`, error);
            return [];
        }
    }

    /**
     * Subscribe to real-time updates
     */
    public subscribeToUpdates(
        symbol: string,
        interval: string,
        onUpdate?: (candle: ChartCandlestick) => void
    ): void {
        const key = `${symbol}-${interval}`;

        // Store callback if provided
        if (onUpdate) {
            if (!this.updateCallbacks.has(key)) {
                this.updateCallbacks.set(key, []);
            }
            this.updateCallbacks.get(key)?.push(onUpdate);
        }

        // Check if already subscribed
        if (this.activeSubscriptions.has(key)) {
            console.log(`Already subscribed to ${key}`);
            return;
        }

        // Connect and subscribe
        ohlcWebSocketService.connect(
            () => {
                console.log(`Subscribing to OHLC updates for ${key}`);

                ohlcWebSocketService.subscribeToOHLC(
                    symbol,
                    interval,
                    (update) => {
                        // Handle real-time update
                        this.handleRealtimeUpdate(symbol, interval, update.candle);
                    },
                    (completedCandle) => {
                        // Handle completed candle
                        this.handleCompletedCandle(symbol, interval, completedCandle);
                    }
                );

                this.activeSubscriptions.add(key);
            },
            (error) => {
                console.error('Failed to connect to OHLC WebSocket:', error);
            }
        );
    }

    /**
     * Unsubscribe from updates
     */
    public unsubscribeFromUpdates(symbol: string, interval: string): void {
        const key = `${symbol}-${interval}`;

        if (this.activeSubscriptions.has(key)) {
            ohlcWebSocketService.unsubscribeFromOHLC(symbol, interval);
            this.activeSubscriptions.delete(key);
            this.updateCallbacks.delete(key);
            console.log(`Unsubscribed from ${key}`);
        }
    }

    /**
     * Handle real-time candle update
     */
    private handleRealtimeUpdate(symbol: string, interval: string, candle: any): void {
        const key = `${symbol}-${interval}`;
        const chartCandle = this.convertSingleCandle(candle);

        // Update cache
        const cached = this.candlestickCache.get(key);
        if (cached && cached.length > 0) {
            // Update or add the latest candle
            const lastCandle = cached[cached.length - 1];
            if (lastCandle.time === chartCandle.time) {
                // Update existing candle
                cached[cached.length - 1] = chartCandle;
            } else if (chartCandle.time > lastCandle.time) {
                // Add new candle
                cached.push(chartCandle);
            }
        }

        // Notify callbacks
        const callbacks = this.updateCallbacks.get(key) || [];
        callbacks.forEach(cb => cb(chartCandle));
    }

    /**
     * Handle completed candle
     */
    private handleCompletedCandle(symbol: string, interval: string, candle: any): void {
        console.log(`Candle completed for ${symbol}/${interval}:`, candle);
        // Completed candles are final, update cache
        this.handleRealtimeUpdate(symbol, interval, candle);
    }

    /**
     * Convert API data to chart format
     */
    private convertToChartFormat(apiData: any[]): ChartCandlestick[] {
        return apiData
            .map(candle => this.convertSingleCandle(candle))
            .filter(candle => candle.open > 0) // Filter out invalid data
            .sort((a, b) => (a.time as number) - (b.time as number)); // Ensure chronological order
    }

    /**
     * Convert single candle to chart format
     */
    private convertSingleCandle(candle: any): ChartCandlestick {
        // Handle time conversion using date-fns
        let timestamp: number;
        if (typeof candle.time === 'string') {
            // ISO string from backend - use date-fns to parse
            timestamp = Math.floor(getTime(parseISO(candle.time)) / 1000);
        } else if (typeof candle.time === 'number') {
            // Already a timestamp
            timestamp = candle.time > 9999999999 ? Math.floor(candle.time / 1000) : candle.time;
        } else {
            timestamp = Math.floor(Date.now() / 1000);
        }

        return {
            time: timestamp as Time,
            open: parseFloat(candle.open) || 0,
            high: parseFloat(candle.high) || 0,
            low: parseFloat(candle.low) || 0,
            close: parseFloat(candle.close) || 0,
            volume: parseFloat(candle.volume) || 0
        };
    }

    /**
     * Get default start time based on interval
     */
    private getDefaultStartTime(interval: string, endTime: number): number {
        switch (interval) {
            case '1m':
                return endTime - 2 * 60 * 60 * 1000; // 2 hours
            case '5m':
                return endTime - 12 * 60 * 60 * 1000; // 12 hours
            case '15m':
                return endTime - 2 * 24 * 60 * 60 * 1000; // 2 days
            case '1h':
                return endTime - 7 * 24 * 60 * 60 * 1000; // 1 week
            case '1d':
                return endTime - 30 * 24 * 60 * 60 * 1000; // 30 days
            default:
                return endTime - 24 * 60 * 60 * 1000; // Default 24 hours
        }
    }

    /**
     * Get latest candle for a symbol/interval
     */
    public async getLatestCandlestick(
        symbol: string,
        interval: string
    ): Promise<ChartCandlestick | null> {
        try {
            const latestCandle = await marketApiClient.getLatestCandlestick(symbol, interval);

            if (!latestCandle) {
                return null;
            }

            return this.convertSingleCandle(latestCandle);
        } catch (error) {
            console.error(`Failed to fetch latest candle for ${symbol}/${interval}:`, error);
            return null;
        }
    }

    /**
     * Clear cache
     */
    public clearCache(symbol?: string, interval?: string): void {
        if (!symbol && !interval) {
            this.candlestickCache.clear();
            return;
        }

        if (symbol && interval) {
            this.candlestickCache.delete(`${symbol}-${interval}`);
        }
    }

    /**
     * Cleanup - unsubscribe from all WebSocket connections
     */
    public cleanup(): void {
        this.activeSubscriptions.forEach(key => {
            const [symbol, interval] = key.split('-');
            ohlcWebSocketService.unsubscribeFromOHLC(symbol, interval);
        });

        this.activeSubscriptions.clear();
        this.updateCallbacks.clear();
        this.candlestickCache.clear();

        ohlcWebSocketService.disconnect();
    }
}

// Export singleton instance
export const candlestickDataService = new MarketDataService();