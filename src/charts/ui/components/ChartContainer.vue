<template>
  <div class="chart-container">
    <ChartControls
      :availableSymbols="availableSymbols"
      :currentSymbol="currentSymbol"
      :availableTimeframes="availableTimeframes"
      :currentTimeframe="currentTimeframe"
      :timeRanges="timeRanges"
      :currentRange="currentRange"
      @symbolChanged="changeSymbol"
      @timeframeChanged="changeTimeframe"
      @rangeChanged="changeTimeRange"
    />
    
    <div v-if="isLoading" class="loading-indicator">
      <div class="spinner"></div>
      <span>Loading chart data...</span>
    </div>
    <div v-else-if="hasError" class="error-message">
      <p>{{ errorMessage }}</p>
      <button @click="retryDataLoad">Retry</button>
    </div>
    <div v-else class="chart-area">
      <CandlestickChart
        :chartData="chartData"
        :isLoading="false"
        :hasError="false"
        :errorMessage="''"
        :timeframe="currentTimeframe"
        :orders="orders"
        @retry="retryDataLoad"
      />
    </div>
    
    <OrderPanel
      :symbol="currentSymbol"
      :currentPrice="currentPrice"
      @orderCreated="handleOrderCreated"
      @orderCancelled="handleOrderCancelled"
    />
  </div>
</template>

<script lang="ts">
import { Options, Vue } from "vue-class-component";
import ChartControls from "./ChartControls.vue";
import CandlestickApexChart from "./CandlestickApexChart.vue";
import OrderPanel from "./OrderPanel.vue";
import { orderService } from "@/charts/application/services/OrderService";
import { Order } from "@/charts/domain/models/Order";
import { candlestickDataService } from "@/charts/application/services/CandlestickDataService";
import { ChartCandlestick } from "@/charts/domain/models/Candlestick";

@Options({
  components: {
    ChartControls,
    CandlestickChart: CandlestickApexChart,
    OrderPanel
  }
})
export default class ChartContainer extends Vue {
  private updateInterval: number | null = null; // For real-time updates
  
  // State
  private chartData: ChartCandlestick[] = [];
  // Trigger for watch
  private updateTrigger = 0;
  private isLoading = true;
  private hasError = false;
  private errorMessage = "Failed to load chart data. Please try again.";
  private orders: Order[] = [];

  // Current settings
  private currentSymbol = "BTC-USD";
  private currentTimeframe = "1d";
  private currentRange = 'all';
  
  // Current price for order form
  get currentPrice(): number {
    if (this.chartData && this.chartData.length > 0) {
      return this.chartData[this.chartData.length - 1].close;
    }
    return 0;
  }

  // Available options - will be populated from API
  private availableSymbols: string[] = ["BTC-USD"];
  private availableTimeframes: string[] = ["1d"];

  private timeRanges = [
    { id: 'all', label: 'All Data' },
    { id: '1d', label: '1 Day' },
    { id: '4h', label: '4 Hours' },
    { id: '1h', label: '1 Hour' }
  ];

  async mounted() {
    await this.loadInitialData();
    if (!this.hasError) {
      // Generate sample orders for demo purposes
      this.orders = orderService.generateSampleOrders(
        this.currentSymbol, 
        this.currentTimeframe,
        this.chartData
      );
      this.startRealTimeUpdates();
    }
  }

  /**
   * Load initial data from the API
   */
  private async loadInitialData(): Promise<void> {
    try {
      this.isLoading = true;
      this.hasError = false;

      // Get available symbols
      const symbols = await candlestickDataService.getAvailableSymbols();
      if (symbols && symbols.length > 0) {
        this.availableSymbols = symbols;
        
        // Set default symbol if current is not available
        if (!symbols.includes(this.currentSymbol)) {
          this.currentSymbol = symbols[0];
        }
      }

      // Get available timeframes for selected symbol
      const timeframes = await candlestickDataService.getAvailableIntervals(this.currentSymbol);
      if (timeframes && timeframes.length > 0) {
        this.availableTimeframes = timeframes;
        
        // Set default timeframe if current is not available
        if (!timeframes.includes(this.currentTimeframe)) {
          this.currentTimeframe = timeframes[0];
        }
      }

      // Load chart data
      await this.updateChartData();
      
      this.isLoading = false;
    } catch (error) {
      console.error("Failed to load initial data:", error);
      this.hasError = true;
      this.errorMessage = "Failed to connect to the data service. Please check if the backend is running.";
      this.isLoading = false;
    }
  }

