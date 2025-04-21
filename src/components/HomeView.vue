<template>
    <div class="market-simulator">
        <div class="chart-container" ref="chartContainer"></div>
    </div>
</template>

<script lang="ts">
import { Options, Vue } from "vue-class-component";
import {
    createChart,
    IChartApi,
    ColorType,
    CandlestickSeries
} from "lightweight-charts";

@Options({
    components: {},
})
export default class HomeView extends Vue {
    private chart: IChartApi | null = null;

    mounted() {
        // Log the version of lightweight-charts
        // eslint-disable-next-line @typescript-eslint/no-var-requires
        console.log("Lightweight Charts version:", require('lightweight-charts/package.json').version);

        this.initChart();
        console.log(this.chart);

        // Hide the TradingView logo
        this.hideTradingViewLogo();
    }

    private hideTradingViewLogo(): void {
        // Function to hide the logo
        const hideLogoElement = () => {
            const logoElement = document.getElementById('tv-attr-logo');
            if (logoElement) {
                logoElement.style.display = 'none';
                console.log('TradingView logo hidden');
            } else {
                // If the element doesn't exist yet, try again after a short delay
                setTimeout(hideLogoElement, 100);
            }
        };

        // Initial call
        hideLogoElement();
    }

    private initChart(): void {
        const chartContainer = this.$refs.chartContainer as HTMLElement;
        if (!chartContainer) {
            console.error("Chart container not found");
            return;
        }

        // Create the chart instance with the new API
        this.chart = createChart(chartContainer, {
            width: 800,
            height: 400,
            layout: {
                background: { type: ColorType.Solid, color: "#ffffff" },
                textColor: "#333",
            },
            grid: {
                vertLines: { color: "#f0f0f0" },
                horzLines: { color: "#f0f0f0" },
            },
            timeScale: {
                timeVisible: true,
                secondsVisible: false,
            },
        });

        try {
            // Use the modern approach with addSeries method
            const candlestickSeries = this.chart.addSeries(CandlestickSeries, {
                upColor: "#26a69a",
                downColor: "#ef5350",
                borderVisible: false,
                wickUpColor: "#26a69a",
                wickDownColor: "#ef5350",
            });

            // Generate and set sample data
            const data = this.generateSampleData();
            candlestickSeries.setData(data);

            // Fit the chart content
            this.chart.timeScale().fitContent();
            console.log("Chart initialization successful!");
        } catch (error) {
            console.error("Chart initialization failed:", error);
            console.log("Available chart methods:", Object.getOwnPropertyNames(Object.getPrototypeOf(this.chart)));
        }
    }

    // Generate sample OHLC data
    private generateSampleData() {
        const data = [];
        const baseDate = new Date("2023-01-01");
        let lastClose = 100;

        for (let i = 0; i < 30; i++) {
            // Create some randomness for the prices
            const volatility = 2;
            const change = (Math.random() * 2 - 1) * volatility;
            const open = lastClose;
            const close = open + change;
            const high = Math.max(open, close) + Math.random() * volatility;
            const low = Math.min(open, close) - Math.random() * volatility;

            // Calculate the date for this candle
            const currentDate = new Date(baseDate);
            currentDate.setDate(baseDate.getDate() + i);

            // Format the date as YYYY-MM-DD (ISO string format that LightweightCharts accepts)
            const timeStr = currentDate.toISOString().split('T')[0];

            data.push({
                time: timeStr, // Use string timestamp format 'YYYY-MM-DD'
                open: parseFloat(open.toFixed(2)),
                high: parseFloat(high.toFixed(2)),
                low: parseFloat(low.toFixed(2)),
                close: parseFloat(close.toFixed(2)),
            });

            lastClose = close;
        }

        return data;
    }

    // Properly clean up the chart when component is destroyed
    beforeUnmount() {
        if (this.chart) {
            this.chart.remove();
            this.chart = null;
        }
    }
}
</script>

<style scoped lang="scss">
.market-simulator {
    width: 100%;
    height: 100vh;
    display: flex;
    justify-content: center;
    align-items: center;
    padding: 0;
    margin: 0;
}

.chart-container {
    width: 800px;
    height: 400px;
    border: 1px solid #ddd;
    border-radius: 4px;
}
</style>