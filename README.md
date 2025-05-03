# Market Simulator Frontend

A Vue.js-based cryptocurrency trading chart application that connects to the ms-back API for real-time market data.

## Overview

This project provides a responsive web interface for visualizing cryptocurrency candlestick data from the ms-back API. It features:

- Interactive candlestick charts using the lightweight-charts library
- Selection between different cryptocurrency pairs (BTC-USD, ETH-USD, etc.)
- Multiple timeframes (5m, 15m, 1h, 1d, etc.)
- Time range selection (1h, 4h, 1d, all data)
- Error handling and loading states

## Prerequisites

- Node.js 14+ and npm/yarn
- Running ms-back API server (default: http://localhost:3000)

## Setup Instructions

### 1. Install dependencies

```bash
cd market-simulator
npm install
# or
yarn install
```

### 2. Configure API endpoint (optional)

By default, the application connects to http://localhost:3000/api/ohlc. If your ms-back API is running on a different URL, update the `baseUrl` in:

```
src/charts/infrastructure/api/OhlcApiClient.ts
```

### 3. Start the development server

```bash
npm run serve
# or
yarn serve
```

The application will be available at http://localhost:8080

### 4. Build for production

```bash
npm run build
# or
yarn build
```

## Integration with ms-back

This frontend connects to the cryptocurrency market data API provided by the ms-back project. It consumes the following API endpoints:

1. `GET /api/ohlc/symbols` - List of available trading symbols
2. `GET /api/ohlc/intervals?symbol={symbol}` - Available timeframes for a symbol
3. `GET /api/ohlc/candlesticks?symbol={symbol}&interval={interval}&startTime={start}&endTime={end}` - Candlestick data
4. `GET /api/ohlc/latest?symbol={symbol}&interval={interval}` - Latest candlestick

Before running this frontend, ensure the ms-back API server is running and properly configured.

## Project Structure

```
src/
  ├── charts/                      # Chart-related code
  │   ├── application/
  │   │   └── services/
  │   │       └── CandlestickDataService.ts  # Service for fetching and processing data
  │   │
  │   ├── domain/
  │   │   └── models/
  │   │       └── Candlestick.ts   # Domain models and interfaces
  │   │
  │   ├── infrastructure/
  │   │   └── api/
  │   │       └── OhlcApiClient.ts # API client for ms-back
  │   │
  │   └── ui/
  │       └── components/          # Reusable UI components
  │           ├── ChartContainer.vue         # Main chart container
  │           ├── CandlestickChart.vue       # Candlestick chart component
  │           ├── ChartControls.vue          # Controls container component
  │           ├── SymbolSelector.vue         # Symbol selection component
  │           ├── TimeframeSelector.vue      # Timeframe selection component
  │           └── TimeRangeSelector.vue      # Time range selection component
  │
  ├── components/
  │   └── HomeView.vue             # Main view component (container)
  │
  ├── App.vue                      # Root component
  └── main.ts                      # Application entry point
```

## Architecture

The application follows a clean architecture approach with distinct layers:

- **Domain Layer**: Contains the core business models and logic
- **Application Layer**: Contains services that coordinate between the UI and infrastructure
- **Infrastructure Layer**: Contains external interfaces like API clients
- **UI Layer**: Contains all presentation logic and components

Components are structured to be independent and reusable, following these principles:
- Single Responsibility: Each component focuses on a single task
- Composition: Complex UI is built by composing smaller components
- Data Flow: Unidirectional data flow from parent to child components

## Data Persistence

The application now includes a robust caching mechanism to prevent data loss when changing symbols or timeframes:

- Available symbols and intervals are cached in the CandlestickDataService
- Candlestick data is cached using symbol-interval-range keys
- Real-time updates maintain the cache consistency
- The cache ensures data persists during UI navigation

## Troubleshooting

### No Data Loading
- Check if the ms-back API server is running (http://localhost:3000)
- Check browser console for connection errors
- Ensure the ms-back API has mock data enabled or real data sources configured

### CORS Issues
If you encounter CORS errors:
- Add proper CORS headers to the ms-back API
- For development, you can configure a proxy in vue.config.js

### Chart Displays with No Candlesticks
- Verify that the selected symbol/timeframe combination has data in the backend
- Check the time range settings
- The API might be returning invalid price data (check console warnings)