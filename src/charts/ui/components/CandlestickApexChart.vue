<template>
  <div class="chart-area">
    <div v-if="isLoading" class="loading-indicator">
      <div class="spinner"></div>
      <span>Loading chart data...</span>
    </div>
    <div v-else-if="hasError" class="error-message">
      <p>{{ errorMessage }}</p>
      <button @click="$emit('retry')">Retry</button>
    </div>
    <div v-else class="chart-container">
      <apexchart
        ref="chart"
        type="candlestick"
        height="400"
        :options="chartOptions"
        :series="series"
      ></apexchart>
    </div>
  </div>
</template>

<script lang="ts">
import { Options, Vue } from "vue-class-component";
import { ChartCandlestick } from "@/charts/domain/models/Candlestick";
import VueApexCharts from 'vue3-apexcharts';
// eslint-disable-next-line @typescript-eslint/ban-ts-comment
// @ts-ignore - Avoid type errors with apexcharts
import { ApexOptions } from 'apexcharts';

@Options({
  components: {
    apexchart: VueApexCharts
  },
  props: {
    chartData: Array,
    isLoading: Boolean,
    hasError: Boolean,
    errorMessage: String,
    timeframe: String,
    orders: Array
  },
  emits: ['retry']
})
export default class CandlestickApexChart extends Vue {
  chartData!: ChartCandlestick[];
  isLoading!: boolean;
  hasError!: boolean;
  errorMessage!: string;
  timeframe!: string;
  orders!: any[] | undefined;

  get series() {
    if (!this.chartData || this.chartData.length === 0) {
      return [{
        data: []
      }];
    }

    // Transform data for ApexCharts
    const data = this.chartData.map(candle => ({
      x: new Date(Number(candle.time) * 1000), // Convert seconds to milliseconds
      y: [candle.open, candle.high, candle.low, candle.close]
    }));

    return [{
      name: 'Price',
      data: data
    }];
  }

  get chartOptions(): ApexOptions {
    const buyOrders = this.transformOrders('buy');
    const sellOrders = this.transformOrders('sell');

    return {
      chart: {
        type: 'candlestick',
        height: 400,
        toolbar: {
          show: true,
          tools: {
            download: false,
            selection: true,
            zoom: true,
            zoomin: true,
            zoomout: true,
            pan: true,
            reset: true
          }
        },
        background: '#151924',
        animations: {
          enabled: false // Disable animations for better performance
        }
      },
      title: {
        text: `${this.getSymbolFromSeries()} - ${this.timeframe || ''}`,
        align: 'left',
        style: {
          color: '#d9d9d9'
        }
      },
      tooltip: {
        enabled: true,
        theme: 'dark',
        x: {
          format: this.getTimeFormat()
        }
      },
      xaxis: {
        type: 'datetime',
        labels: {
          style: {
            colors: '#d9d9d9'
          },
          datetimeFormatter: {
            year: 'yyyy',
            month: 'MMM \'yy',
            day: 'dd MMM',
            hour: 'HH:mm'
          }
        }
      },
      yaxis: {
        labels: {
          style: {
            colors: '#d9d9d9'
          },
          formatter: (value) => {
            return value.toFixed(2);
          }
        },
        tooltip: {
          enabled: true
        }
      },
      grid: {
        borderColor: '#2a2e39',
        strokeDashArray: 0,
        position: 'back'
      },
      plotOptions: {
        candlestick: {
          colors: {
            upward: '#089981',
            downward: '#f23645'
          },
          wick: {
            useFillColor: true,
          }
        }
      },
      annotations: {
        points: [
          ...buyOrders,
          ...sellOrders
        ]
      },
      theme: {
        mode: 'dark'
      }
    };
  }

  mounted() {
    // Ensure ApexCharts is properly initialized with a delay
    setTimeout(() => {
      this.setupResizeListener();
    }, 300);
  }

  beforeUnmount() {
    window.removeEventListener('resize', this.handleResize);
  }

  /**
   * Set up window resize listener
   */
  private setupResizeListener(): void {
    window.addEventListener('resize', this.handleResize);
    
    // Add delay before initial resize to ensure chart is rendered
    setTimeout(() => {
      this.handleResize();
    }, 500);
  }

  /**
   * Handle window resize
   */
  private handleResize = (): void => {
    // Access refs directly but with safety checks
    if (!this.$refs) return;
    
    const chartRef = this.$refs.chart as any;
    if (!chartRef) return;
    
    // Access the ApexCharts instance safely
    if (chartRef?.chart) {
      try {
        chartRef.chart.updateOptions({
          chart: {
            width: '100%'
          }
        });
      } catch (error) {
        console.error('Error updating chart size:', error);
      }
    }
  };

  /**
   * Get time format based on timeframe
   */
  private getTimeFormat(): string {
    switch (this.timeframe) {
      case '1d':
      case '1w':
      case '1M':
        return 'dd MMM yyyy';
      case '1h':
      case '4h':
        return 'dd MMM HH:mm';
      default:
        return 'HH:mm:ss';
    }
  }

  /**
   * Extract symbol name from the chart data
   */
  private getSymbolFromSeries(): string {
    // Try to get from props or return default
    return 'Market Data';
  }

  /**
   * Transform orders to ApexCharts annotation format
   */
  private transformOrders(type: 'buy' | 'sell'): any[] {
    if (!this.orders || this.orders.length === 0) {
      return [];
    }

    const filteredOrders = this.orders.filter(order => order.type.toLowerCase() === type);
    
    return filteredOrders.map(order => ({
      x: new Date(order.timestamp).getTime(),
      y: order.price,
      marker: {
        size: 6,
        fillColor: type === 'buy' ? '#0A9D58' : '#E53935',
        strokeColor: '#fff',
        strokeWidth: 2,
        shape: type === 'buy' ? 'triangle' : 'inverted-triangle',
      },
      label: {
        text: `${type.toUpperCase()} ${order.amount}`,
        borderColor: type === 'buy' ? '#0A9D58' : '#E53935',
        style: {
          color: '#fff',
          background: type === 'buy' ? '#0A9D58' : '#E53935',
        }
      }
    }));
  }
}
</script>

<style scoped lang="scss">
.chart-area {
  width: 100%;
  min-height: 400px;
  position: relative;
}

.chart-container {
  width: 100%;
  height: 400px;
  border: 1px solid #2a2e39;
  border-radius: 4px;
  background-color: #151924;
  overflow: hidden;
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

:deep(.apexcharts-menu-item) {
  color: #333;
}

:deep(.apexcharts-toolbar) {
  z-index: 5;
}
</style>