<template>
    <div class="order-book">
        <div class="order-book-header">
            <h3>Order Book - {{ symbol }}</h3>
            <div class="header-row">
                <span>Price</span>
                <span>Amount</span>
                <span>Total</span>
            </div>
        </div>

        <div v-if="loading" class="loading">
            Loading order book...
        </div>

        <div v-else-if="error" class="error">
            {{ error }}
        </div>

        <div v-else class="order-book-content">
            <!-- Sell Orders (Asks) -->
            <div class="sell-orders">
                <div v-if="sellOrders.length === 0" class="no-orders">
                    No sell orders
                </div>
                <div v-for="(order, index) in sellOrders" :key="'sell-' + index" class="order-row sell">
                    <span class="price">{{ formatPrice(order.price) }}</span>
                    <span class="amount">{{ formatAmount(order.amount) }}</span>
                    <span class="total">{{ formatPrice(order.price * order.amount) }}</span>
                    <div class="depth-bar sell-bar" :style="{ width: getDepthWidth(order.amount, maxSellAmount) + '%' }"></div>
                </div>
            </div>

            <!-- Current Price / Spread Divider -->
            <div class="current-price">
                <div class="spread-info">
                    <span class="label">Spread</span>
                    <span class="value">{{ formatPrice(spread) }}</span>
                </div>
                <div class="price-info">
                    <span class="label">Mid Price</span>
                    <span class="value" :class="priceDirection">{{ formatPrice(currentPrice) }}</span>
                </div>
            </div>

            <!-- Buy Orders (Bids) -->
            <div class="buy-orders">
                <div v-if="buyOrders.length === 0" class="no-orders">
                    No buy orders
                </div>
                <div v-for="(order, index) in buyOrders" :key="'buy-' + index" class="order-row buy">
                    <span class="price">{{ formatPrice(order.price) }}</span>
                    <span class="amount">{{ formatAmount(order.amount) }}</span>
                    <span class="total">{{ formatPrice(order.price * order.amount) }}</span>
                    <div class="depth-bar buy-bar" :style="{ width: getDepthWidth(order.amount, maxBuyAmount) + '%' }"></div>
                </div>
            </div>
        </div>

        <!-- Market Info Footer -->
        <div class="market-info">
            <div class="info-item">
                <span class="label">Bid Vol:</span>
                <span class="value">{{ formatAmount(totalBidVolume) }}</span>
            </div>
            <div class="info-item">
                <span class="label">Ask Vol:</span>
                <span class="value">{{ formatAmount(totalAskVolume) }}</span>
            </div>
        </div>
    </div>
</template>

<script lang="ts">
import { Options, Vue } from "vue-class-component";
import { orderBookApiClient } from "@/modules/market/api/OrderBookApiClient";

interface OrderBookEntry {
    price: number;
    amount: number;
}

@Options({
    props: {
        symbol: {
            type: String,
            required: true
        },
        levels: {
            type: Number,
            default: 10
        }
    }
})
export default class OrderBook extends Vue {
    symbol!: string;
    levels!: number;

    buyOrders: OrderBookEntry[] = [];
    sellOrders: OrderBookEntry[] = [];
    currentPrice = 0;
    lastPrice = 0;
    spread = 0;
    totalBidVolume = 0;
    totalAskVolume = 0;
    loading = true;
    error = "";

    private refreshInterval: number | null = null;

    get maxBuyAmount(): number {
        if (this.buyOrders.length === 0) return 1;
        return Math.max(...this.buyOrders.map(o => o.amount));
    }

    get maxSellAmount(): number {
        if (this.sellOrders.length === 0) return 1;
        return Math.max(...this.sellOrders.map(o => o.amount));
    }

    get priceDirection(): string {
        if (this.currentPrice > this.lastPrice) return 'up';
        if (this.currentPrice < this.lastPrice) return 'down';
        return '';
    }

    async mounted() {
        await this.loadOrderBook();
        // Refresh every 5 seconds
        this.refreshInterval = window.setInterval(() => {
            this.loadOrderBook();
        }, 5000);
    }

