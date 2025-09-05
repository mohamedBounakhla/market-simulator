<template>
    <div class="order-list">
        <div class="order-filters">
            <button
                v-for="filter in filters"
                :key="filter"
                :class="['filter-btn', { active: activeFilter === filter }]"
                @click="activeFilter = filter"
            >
                {{ filter }}
            </button>
        </div>

        <div v-if="loading" class="loading">
            Loading orders...
        </div>

        <div v-else-if="filteredOrders.length === 0" class="no-orders">
            No {{ activeFilter.toLowerCase() }} orders
        </div>

        <div v-else class="orders-container">
            <div
                v-for="order in filteredOrders"
                :key="order.id"
                class="order-item"
            >
                <div class="order-header">
          <span :class="['order-type', order.type.toLowerCase()]">
            {{ order.type }}
          </span>
                    <span class="order-status">{{ order.status }}</span>
                </div>

                <div class="order-details">
                    <div class="detail-row">
                        <span class="label">Price:</span>
                        <span class="value">${{ formatPrice(order.price) }}</span>
                    </div>
                    <div class="detail-row">
                        <span class="label">Amount:</span>
                        <span class="value">{{ formatAmount(order.amount) }}</span>
                    </div>
                    <div class="detail-row">
                        <span class="label">Filled:</span>
                        <span class="value">{{ formatAmount(order.completedAmount) }}</span>
                    </div>
                </div>

                <div v-if="order.status === 'OPEN'" class="order-actions">
                    <button @click="cancelOrder(order.id)" class="cancel-btn">
                        Cancel
                    </button>
                </div>
            </div>
        </div>
    </div>
</template>

<script lang="ts">
import { Options, Vue } from "vue-class-component";
import { orderService } from "@/modules/trading/services/OrderService";
import { Order, OrderStatus } from "@/modules/trading/models/Order";

@Options({
    props: {
        portfolioId: {
            type: String,
            required: true
        }
    },
    emits: ['orderCancelled']
})
export default class OrderList extends Vue {
    portfolioId!: string;

    orders: Order[] = [];
    loading = true;
    activeFilter = 'ALL';
    filters = ['ALL', 'OPEN', 'FILLED', 'CANCELED'];

    private refreshInterval: number | null = null;

    get filteredOrders(): Order[] {
        if (this.activeFilter === 'ALL') {
            return this.orders;
        }
        return this.orders.filter(order => order.status === this.activeFilter);
    }

    async mounted() {
        await this.loadOrders();
        // Refresh every 10 seconds
        this.refreshInterval = window.setInterval(() => {
            this.loadOrders();
        }, 10000);
    }

    beforeUnmount() {
        if (this.refreshInterval) {
            clearInterval(this.refreshInterval);
        }
    }

    async loadOrders() {
        try {
            this.loading = true;
            await orderService.fetchOrders();
            this.orders = orderService.getOrders();
        } catch (error) {
            console.error('Failed to load orders:', error);
        } finally {
            this.loading = false;
        }
    }

    async cancelOrder(orderId: string) {
        try {
            await orderService.cancelOrder(orderId);
            await this.loadOrders();
            this.$emit('orderCancelled');
        } catch (error) {
            console.error('Failed to cancel order:', error);
            // You could show an error toast here
        }
    }

    formatPrice(price: number): string {
        return price.toFixed(2);
    }

    formatAmount(amount: number): string {
        return amount.toFixed(4);
    }
}
</script>

<style scoped>
.order-list {
    height: 100%;
    display: flex;
    flex-direction: column;
}

.order-filters {
    display: flex;
    gap: 0.5rem;
    margin-bottom: 1rem;
}

.filter-btn {
    padding: 0.25rem 0.75rem;
    background: #2a2e39;
    color: #b0b0b0;
    border: none;
    border-radius: 4px;
    font-size: 0.75rem;
    cursor: pointer;
    transition: all 0.3s;
}

.filter-btn.active {
    background: #089981;
    color: white;
}

.loading,
.no-orders {
    padding: 2rem;
    text-align: center;
    color: #b0b0b0;
}

.orders-container {
    flex: 1;
    overflow-y: auto;
    display: flex;
    flex-direction: column;
    gap: 0.75rem;
}

.order-item {
    background: #151924;
    border: 1px solid #2a2e39;
    border-radius: 4px;
    padding: 0.75rem;
}

.order-header {
    display: flex;
    justify-content: space-between;
    align-items: center;
    margin-bottom: 0.5rem;
}

.order-type {
    font-weight: bold;
    text-transform: uppercase;
    font-size: 0.75rem;
}

.order-type.buy {
    color: #089981;
}

.order-type.sell {
    color: #f23645;
}

.order-status {
    font-size: 0.75rem;
    color: #b0b0b0;
    text-transform: uppercase;
}

.order-details {
    display: flex;
    flex-direction: column;
    gap: 0.25rem;
    margin-bottom: 0.5rem;
}

.detail-row {
    display: flex;
    justify-content: space-between;
    font-size: 0.875rem;
}

.detail-row .label {
    color: #b0b0b0;
}

.detail-row .value {
    color: #d9d9d9;
    font-weight: 500;
}

.order-actions {
    display: flex;
    justify-content: flex-end;
}

.cancel-btn {
    padding: 0.25rem 0.75rem;
    background: #f23645;
    color: white;
    border: none;
    border-radius: 4px;
    font-size: 0.75rem;
    cursor: pointer;
    transition: background 0.3s;
}

.cancel-btn:hover {
    background: #d62633;
}
</style>