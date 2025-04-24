<template>
    <div class="market-simulator">
        <div class="chart-controls">
            <div class="timeframe-selector">
                <span>Timeframe:</span>
                <button
                    v-for="tf in availableTimeframes"
                    :key="tf"
                    :class="{ active: currentTimeframe === tf }"
                    @click="changeTimeframe(tf)"
                >
                    {{ tf }}
                </button>
            </div>
            <div class="time-range-selector">
                <span>Range:</span>
                <button
                    v-for="range in timeRanges"
                    :key="range.id"
                    :class="{ active: currentRange === range.id }"
                    @click="changeTimeRange(range.id)"
                >
                    {{ range.label }}
                </button>
            </div>
        </div>
        <div class="chart-wrapper">
            <div class="chart-container" ref="chartContainer"></div>
        </div>
    </div>
</template>

<script lang="ts">
import { Options, Vue } from "vue-class-component";
import {
    createChart,
    IChartApi,
    ColorType,
    CandlestickSeries,
    ISeriesApi,
    SeriesType,
    Time
} from "lightweight-charts";
import {
    candlestickDataService,
    Timeframe
} from "@/charts/application/services/CandlestickDataService";
import { CandlestickData } from "@/charts/infrastructure/raw_data/data";

// Define the type expected by lightweight-charts
interface ChartCandlestick {
    time: Time;
    open: number;
    high: number;
    low: number;
    close: number;
}

@Options({
    components: {},
})
export default class HomeView extends Vue {
    private chart: IChartApi | null = null;
    private candlestickSeries: ISeriesApi<"Candlestick"> | null = null;

    // Current settings
    private currentTimeframe = Timeframe.Minute1;
    private currentRange = 'all';

    // Available options
    private availableTimeframes = [
        Timeframe.Minute1,
        Timeframe.Minute5,
        Timeframe.Minute15,
        Timeframe.Minute30,
        Timeframe.Hour1,
        Timeframe.Hour4,
        Timeframe.Day1
    ];

    private timeRanges = [
        { id: 'all', label: 'All Data' },
        { id: '1d', label: '1 Day' },
        { id: '4h', label: '4 Hours' },
        { id: '1h', label: '1 Hour' }
    ];

    mounted() {
        this.initChart();
    }

    private initChart(): void {
        const chartContainer = this.$refs.chartContainer as HTMLElement;
        if (!chartContainer) {
            console.error("Chart container not found");
            return;
        }

        // Create chart - width is controlled by container CSS now
        this.chart = createChart(chartContainer, {
            width: chartContainer.clientWidth,
            height: 400,
            layout: {
                background: { type: ColorType.Solid, color: "#151924" },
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
                    const date = new Date(time * 1000);
                    return date.getHours().toString().padStart(2, '0') + ':' +
                        date.getMinutes().toString().padStart(2, '0');
                },
            },
        });

        try {
            // Add candlestick series
            this.candlestickSeries = this.chart.addSeries(CandlestickSeries, {
                upColor: "#089981",
                downColor: "#f23645",
                borderVisible: false,
                wickUpColor: "#089981",
                wickDownColor: "#f23645",
            });

            // Initial data load
            this.updateChartData();

            console.log("Chart initialization successful!");
        } catch (error) {
            console.error("Chart initialization failed:", error);
        }

        // Handle window resize
        window.addEventListener('resize', this.handleResize);
    }

    // Handle window resize
    private handleResize = (): void => {
        // Add a safety check to prevent errors when component is being unmounted
        if (!this.$refs || !this.$refs.chartContainer) {
            return;
        }

        if (this.chart) {
            const container = this.$refs.chartContainer as HTMLElement;
            this.chart.resize(container.clientWidth, 400);
            this.chart.timeScale().fitContent();
        }
    };

    // Change timeframe
    public changeTimeframe(timeframe: Timeframe): void {
        this.currentTimeframe = timeframe;
        this.updateChartData();
    }

    // Change time range
    public changeTimeRange(rangeId: string): void {
        this.currentRange = rangeId;
        this.updateChartData();
    }

    // Update chart data
    private updateChartData(): void {
        if (!this.candlestickSeries || !this.chart) return;

        // Get data based on selected options
        const rawData = candlestickDataService.getDataForRange(
            this.currentRange as 'all' | '1d' | '4h' | '1h',
            this.currentTimeframe
        );

        // Convert to the format expected by lightweight-charts
        const chartData: ChartCandlestick[] = rawData.map(item => ({
            time: item.time as Time,
            open: item.open,
            high: item.high,
            low: item.low,
            close: item.close
        }));

        // Update chart
        this.candlestickSeries.setData(chartData);
        this.chart.timeScale().fitContent();
    }

    // Clean up
    beforeUnmount() {
        // Make sure to remove event listener first to avoid any potential calls after cleanup
        window.removeEventListener('resize', this.handleResize);

        // Then clean up the chart
        if (this.chart) {
            this.chart.remove();
            this.chart = null;
            this.candlestickSeries = null;
        }
    }
}
</script>

<style scoped lang="scss">
.market-simulator {
    width: 100%;
    height: 100vh;
    display: flex;
    flex-direction: column;
    padding: 20px;
    background-color: #0e1217;
    color: #d9d9d9;
}

.chart-controls {
    display: flex;
    flex-wrap: wrap;
    gap: 16px;
    margin-bottom: 16px;

    .timeframe-selector, .time-range-selector {
        display: flex;
        align-items: center;
        gap: 8px;

        span {
            font-size: 14px;
            color: #758696;
        }
    }
}

button {
    padding: 6px 12px;
    background-color: #1e222d;
    color: #d9d9d9;
    border: 1px solid #2a2e39;
    border-radius: 4px;
    cursor: pointer;
    font-size: 13px;
    transition: all 0.2s ease;

    &:hover {
        background-color: #2a2e39;
    }

    &.active {
        background-color: #2962ff;
        border-color: #2962ff;
        color: white;
    }
}

.chart-wrapper {
    display: flex;
    justify-content: center;
    align-items: center;
    flex: 1;
    width: 100%;
}

.chart-container {
    width: 60%;
    min-height: 400px;
    border: 1px solid #2a2e39;
    border-radius: 4px;
    background-color: #151924;
}
</style>