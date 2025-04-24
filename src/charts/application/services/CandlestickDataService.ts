// charts/application/services/CandlestickDataService.ts

import { data, CandlestickData } from '../../infrastructure/raw_data/data';

/**
 * Available timeframes for chart data
 */
export enum Timeframe {
  Minute1 = '1m',
  Minute5 = '5m',
  Minute15 = '15m',
  Minute30 = '30m',
  Hour1 = '1h',
  Hour4 = '4h',
  Day1 = '1d'
}

/**
 * Service for accessing and aggregating candlestick data
 */
export class CandlestickDataService {
  /**
   * Get all raw minute data
   */
  public getAllData(): CandlestickData[] {
    return data;
  }

  /**
   * Get data for a specific timeframe
   */
  public getDataByTimeframe(timeframe: Timeframe): CandlestickData[] {
    if (timeframe === Timeframe.Minute1) {
      return data;
    }

    return this.aggregateData(data, timeframe);
  }

  /**
   * Get data for a specific time range
   */
  public getDataForRange(
    range: 'all' | '1d' | '4h' | '1h',
    timeframe: Timeframe = Timeframe.Minute1
  ): CandlestickData[] {
    // Get current time reference (most recent data point)
    const lastPoint = data[data.length - 1];
    const lastTime = new Date(lastPoint.time * 1000); // Convert to Date

    // Calculate start time based on range
    let startTime: Date;

    switch (range) {
      case '1h':
        startTime = new Date(lastTime);
        startTime.setHours(lastTime.getHours() - 1);
        break;
      case '4h':
        startTime = new Date(lastTime);
        startTime.setHours(lastTime.getHours() - 4);
        break;
      case '1d':
        startTime = new Date(lastTime);
        startTime.setDate(lastTime.getDate() - 1);
        break;
      default:
        // Return all data
        return this.getDataByTimeframe(timeframe);
    }

    // Filter data within range
    const startTimeMs = startTime.getTime();
    const filteredData = data.filter(item =>
      (item.time * 1000) >= startTimeMs
    );

    // Aggregate if needed
    if (timeframe === Timeframe.Minute1) {
      return filteredData;
    }

    return this.aggregateData(filteredData, timeframe);
  }

  /**
   * Aggregate data to the specified timeframe
   */
  private aggregateData(
    sourceData: CandlestickData[],
    timeframe: Timeframe
  ): CandlestickData[] {
    if (!sourceData.length) return [];

    // Determine the grouping interval in minutes
    const intervalMinutes = this.getIntervalMinutes(timeframe);

    // Group data by time buckets
    const buckets = new Map<number, CandlestickData[]>();

    sourceData.forEach(item => {
      // Calculate the bucket timestamp
      const itemDate = new Date(item.time * 1000);
      const bucketDate = new Date(itemDate);

      // Normalize to the interval
      const totalMinutes = bucketDate.getHours() * 60 + bucketDate.getMinutes();
      const normalizedMinutes = Math.floor(totalMinutes / intervalMinutes) * intervalMinutes;

      bucketDate.setHours(0, 0, 0, 0); // Reset to start of day
      bucketDate.setMinutes(normalizedMinutes); // Set to the normalized time

      const bucketTime = Math.floor(bucketDate.getTime() / 1000);

      // Add to bucket
      if (!buckets.has(bucketTime)) {
        buckets.set(bucketTime, []);
      }
      buckets.get(bucketTime)?.push(item);
    });

    // Create aggregated candles
    const result: CandlestickData[] = [];

    buckets.forEach((items, bucketTime) => {
      if (!items.length) return;

      const open = items[0].open;
      const high = Math.max(...items.map(i => i.high));
      const low = Math.min(...items.map(i => i.low));
      const close = items[items.length - 1].close;
      const volume = items.reduce((sum, item) => sum + (item.volume || 0), 0);

      result.push({
        time: bucketTime,
        open,
        high,
        low,
        close,
        volume
      });
    });

    // Sort by time
    return result.sort((a, b) => a.time - b.time);
  }

  /**
   * Convert timeframe to minutes
   */
  private getIntervalMinutes(timeframe: Timeframe): number {
    switch (timeframe) {
      case Timeframe.Minute5: return 5;
      case Timeframe.Minute15: return 15;
      case Timeframe.Minute30: return 30;
      case Timeframe.Hour1: return 60;
      case Timeframe.Hour4: return 240;
      case Timeframe.Day1: return 1440;
      default: return 1;
    }
  }
}

// Export a singleton instance
export const candlestickDataService = new CandlestickDataService();