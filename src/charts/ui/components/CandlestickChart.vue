<template>
  <div class="chart-wrapper">
    <div v-if="isLoading" class="loading-indicator">
      <div class="spinner"></div>
      <span>Loading chart data...</span>
    </div>
    <div v-else-if="hasError" class="error-message">
      <p>{{ errorMessage }}</p>
      <button @click="$emit('retry')">Retry</button>
    </div>
    <div v-else class="chart-container" ref="chartContainer"></div>
  </div>
</template>

<script lang="ts">
import { Options, Vue } from "vue-class-component";
import * as LightweightCharts from "lightweight-charts";
import { ChartCandlestick } from "@/charts/domain/models/Candlestick";

@Options({
  props: {
    chartData: Array,
    isLoading: Boolean,
    hasError: Boolean,
    errorMessage: String,
    timeframe: String
  },
  emits: ['retry']
})
export default class CandlestickChart extends Vue {
  private chart: LightweightCharts.IChartApi | null = null;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  private candlestickSeries: any = null; // Using any to avoid type mismatch with different versions
  
  chartData!: ChartCandlestick[];
  isLoading!: boolean;
  hasError!: boolean;
  errorMessage!: string;
  timeframe!: string;

  mounted() {
    if (!this.hasError && !this.isLoading) {
      this.initChart();
    }
  }

  /**
   * Initialize the chart
   */
  private initChart(): void {
    const chartContainer = this.$refs.chartContainer as HTMLElement;
    if (!chartContainer) {
      console.error("Chart container not found");
      return;
    }

    // Create chart
    this.chart = LightweightCharts.createChart(chartContainer, {
      width: chartContainer.clientWidth,
      height: 400,
      layout: {
        background: { type: LightweightCharts.ColorType.Solid, color: "#151924" },
        textColor: "#d9d9d9",
      },
      grid: {
        vertLines: { color: "#1e222d" },
        horzLines: { color: "#1e222d" },
      },
      timeScale: {
        timeVisible: true,
        secondsVisible: false,
        tickMarkFormatter: (time: number) => {
          // time is already in seconds, so multiply by 1000 to get milliseconds
          const date = new Date(time * 1000);
          
          // Format time based on the current timeframe
          if (this.timeframe === '1d' || this.timeframe === '1w' || this.timeframe === '1M') {
            // For daily/weekly/monthly timeframes, show date
            return `${date.getMonth()+1}/${date.getDate()}`;
          } else {
            // For hourly/minute timeframes, show time
            return date.getHours().toString().padStart(2, '0') + ':' +
                date.getMinutes().toString().padStart(2, '0');
          }
        },
      },
    });

    try {
      // For lightweight-charts v5+
      const options = {
        upColor: "#089981",
        downColor: "#f23645",
        borderUpColor: "#089981",
        borderDownColor: "#f23645",
        wickUpColor: "#089981",
        wickDownColor: "#f23645",
      };
      
      // Correct usage for v5.0.5
      // eslint-disable-next-line @typescript-eslint/ban-ts-comment
      // @ts-ignore - Type mismatch in lightweight-charts v5.0.5
      this.candlestickSeries = this.chart.addCandlestickSeries(options);

      // Set data
      this.updateChartData();

    } catch (error) {
      console.error("Chart initialization failed:", error);
      this.$emit('retry');
    }

    // Handle window resize
    window.addEventListener('resize', this.handleResize);
  }

  /**
   * Handle window resize
   */
  private handleResize = (): void => {
    if (!this.$refs || !this.$refs.chartContainer) {
      return;
    }

    if (this.chart) {
      const container = this.$refs.chartContainer as HTMLElement;
      this.chart.resize(container.clientWidth, 400);
      this.chart.timeScale().fitContent();
    }
  };

  /**
   * Update chart data
   */
  private updateChartData(): void {
    if (!this.candlestickSeries || !this.chart) return;
    
    if (!this.chartData || this.chartData.length === 0) {
      console.warn("No chart data available to display");
      return;
    }
    
    console.log("Setting chart data:", this.chartData.length, "candlesticks");
    try {
      this.candlestickSeries.setData(this.chartData);
      this.chart.timeScale().fitContent();
    } catch (error) {
      console.error("Error setting chart data:", error);
    }
  }

  /**
   * Watch for prop changes
   */
  updated() {
    if (this.isLoading || this.hasError) {
      // Do not update chart if loading or error
      return;
    }

    if (!this.chart) {
      this.initChart();
    } else if (this.chartData && this.chartData.length > 0) {
      this.updateChartData();
    }
  }

  // Clean up
  beforeUnmount() {
    window.removeEventListener('resize', this.handleResize);

    if (this.chart) {
      this.chart.remove();
      this.chart = null;
      this.candlestickSeries = null;
    }
  }
}
</script>

<style scoped lang="scss">
.chart-wrapper {
  display: flex;
  justify-content: center;
  align-items: center;
  flex: 1;
  width: 100%;
}

.chart-container {
  width: 80%;
  min-height: 400px;
  border: 1px solid #2a2e39;
  border-radius: 4px;
  background-color: #151924;
}

.loading-indicator {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  flex: 1;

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
  flex: 1;
  color: #f23645;
  text-align: center;
  
  p {
    margin-bottom: 16px;
  }
  
  button {
    padding: 8px 16px;
    background-color: #f23645;
    border-color: #f23645;
    color: white;
    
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