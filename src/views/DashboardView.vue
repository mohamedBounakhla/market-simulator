<template>
    <div class="dashboard">
        <!-- Header -->
        <header class="dashboard-header">
            <h1>Trading Platform</h1>
            <div class="header-controls">
                <SymbolSelector
                    :selected="selectedSymbol"
                    @change="onSymbolChange"
                />
                <div class="user-info">
                    <span>{{ username }}</span>
                    <button @click="logout" class="logout-btn">Logout</button>
                </div>
            </div>
        </header>

        <!-- Main Content -->
        <div class="dashboard-content">
            <!-- Left Sidebar - Portfolio -->
            <aside class="sidebar-left">
                <PortfolioSummary />
            </aside>

            <!-- Center - Chart -->
            <main class="main-content">
                <div class="chart-controls">
                    <TimeframeSelector
                        :timeframes="timeframes"
                        :selected-timeframe="selectedTimeframe"
                        @timeframe-changed="onTimeframeChange"
                    />
                    <TimeRangeSelector
                        :ranges="timeRanges"
                        :selected-range="selectedRange"
                        @range-changed="onRangeChange"
                    />
                </div>
                <div class="chart-container">
                    <CandlestickChart
                        :chart-data="chartData"
                        :is-loading="chartLoading"
                        :has-error="chartError"
                        :error-message="chartErrorMessage"
                        :timeframe="selectedTimeframe"
                        @retry="loadChartData"
                    />
                </div>
            </main>

            <!-- Right Sidebar - Trading -->
            <aside class="sidebar-right">
                <div class="trading-panels">
                    <div class="panel">
                        <OrderForm
                            :symbol="selectedSymbol"
                            :current-price="currentPrice"
                            @order-created="onOrderCreated"
                        />
                    </div>
                    <div class="panel">
                        <OrderBook
                            :symbol="selectedSymbol"
                            :levels="10"
                        />
                    </div>
                    <div class="panel">
                        <OrderList />
                    </div>
                </div>
            </aside>
        </div>
    </div>
</template>

<script lang="ts">
import { defineComponent, ref, computed, onMounted, onUnmounted, watch } from 'vue';
import { useRouter } from 'vue-router';

// Components
import PortfolioSummary from '@/modules/portfolio/components/PortfolioSummary.vue';
import SymbolSelector from '@/modules/market/components/SymbolSelector.vue';
import TimeframeSelector from '@/modules/market/components/TimeframeSelector.vue';
import TimeRangeSelector from '@/modules/market/components/TimeRangeSelector.vue';
import CandlestickChart from '@/modules/market/components/CandlestickChart.vue';
import OrderForm from '@/modules/trading/components/OrderForm.vue';
import OrderBook from '@/modules/trading/components/OrderBook.vue';
import OrderList from '@/modules/trading/components/OrderList.vue';

// Services
import { candlestickDataService } from '@/modules/market/services/MarketDataService';
import { authService } from '@/modules/auth/api/AuthService';
import { orderService } from '@/modules/trading/services/OrderService';

// Type for range values
type RangeType = 'all' | '1d' | '4h' | '1h';