  /**
   * Change selected symbol
   */
  public async changeSymbol(symbol: string): Promise<void> {
    this.isLoading = true;
    this.hasError = false;
    this.currentSymbol = symbol;
    
    // Stop real-time updates while changing symbol
    this.stopRealTimeUpdates();
    
    try {
      // Update available timeframes for this symbol
      const timeframes = await candlestickDataService.getAvailableIntervals(symbol);
      if (timeframes && timeframes.length > 0) {
        this.availableTimeframes = timeframes;
        
        // Set default timeframe if current is not available
        if (!timeframes.includes(this.currentTimeframe)) {
          this.currentTimeframe = timeframes[0];
        }
      }
      
      // Update chart data
      await this.updateChartData();
      
      // Restart real-time updates with new symbol
      this.startRealTimeUpdates();
      
    } catch (error) {
      console.error(`Failed to change symbol to ${symbol}:`, error);
      this.hasError = true;
      this.errorMessage = `Failed to load data for ${symbol}. Please try again.`;
    }
    
    this.isLoading = false;
  }

  /**
   * Change selected timeframe
   */
  public async changeTimeframe(timeframe: string): Promise<void> {
    this.isLoading = true;
    this.hasError = false;
    this.currentTimeframe = timeframe;
    
    // Stop real-time updates while changing timeframe
    this.stopRealTimeUpdates();
    
    try {
      await this.updateChartData();
      
      // Restart real-time updates with new timeframe
      this.startRealTimeUpdates();
    } catch (error) {
      console.error(`Failed to change timeframe to ${timeframe}:`, error);
      this.hasError = true;
      this.errorMessage = `Failed to load data for ${timeframe} timeframe. Please try again.`;
    }
    
    this.isLoading = false;
  }

  /**
   * Change selected time range
   */
  public async changeTimeRange(rangeId: string): Promise<void> {
    this.isLoading = true;
    this.hasError = false;
    this.currentRange = rangeId;
    
    try {
      await this.updateChartData();
      // No need to restart real-time updates as the time range only affects initial data load
    } catch (error) {
      console.error(`Failed to change time range to ${rangeId}:`, error);
      this.hasError = true;
      this.errorMessage = `Failed to load data for selected time range. Please try again.`;
    }
    
    this.isLoading = false;
  }

  /**
   * Retry loading data after an error
   */
  public async retryDataLoad(): Promise<void> {
    this.hasError = false;
    this.isLoading = true;
    
    // Stop any existing real-time updates
    this.stopRealTimeUpdates();
    
    try {
      await this.loadInitialData();
      
      if (!this.hasError) {
        this.startRealTimeUpdates();
      }
    } catch (error) {
      console.error("Retry failed:", error);
      this.hasError = true;
      this.errorMessage = "Failed to load data. Please check your connection and try again.";
    }
    
    this.isLoading = false;
  }

  /**
   * Update chart data from API
   */
  private async updateChartData(): Promise<void> {
    try {
      console.log("Updating chart data for:", this.currentSymbol, this.currentTimeframe, this.currentRange);
      
      // Get data from the service
      // Validate that currentRange is one of the expected values
      const validRanges = ['all', '1d', '4h', '1h'];
      const range = validRanges.includes(this.currentRange) ? this.currentRange as 'all' | '1d' | '4h' | '1h' : 'all';
      
      // Calculate time range for debug display
      const endTime = Date.now();
      let startTime: number;
      switch (range) {
        case '1h': startTime = endTime - 60 * 60 * 1000; break;
        case '4h': startTime = endTime - 4 * 60 * 60 * 1000; break;
        case '1d': startTime = endTime - 24 * 60 * 60 * 1000; break;
        default: startTime = endTime - 7 * 24 * 60 * 60 * 1000; break;
      }
      
      console.log("Requesting data from:", new Date(startTime), "to", new Date(endTime));
      
      const data = await candlestickDataService.getDataForRange(
        this.currentSymbol,
        this.currentTimeframe,
        range
      );
      
      console.log("Data received:", data.length, "candlesticks");
      
      if (data.length === 0) {
        console.warn(`No data returned for ${this.currentSymbol}/${this.currentTimeframe}`);
      } else {
        console.log("First candlestick:", data[0]);
        console.log("Last candlestick:", data[data.length - 1]);
      }

      // Update chart data
      this.chartData = [...data];
      this.updateTrigger += 1; // Force reactive update
      
      // Update orders based on new data
      if (this.chartData.length > 0) {
        orderService.generateSampleOrders(
          this.currentSymbol,
          this.currentTimeframe,
          this.chartData
        );
        this.orders = orderService.getOrders();
      }
      
    } catch (error) {
      console.error("Failed to update chart data:", error);
      throw error; // Re-throw to be handled by the caller
    }
  }

