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
        }
    },
    emits: ['retry', 'priceUpdate'],
    setup(props, { emit }) {
        // Local state
        const wsConnected = ref(false);
        const latestPrice = ref<number | null>(null);
        const previousPrice = ref<number | null>(null);
        const localChartData = ref<ChartCandlestick[]>([]);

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

            // Transform data for ApexCharts
            const candleData = data.map(candle => ({
                x: new Date(Number(candle.time) * 1000),
                y: [candle.open, candle.high, candle.low, candle.close]
            }));

            return [{
                name: 'Price',
                data: candleData
            }];
        });

        const chartOptions = computed((): ApexOptions => ({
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
                    format: getTimeFormat()
                },
                y: {
                    formatter: (value: number) => `$${value.toFixed(2)}`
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
        }));

        // Methods
        const getTimeFormat = (): string => {
            switch (props.timeframe) {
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
        };

        const formatPrice = (price: number): string => {
            if (!price || isNaN(price)) return '0.00';
            return price.toFixed(2);
        };

        const handleRealtimeUpdate = (candle: ChartCandlestick) => {
            console.log('Received real-time candle update:', candle);

            // Update latest price
            previousPrice.value = latestPrice.value;
            latestPrice.value = candle.close;

            // Update local chart data
            const existingIndex = localChartData.value.findIndex(c => c.time === candle.time);
            if (existingIndex >= 0) {
                // Update existing candle
                localChartData.value[existingIndex] = candle;
            } else {
                // Add new candle
                localChartData.value.push(candle);
                // Keep only last 500 candles for performance
                if (localChartData.value.length > 500) {
                    localChartData.value = localChartData.value.slice(-500);
                }
            }

            // Emit price update
            emit('priceUpdate', candle.close);

            // Update chart
            updateChart();
        };

        const updateChart = () => {
            const chartRef = (refs.chart as any)?.chart;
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

        // Lifecycle and watchers
        onMounted(() => {
            // Copy initial data
            if (props.chartData && props.chartData.length > 0) {
                localChartData.value = [...props.chartData];
                const lastCandle = localChartData.value[localChartData.value.length - 1];
                if (lastCandle) {
                    latestPrice.value = lastCandle.close;
                    previousPrice.value = lastCandle.open;
                }
            }

            // Subscribe to WebSocket updates
            subscribeToUpdates();
        });

        onUnmounted(() => {
            unsubscribeFromUpdates();
        });

        // Watch for symbol or timeframe changes
        watch(() => [props.symbol, props.timeframe], () => {
            unsubscribeFromUpdates();
            subscribeToUpdates();
        });

        // Watch for new chart data from parent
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

        // Template refs
        const refs = {
            chart: ref(null)
        };

        return {
            ...refs,
            wsConnected,
            latestPrice,
            priceChange,
            priceChangeClass,
            series,
            chartOptions,
            formatPrice
        };
    }
});
</script>

<style scoped>
.chart-area {
    width: 100%;
    height: 100%;
    position: relative;
}

.loading-indicator {
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    height: 400px;
}

.spinner {
    width: 40px;
    height: 40px;
    border: 4px solid rgba(255, 255, 255, 0.1);
    border-top-color: #089981;
    border-radius: 50%;
    animation: spin 1s linear infinite;
}

@keyframes spin {
    to { transform: rotate(360deg); }
}

.error-message {
    text-align: center;
    padding: 2rem;
    color: #f23645;
}

.error-message button {
    margin-top: 1rem;
    padding: 0.5rem 1rem;
    background: #089981;
    color: white;
    border: none;
    border-radius: 4px;
    cursor: pointer;
}

.chart-header {
    display: flex;
    justify-content: space-between;
    align-items: center;
    padding: 0.5rem 1rem;
    background: rgba(0, 0, 0, 0.2);
    border-bottom: 1px solid #2a2e39;
}

.chart-info {
    display: flex;
    align-items: center;
    gap: 1rem;
}

.symbol {
    font-weight: bold;
    font-size: 1.2rem;
}

.interval {
    color: #888;
}

.price {
    font-size: 1.1rem;
}

.price.up {
    color: #089981;
}

.price.down {
    color: #f23645;
}

.change {
    font-size: 0.9rem;
    margin-left: 0.5rem;
}

.connection-status {
    display: flex;
    align-items: center;
    gap: 0.5rem;
    color: #888;
}

.dot {
    width: 8px;
    height: 8px;
    border-radius: 50%;
    background: #888;
}

.dot.connected {
    background: #089981;
    animation: pulse 2s infinite;
}

@keyframes pulse {
    0%, 100% { opacity: 1; }
    50% { opacity: 0.5; }
}
</style>