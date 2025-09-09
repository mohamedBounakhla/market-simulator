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
      <div class="chart-header">
        <div class="chart-info">
          <span class="symbol">{{ symbol }}</span>
          <span class="interval">{{ timeframe }}</span>
          <span v-if="latestPrice" class="price" :class="priceChangeClass">
            ${{ formatPrice(latestPrice) }}
            <span class="change">{{ priceChange >= 0 ? '↑' : '↓' }} {{ Math.abs(priceChange).toFixed(2) }}%</span>
          </span>
        </div>
        <div class="connection-status" v-if="wsConnected">
          <span class="dot connected"></span>
          <span>Live</span>
          <span v-if="lastUpdate" class="last-update">{{ lastUpdate }}</span>
        </div>
      </div>
      <apexchart
          ref="chart"
          type="candlestick"
          height="400"
          :options="chartOptions"
          :series="series"
      />
    </div>
  </div>
</template>

<script lang="ts">
import { defineComponent, ref, computed, watch, onMounted, onUnmounted } from 'vue';
import VueApexCharts from 'vue3-apexcharts';
import { format, fromUnixTime } from 'date-fns';
import { ApexOptions } from 'apexcharts';
import { candlestickDataService } from '@/modules/market/services/MarketDataService';
import { ChartCandlestick } from '@/modules/market/models/Candlestick';