    beforeUnmount() {
        if (this.refreshInterval) {
            clearInterval(this.refreshInterval);
        }
    }

    async loadOrderBook() {
        try {
            this.error = "";

            // Get order book data from the CORRECT endpoint
            const orderBookData = await orderBookApiClient.getOrderBook(this.symbol, this.levels);

            // Process buy orders (bids) - already sorted by API client
            this.buyOrders = orderBookData.bids.slice(0, this.levels);

            // Process sell orders (asks) - reverse to show lowest at bottom
            this.sellOrders = orderBookData.asks.slice(0, this.levels).reverse();

            // Update spread and volumes
            this.spread = orderBookData.spread || 0;
            this.totalBidVolume = orderBookData.totalBidVolume || 0;
            this.totalAskVolume = orderBookData.totalAskVolume || 0;

            // Calculate current price (midpoint)
            if (this.buyOrders.length > 0 && this.sellOrders.length > 0) {
                const bestBid = this.buyOrders[0].price;
                const bestAsk = this.sellOrders[this.sellOrders.length - 1].price; // Last one is lowest
                this.lastPrice = this.currentPrice;
                this.currentPrice = (bestBid + bestAsk) / 2;
            }

            this.loading = false;
        } catch (error: any) {
            console.error('Failed to load order book:', error);
            this.error = error.message || 'Failed to load order book';
            this.loading = false;
        }
    }

    formatPrice(price: number): string {
        if (price === 0) return '0.00';
        return price.toFixed(2);
    }

    formatAmount(amount: number): string {
        if (amount === 0) return '0.0000';
        return amount.toFixed(4);
    }

    getDepthWidth(amount: number, maxAmount: number): number {
        if (maxAmount === 0) return 0;
        return Math.min((amount / maxAmount) * 100, 100);
    }
}
</script>

<style scoped>
.order-book {
    background: #1a1a1a;
    border-radius: 8px;
    padding: 16px;
    color: #fff;
}

.order-book-header {
    margin-bottom: 16px;
}

.order-book-header h3 {
    margin: 0 0 8px 0;
    font-size: 18px;
    color: #d9d9d9;
}

.header-row {
    display: grid;
    grid-template-columns: 1fr 1fr 1fr;
    font-size: 12px;
    color: #999;
    padding: 4px 0;
    border-bottom: 1px solid #333;
}

.loading, .error {
    padding: 20px;
    text-align: center;
    color: #999;
}

.error {
    color: #f23645;
}

.order-row {
    display: grid;
    grid-template-columns: 1fr 1fr 1fr;
    padding: 4px 0;
    position: relative;
    font-size: 14px;
}

.order-row.sell {
    color: #f23645;
}

.order-row.buy {
    color: #089981;
}

.depth-bar {
    position: absolute;
    right: 0;
    top: 0;
    height: 100%;
    opacity: 0.15;
    z-index: 0;
}

.sell-bar {
    background: #f23645;
}

.buy-bar {
    background: #089981;
}

.order-row span {
    position: relative;
    z-index: 1;
}

.current-price {
    margin: 16px 0;
    padding: 12px 0;
    border-top: 1px solid #333;
    border-bottom: 1px solid #333;
    display: flex;
    justify-content: space-between;
}

.spread-info, .price-info {
    display: flex;
    align-items: center;
    gap: 8px;
}

.current-price .label {
    color: #999;
    font-size: 12px;
}

.current-price .value {
    font-size: 16px;
    font-weight: bold;
}

.current-price .value.up {
    color: #089981;
}

.current-price .value.down {
    color: #f23645;
}

.no-orders {
    padding: 8px;
    text-align: center;
    color: #666;
    font-size: 12px;
}

.market-info {
    margin-top: 16px;
    padding-top: 12px;
    border-top: 1px solid #333;
    display: flex;
    justify-content: space-between;
}

.info-item {
    display: flex;
    gap: 8px;
    font-size: 12px;
}

.info-item .label {
    color: #999;
}

.info-item .value {
    color: #d9d9d9;
    font-weight: 500;
}
</style>