export default defineComponent({
    name: 'DashboardView',
    components: {
        PortfolioSummary,
        SymbolSelector,
        TimeframeSelector,
        TimeRangeSelector,
        CandlestickChart,
        OrderForm,
        OrderBook,
        OrderList
    },
    setup() {
        const router = useRouter();

        // State
        const selectedSymbol = ref('BTC');
        const selectedTimeframe = ref('1d');
        const selectedRange = ref<RangeType>('all');
        const chartData = ref<any[]>([]);
        const chartLoading = ref(true);
        const chartError = ref(false);
        const chartErrorMessage = ref('');
        const currentPrice = ref(0);
        const username = ref('');

        // Available options
        const timeframes = ['1m', '5m', '15m', '30m', '1h', '4h', '1d', '1w'];
        const timeRanges = [
            { id: 'all', label: 'All' },
            { id: '1d', label: '1 Day' },
            { id: '4h', label: '4 Hours' },
            { id: '1h', label: '1 Hour' }
        ];

        // Methods
        const loadChartData = async () => {
            try {
                chartLoading.value = true;
                chartError.value = false;
                chartErrorMessage.value = '';

                console.log(`Loading chart data for ${selectedSymbol.value}, ${selectedTimeframe.value}, ${selectedRange.value}`);

                // Explicitly handle the range parameter
                const rangeParam = selectedRange.value as RangeType;

                const data = await candlestickDataService.getDataForRange(
                    selectedSymbol.value,
                    selectedTimeframe.value,
                    rangeParam
                );

                if (data && data.length > 0) {
                    chartData.value = data;
                    // Set current price from latest candle
                    currentPrice.value = data[data.length - 1]?.close || 0;
                } else {
                    chartData.value = [];
                    console.warn('No chart data received');
                }
            } catch (error: any) {
                console.error('Failed to load chart data:', error);
                chartError.value = true;
                chartErrorMessage.value = error.message || 'Failed to load chart data';
            } finally {
                chartLoading.value = false;
            }
        };

        const onSymbolChange = (symbol: string) => {
            console.log('Symbol changed to:', symbol);
            selectedSymbol.value = symbol;
            loadChartData();
        };

        const onTimeframeChange = (timeframe: string) => {
            console.log('Timeframe changed to:', timeframe);
            selectedTimeframe.value = timeframe;
            loadChartData();
        };

        const onRangeChange = (range: string) => {
            console.log('Range changed to:', range);
            // Validate range is one of the allowed values
            if (range === 'all' || range === '1d' || range === '4h' || range === '1h') {
                selectedRange.value = range as RangeType;
                loadChartData();
            } else {
                console.error('Invalid range value:', range);
            }
        };

        const onOrderCreated = (order: any) => {
            console.log('Order created:', order);
            // Optionally refresh portfolio or show notification
        };

        const logout = () => {
            authService.logout();
            router.push('/auth');
        };

        // Lifecycle
        onMounted(async () => {
            // Get username
            username.value = authService.getUsername() || 'User';

            // Initialize services
            await orderService.initialize();

            // Load initial chart data
            await loadChartData();

            // Set up auto-refresh for chart data (every 30 seconds)
            const refreshInterval = setInterval(() => {
                loadChartData();
            }, 30000);

            // Clean up on unmount
            onUnmounted(() => {
                clearInterval(refreshInterval);
            });
        });

        // Watch for symbol changes
        watch(selectedSymbol, () => {
            loadChartData();
        });

        return {
            selectedSymbol,
            selectedTimeframe,
            selectedRange,
            chartData,
            chartLoading,
            chartError,
            chartErrorMessage,
            currentPrice,
            username,
            timeframes,
            timeRanges,
            onSymbolChange,
            onTimeframeChange,
            onRangeChange,
            onOrderCreated,
            loadChartData,
            logout
        };
    }
});
</script>

<style scoped>
.dashboard {
    display: flex;
    flex-direction: column;
    height: 100vh;
    background: #0d0d0d;
    color: #d9d9d9;
}

.dashboard-header {
    display: flex;
    justify-content: space-between;
    align-items: center;
    padding: 16px 24px;
    background: #151924;
    border-bottom: 1px solid #2a2e39;
}

.dashboard-header h1 {
    margin: 0;
    font-size: 24px;
}

.header-controls {
    display: flex;
    align-items: center;
    gap: 24px;
}

.user-info {
    display: flex;
    align-items: center;
    gap: 12px;
}

.logout-btn {
    padding: 6px 12px;
    background: #f23645;
    color: white;
    border: none;
    border-radius: 4px;
    cursor: pointer;
    font-size: 14px;
}

.logout-btn:hover {
    background: #d92635;
}

.dashboard-content {
    flex: 1;
    display: flex;
    overflow: hidden;
}

.sidebar-left {
    width: 320px;
    padding: 16px;
    background: #151924;
    border-right: 1px solid #2a2e39;
    overflow-y: auto;
}

.main-content {
    flex: 1;
    display: flex;
    flex-direction: column;
    padding: 16px;
    min-width: 0;
}

.chart-controls {
    display: flex;
    gap: 16px;
    margin-bottom: 16px;
}

.chart-container {
    flex: 1;
    background: #151924;
    border-radius: 8px;
    padding: 16px;
    min-height: 400px;
}

.sidebar-right {
    width: 450px;
    padding: 16px;
    background: #151924;
    border-left: 1px solid #2a2e39;
    overflow-y: auto;
}

.trading-panels {
    display: flex;
    flex-direction: column;
    gap: 16px;
}

.panel {
    background: #1a1a1a;
    border-radius: 8px;
    padding: 16px;
}

/* Responsive adjustments */
@media (max-width: 1400px) {
    .sidebar-left {
        width: 280px;
    }
    .sidebar-right {
        width: 400px;
    }
}

@media (max-width: 1200px) {
    .dashboard-content {
        flex-direction: column;
    }

    .sidebar-left,
    .sidebar-right {
        width: 100%;
        border: none;
        border-bottom: 1px solid #2a2e39;
    }
}
</style>