export default defineComponent({
  name: 'CandlestickChart',
  components: {
    apexchart: VueApexCharts
  },
  props: {
    symbol: {
      type: String,
      default: 'BTC'
    },
    chartData: {
      type: Array as () => ChartCandlestick[],
      default: () => []
    },
    isLoading: {
      type: Boolean,
      default: false
    },
    hasError: {
      type: Boolean,
      default: false
    },
    errorMessage: {
      type: String,
      default: ''
    },
    timeframe: {
      type: String,
      default: '1h'
    },
    range: {
      type: String,
      default: 'all'
    }
  },
  emits: ['retry', 'priceUpdate'],
  setup(props, { emit }) {
    // Define all refs at the top
    const chart = ref(null);
    const wsConnected = ref(false);
    const latestPrice = ref<number | null>(null);
    const previousPrice = ref<number | null>(null);
    const localChartData = ref<ChartCandlestick[]>([]);
    const lastUpdate = ref('');

    // Computed properties
    const priceChange = computed(() => {
      if (!latestPrice.value || !previousPrice.value) return 0;
      return ((latestPrice.value - previousPrice.value) / previousPrice.value) * 100;
    });

    const priceChangeClass = computed(() => {
      if (priceChange.value > 0) return 'up';
      if (priceChange.value < 0) return 'down';
      return '';
    });

    const series = computed(() => {
      const data = localChartData.value.length > 0 ? localChartData.value : props.chartData;

      if (!data || data.length === 0) {
        return [{ data: [] }];
      }

      const candleData = data.map(candle => ({
        x: Number(candle.time) * 1000,
        y: [candle.open, candle.high, candle.low, candle.close]
      }));

      return [{
        name: 'Price',
        data: candleData
      }];
    });

    // Helper functions for date formatting
    const getAxisFormat = (): string => {
      switch (props.timeframe) {
        case '1d':
        case '1w':
        case '1M':
          return 'dd MMM';
        case '1h':
        case '4h':
          return 'HH:mm';
        case '1m':
        case '5m':
        case '15m':
        case '30m':
          return 'HH:mm:ss';
        default:
          return 'HH:mm';
      }
    };

    const getTooltipFormat = (): string => {
      switch (props.timeframe) {
        case '1d':
        case '1w':
        case '1M':
          return 'dd MMM yyyy';
        case '1h':
        case '4h':
          return 'dd MMM HH:mm';
        case '1m':
        case '5m':
        case '15m':
        case '30m':
          return 'dd MMM HH:mm:ss';
        default:
          return 'dd MMM HH:mm';
      }
    };

    const chartOptions = computed((): ApexOptions => {
      let xAxisMin = undefined;
      let xAxisMax = undefined;

      if (props.range !== 'all' && series.value[0]?.data?.length > 0) {
        const data = series.value[0].data;
        const lastCandle = data[data.length - 1];
        if (lastCandle && lastCandle.x) {
          const lastTime = lastCandle.x;

          switch (props.range) {
            case '1h':
              xAxisMin = lastTime - 60 * 60 * 1000;
              break;
            case '4h':
              xAxisMin = lastTime - 4 * 60 * 60 * 1000;
              break;
            case '1d':
              xAxisMin = lastTime - 24 * 60 * 60 * 1000;
              break;
          }

          if (xAxisMin) {
            xAxisMax = lastTime;
          }
        }
      }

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
            enabled: true,
            speed: 800,
            animateGradually: {
              enabled: true,
              delay: 150
            },
            dynamicAnimation: {
              enabled: true,
              speed: 350
            }
          }
        },
        title: {
          text: '',
          align: 'left',
          style: {
            color: '#d9d9d9'
          }
        },
        tooltip: {
          enabled: true,
          theme: 'dark',
          x: {
            formatter: function(val: any): string {
              const tooltipFormat = getTooltipFormat();
              return format(fromUnixTime(val / 1000), tooltipFormat);
            }
          },
          y: {
            formatter: (value: number) => `$${value.toFixed(2)}`
          }
        },
        xaxis: {
          type: 'datetime',
          min: xAxisMin,
          max: xAxisMax,
          labels: {
            style: {
              colors: '#d9d9d9'
            },
            formatter: function(val: any): string {
              const date = fromUnixTime(val / 1000);
              const axisFormat = getAxisFormat();
              return format(date, axisFormat);
            }
          }
        },
        yaxis: {
          labels: {
            style: {
              colors: '#d9d9d9'
            },
            formatter: (value: number) => value.toFixed(2)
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
        theme: {
          mode: 'dark'
        }
      };
    });

    const formatPrice = (price: number): string => {
      if (!price || isNaN(price)) return '0.00';
      return price.toFixed(2);
    };

    const handleRealtimeUpdate = (candle: ChartCandlestick) => {
      console.log('Received real-time candle update:', candle);

      previousPrice.value = latestPrice.value;
      latestPrice.value = candle.close;
      lastUpdate.value = format(new Date(), 'HH:mm:ss');

      const existingIndex = localChartData.value.findIndex(c => c.time === candle.time);
      if (existingIndex >= 0) {
        localChartData.value[existingIndex] = candle;
      } else {
        localChartData.value.push(candle);
        if (localChartData.value.length > 500) {
          localChartData.value = localChartData.value.slice(-500);
        }
      }

      emit('priceUpdate', candle.close);
      updateChart();
    };

    const updateChart = () => {
      const chartRef = (chart.value as any)?.chart;
      if (chartRef) {
        chartRef.updateSeries([{
          name: 'Price',
          data: series.value[0].data
        }]);
      }
    };

    const subscribeToUpdates = () => {
      if (!props.symbol || !props.timeframe) return;

      console.log(`Subscribing to OHLC updates for ${props.symbol}/${props.timeframe}`);

      candlestickDataService.subscribeToUpdates(
          props.symbol,
          props.timeframe,
          (candle) => {
            wsConnected.value = true;
            handleRealtimeUpdate(candle);
          }
      );
    };

    const unsubscribeFromUpdates = () => {
      if (!props.symbol || !props.timeframe) return;

      console.log(`Unsubscribing from OHLC updates for ${props.symbol}/${props.timeframe}`);
      candlestickDataService.unsubscribeFromUpdates(props.symbol, props.timeframe);
      wsConnected.value = false;
    };

    onMounted(() => {
      if (props.chartData && props.chartData.length > 0) {
        localChartData.value = [...props.chartData];
        const lastCandle = localChartData.value[localChartData.value.length - 1];
        if (lastCandle) {
          latestPrice.value = lastCandle.close;
          previousPrice.value = lastCandle.open;
        }
      }

      subscribeToUpdates();
    });

    onUnmounted(() => {
      unsubscribeFromUpdates();
    });

    watch(() => [props.symbol, props.timeframe], () => {
      unsubscribeFromUpdates();
      subscribeToUpdates();
    });

    watch(() => props.chartData, (newData) => {
      if (newData && newData.length > 0) {
        localChartData.value = [...newData];
        const lastCandle = localChartData.value[localChartData.value.length - 1];
        if (lastCandle) {
          latestPrice.value = lastCandle.close;
          if (localChartData.value.length > 1) {
            previousPrice.value = localChartData.value[localChartData.value.length - 2].close;
          }
        }
      }
    }, { deep: true });

    return {
      chart,
      wsConnected,
      latestPrice,
      lastUpdate,
      priceChange,
      priceChangeClass,
      series,
      chartOptions,
      formatPrice
    };
  }
});
</script>