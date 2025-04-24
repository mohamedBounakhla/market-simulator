// charts/infrastructure/raw_data/data.ts

export interface CandlestickData {
  time: number;  // Using number for UNIX timestamp in seconds
  open: number;
  high: number;
  low: number;
  close: number;
  volume?: number;
}

/**
 * Generates intraday candlestick data at minute level
 */
export function generateMinuteData(days = 3): CandlestickData[] {
  const data: CandlestickData[] = [];
  const baseDate = new Date("2023-01-09T09:30:00Z"); // Market open at 9:30 AM
  let lastClose = 100;

  // Trading session parameters
  const tradingHoursPerDay = 6.5; // 9:30 AM to 4:00 PM
  const minutesPerDay = tradingHoursPerDay * 60;

  for (let day = 0; day < days; day++) {
    // For each day
    const currentDate = new Date(baseDate);
    currentDate.setDate(baseDate.getDate() + day);

    for (let minute = 0; minute < minutesPerDay; minute++) {
      // For each minute in the trading day
      const currentMinute = new Date(currentDate);
      currentMinute.setMinutes(currentMinute.getMinutes() + minute);

      // Simple price movement logic
      const volatility = 0.1;
      const change = (Math.random() * 2 - 1) * volatility;
      const open = lastClose;
      const close = parseFloat((open + change).toFixed(2));
      const high = parseFloat(Math.max(open, close, open + Math.random() * volatility).toFixed(2));
      const low = parseFloat(Math.min(open, close, open - Math.random() * volatility).toFixed(2));
      const volume = Math.round(1000 + Math.random() * 9000);

      // Use UNIX timestamp in seconds (lightweight-charts preferred format for intraday)
      const time = Math.floor(currentMinute.getTime() / 1000);

      data.push({
        time,
        open,
        high,
        low,
        close,
        volume
      });

      lastClose = close;
    }
  }

  return data;
}

// Generate and export the data
export const data = generateMinuteData();