  /**
   * Start real-time updates for candlestick data
   */
  private startRealTimeUpdates(): void {
    // Clear any existing interval
    this.stopRealTimeUpdates();
    
    // Determine update interval based on the current timeframe
    const updateFrequency = this.getUpdateFrequencyForTimeframe(this.currentTimeframe);
    
    // Start the update interval
    this.updateInterval = window.setInterval(async () => {
      if (this.hasError) return;
      
      try {
        await this.updateLatestCandlestick();
      } catch (error) {
        console.error('Error updating latest candlestick:', error);
      }
    }, updateFrequency);
  }
  
  /**
   * Stop real-time updates
   */
  private stopRealTimeUpdates(): void {
    if (this.updateInterval !== null) {
      clearInterval(this.updateInterval);
      this.updateInterval = null;
    }
  }
  
  /**
   * Get appropriate update frequency based on timeframe
   */
  private getUpdateFrequencyForTimeframe(timeframe: string): number {
    // Adjust frequency based on timeframe - more frequent updates for shorter timeframes
    switch (timeframe) {
      case '1m': return 5 * 1000; // 5 seconds
      case '5m': return 15 * 1000; // 15 seconds
      case '15m': return 30 * 1000; // 30 seconds
      case '30m': return 45 * 1000; // 45 seconds
      case '1h': return 60 * 1000; // 1 minute
      case '4h': return 2 * 60 * 1000; // 2 minutes
      case '1d': return 5 * 60 * 1000; // 5 minutes
      default: return 60 * 1000; // Default to 1 minute
    }
  }
  
  /**
   * Update the latest candlestick data
   */
  private async updateLatestCandlestick(): Promise<void> {
    try {
      // Get the latest candlestick from the service
      const latestCandlestick = await candlestickDataService.getLatestCandlestick(
        this.currentSymbol,
        this.currentTimeframe
      );
      
      if (!latestCandlestick) {
        return;
      }
      
      // Find if we already have this candle in our data
      const existingIndex = this.chartData.findIndex(c => c.time === latestCandlestick.time);
      
      if (existingIndex >= 0) {
        // Update existing candle
        this.chartData[existingIndex] = latestCandlestick;
      } else {
        // Add new candle
        this.chartData.push(latestCandlestick);
      }
      
      // Trigger update to ensure chart refreshes
      this.updateTrigger += 1;
    } catch (error) {
      console.error(`Failed to update latest candlestick:`, error);
    }
  }
  
  /**
   * Handle order creation
   */
  private handleOrderCreated(order: Order): void {
    // Orders are already managed by the orderService
    // Just update our local reference to trigger reactivity
    this.orders = orderService.getOrders();
  }
  
  /**
   * Handle order cancellation
   */
  private handleOrderCancelled(order: Order): void {
    // Orders are already managed by the orderService
    // Just update our local reference to trigger reactivity
    this.orders = orderService.getOrders();
  }

  // Clean up
  beforeUnmount() {
    this.stopRealTimeUpdates();
  }
}
</script>

<style scoped lang="scss">
.chart-container {
  width: 100%;
  height: 100%;
  display: flex;
  flex-direction: column;
  overflow: hidden;
}

.chart-area {
  flex: 1;
  width: 100%;
}

.loading-indicator {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  height: 400px;
  width: 100%;
  background-color: #151924;
  border: 1px solid #2a2e39;
  border-radius: 4px;

  .spinner {
    width: 40px;
    height: 40px;
    border: 4px solid rgba(255, 255, 255, 0.1);
    border-radius: 50%;
    border-top: 4px solid #2962ff;
    animation: spin 1s linear infinite;
    margin-bottom: 16px;
  }

  span {
    color: #758696;
  }
}

.error-message {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  height: 400px;
  width: 100%;
  color: #f23645;
  text-align: center;
  background-color: #151924;
  border: 1px solid #2a2e39;
  border-radius: 4px;
  
  p {
    margin-bottom: 16px;
  }
  
  button {
    padding: 8px 16px;
    background-color: #f23645;
    border-color: #f23645;
    color: white;
    border-radius: 4px;
    cursor: pointer;
    
    &:hover {
      background-color: #d32f2f;
    }
  }
}

@keyframes spin {
  0% { transform: rotate(0deg); }
  100% { transform: rotate(360deg); }
}
</style>