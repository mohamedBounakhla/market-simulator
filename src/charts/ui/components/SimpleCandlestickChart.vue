<template>
  <div class="chart-wrapper">
    <div class="chart-container" ref="chartContainer">
      <!-- Fallback when chart doesn't load -->
      <div v-if="!chartLoaded" class="fallback-chart">
        <table class="data-table">
          <thead>
            <tr>
              <th>Time</th>
              <th>Open</th>
              <th>High</th>
              <th>Low</th>
              <th>Close</th>
              <th>Change</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="(candle, index) in displayData" :key="index" :class="candle.close >= candle.open ? 'green' : 'red'">
              <td>{{ formatTime(candle.time) }}</td>
              <td>{{ formatPrice(candle.open) }}</td>
              <td>{{ formatPrice(candle.high) }}</td>
              <td>{{ formatPrice(candle.low) }}</td>
              <td>{{ formatPrice(candle.close) }}</td>
              <td>{{ formatChange(candle.close - candle.open) }}</td>
            </tr>
          </tbody>
        </table>
      </div>
    </div>
  </div>
</template>

<script lang="ts">
import { Options, Vue } from "vue-class-component";
import { ChartCandlestick } from "@/charts/domain/models/Candlestick";
import { Time } from "lightweight-charts";

@Options({
  props: {
    chartData: Array,
    timeframe: String
  }
})
export default class SimpleCandlestickChart extends Vue {
  chartData!: ChartCandlestick[];
  timeframe!: string;
  chartLoaded = false;
  
  get displayData(): ChartCandlestick[] {
    if (this.chartData && this.chartData.length > 0) {
      return this.chartData.slice(-10); // Show last 10 candlesticks
    } else {
      return this.generateDemoData(10);
    }
  }
  
  mounted() {
    this.loadChartLibrary();
  }
  
  // Load chart library dynamically to avoid assertion errors
  private async loadChartLibrary() {
    try {
      // Try to load the library at runtime
      const LightweightCharts = await import('lightweight-charts');
      
      // Initialize the chart once the library is loaded
      this.$nextTick(() => {
        this.initChart(LightweightCharts);
      });
    } catch (error) {
      console.error("Failed to load chart library:", error);
      // Fallback to table view is already in the template
    }
  }

  private initChart(LightweightCharts: any): void {
    try {
      const chartContainer = this.$refs.chartContainer as HTMLElement;
      if (!chartContainer) {
        console.error("Chart container not found");
        return;
      }

      // Create minimal chart configuration to avoid compatibility issues
      const chart = LightweightCharts.createChart(chartContainer, {
        width: chartContainer.clientWidth,
        height: 400,
      });

      // Generate demo data if needed
      const data = this.chartData && this.chartData.length > 0 ? 
        this.chartData : 
        this.generateDemoData(20);
          
      console.log("Chart data:", data.length, "candlesticks");
      
      // Add series with explicit type parameter for lightweight-charts v5
      const series = chart.addAreaSeries({
        lineColor: '#2962FF',
        topColor: 'rgba(41, 98, 255, 0.3)',
        bottomColor: 'rgba(41, 98, 255, 0.0)',
      });
      
      // Transform data to area chart format (using close price)
      const areaData = data.map(candle => ({
        time: candle.time,
        value: candle.close
      }));
      
      series.setData(areaData);
      chart.timeScale().fitContent();
      
      this.chartLoaded = true;
      
      // Add resize handler
      window.addEventListener('resize', () => {
        if (chartContainer) {
          chart.resize(chartContainer.clientWidth, 400);
          chart.timeScale().fitContent();
        }
      });
    } catch (error) {
      console.error("Failed to initialize chart:", error);
      // Fallback to table view is already in the template
    }
  }
  
  // Format functions for the fallback table display
  private formatTime(time: any): string {
    const date = new Date(Number(time) * 1000);
    return date.toLocaleString();
  }
  
  private formatPrice(price: number): string {
    return price.toFixed(2);
  }
  
  private formatChange(change: number): string {
    const prefix = change >= 0 ? '+' : '';
    return `${prefix}${change.toFixed(2)}`;
  }
  
  private generateDemoData(count: number): ChartCandlestick[] {
    const data: ChartCandlestick[] = [];
    const now = Math.floor(Date.now() / 1000);
    let price = 50000;
    
    for (let i = 0; i < count; i++) {
      const timeValue = now - (count - i) * 3600; // One hour intervals
      const change = (Math.random() * 2 - 1) * 100;
      const open = price;
      const close = open + change;
      const high = Math.max(open, close) + Math.random() * 50;
      const low = Math.min(open, close) - Math.random() * 50;
      
      data.push({
        time: timeValue as unknown as Time,
        open,
        high,
        low,
        close,
        volume: Math.floor(Math.random() * 10) + 1
      });
      
      price = close;
    }
    
    return data;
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
  overflow: auto;
}

.fallback-chart {
  width: 100%;
  height: 100%;
  padding: 20px;
  overflow: auto;
}

.data-table {
  width: 100%;
  border-collapse: collapse;
  
  th, td {
    padding: 8px;
    text-align: right;
    border-bottom: 1px solid #2a2e39;
  }
  
  th {
    background-color: #1a1f2d;
    color: #d9d9d9;
    font-weight: bold;
  }
  
  tr.green td {
    color: #089981;
  }
  
  tr.red td {
    color: #f23645;
  }
  
  tr:hover {
    background-color: #1e222d;
  }
}
</style>