<template>
  <div class="chart-wrapper">
    <div v-if="!chartData || chartData.length === 0" class="no-data">
      No data available
    </div>
    <div v-else class="data-table-container">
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
          <tr 
            v-for="(candle, index) in displayData" 
            :key="index" 
            :class="candle.close >= candle.open ? 'bullish' : 'bearish'"
          >
            <td>{{ formatTime(candle.time || candle.timestamp) }}</td>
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
</template>

<script lang="ts">
import { Options, Vue } from "vue-class-component";

@Options({
  props: {
    chartData: Array,
    timeframe: String
  }
})
export default class BasicChart extends Vue {
  chartData!: any[];
  timeframe!: string;
  
  get displayData() {
    if (!this.chartData || this.chartData.length === 0) {
      return [];
    }
    
    // Return the last 20 candles (most recent)
    return this.chartData.slice(-20).reverse();
  }
  
  formatTime(timestamp: number): string {
    if (!timestamp) return 'N/A';
    
    const date = new Date(timestamp);
    
    const isFullDay = ['1d', '1w', '1M'].includes(this.timeframe);
    
    if (isFullDay) {
      return date.toLocaleDateString();
    } else {
      return date.toLocaleString();
    }
  }
  
  formatPrice(price: number): string {
    if (price === undefined || price === null) return 'N/A';
    
    // Check if price is around cryptocurrency values (assume > 100)
    if (price > 100) {
      return price.toFixed(2); // Bitcoin, ETH etc.
    } else {
      return price.toFixed(4); // For smaller values
    }
  }
  
  formatChange(change: number): string {
    if (change === undefined || change === null) return 'N/A';
    
    const prefix = change >= 0 ? '+' : '';
    
    // Format based on value range
    if (Math.abs(change) > 100) {
      return `${prefix}${change.toFixed(2)}`; 
    } else if (Math.abs(change) > 1) {
      return `${prefix}${change.toFixed(3)}`;
    } else {
      return `${prefix}${change.toFixed(5)}`;
    }
  }
}
</script>

<style scoped lang="scss">
.chart-wrapper {
  display: flex;
  flex-direction: column;
  justify-content: center;
  align-items: center;
  width: 100%;
  min-height: 400px;
}

.no-data {
  display: flex;
  justify-content: center;
  align-items: center;
  width: 100%;
  height: 400px;
  color: #758696;
  font-size: 1.2rem;
  background-color: #151924;
  border-radius: 4px;
  border: 1px solid #2a2e39;
}

.data-table-container {
  width: 100%;
  overflow-x: auto;
  border-radius: 4px;
  border: 1px solid #2a2e39;
  background-color: #151924;
}

.data-table {
  width: 100%;
  border-collapse: collapse;
  
  th, td {
    padding: 10px 15px;
    text-align: right;
    border-bottom: 1px solid #2a2e39;
  }
  
  th {
    background-color: #1a1f2d;
    color: #d9d9d9;
    font-weight: 600;
    font-size: 0.9rem;
    text-transform: uppercase;
  }
  
  td {
    font-size: 0.9rem;
    font-family: monospace;
  }
  
  tr:hover {
    background-color: #1e222d;
  }
  
  tr.bullish {
    td {
      color: #089981;
    }
  }
  
  tr.bearish {
    td {
      color: #f23645;
    }
  }
}
</style>