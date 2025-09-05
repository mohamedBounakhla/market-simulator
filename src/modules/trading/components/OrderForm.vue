<template>
    <div class="order-panel">
        <div class="order-form">
            <h3>Create Order</h3>

            <!-- Error Message Display -->
            <div v-if="errorMessage" class="error-alert">
                <span class="error-icon">⚠️</span>
                <span class="error-text">{{ errorMessage }}</span>
                <button class="close-btn" @click="clearError">×</button>
            </div>

            <!-- Success Message Display -->
            <div v-if="successMessage" class="success-alert">
                <span class="success-icon">✓</span>
                <span class="success-text">{{ successMessage }}</span>
                <button class="close-btn" @click="clearSuccess">×</button>
            </div>

            <div class="form-row">
                <label>Type</label>
                <div class="button-group">
                    <button
                        :class="['type-btn', 'buy', { active: orderType === 'BUY' }]"
                        @click="setOrderType('BUY')"
                    >
                        BUY
                    </button>
                    <button
                        :class="['type-btn', 'sell', { active: orderType === 'SELL' }]"
                        @click="setOrderType('SELL')"
                    >
                        SELL
                    </button>
                </div>
            </div>

            <div class="form-row">
                <label>Price</label>
                <input
                    type="number"
                    step="0.01"
                    v-model="price"
                    placeholder="Enter price"
                    class="price-input"
                    :disabled="isSubmitting"
                />
            </div>

            <div class="form-row">
                <label>Amount</label>
                <input
                    type="number"
                    step="0.01"
                    v-model="amount"
                    placeholder="Enter amount"
                    class="amount-input"
                    :disabled="isSubmitting"
                />
            </div>

            <div class="form-row">
                <button class="create-btn" @click="createOrder" :disabled="!isValid || isSubmitting">
                    {{ isSubmitting ? 'Processing...' : `Create ${orderType} Order` }}
                </button>
            </div>
        </div>

        <div class="order-list">
            <h3>Current Orders</h3>

            <div class="order-filters">
                <button
                    :class="['filter-btn', { active: orderFilter === 'ALL' }]"
                    @click="setFilter('ALL')"
                >
                    All
                </button>
                <button
                    :class="['filter-btn', { active: orderFilter === 'BUY' }]"
                    @click="setFilter('BUY')"
                >
                    Buy
                </button>
                <button
                    :class="['filter-btn', { active: orderFilter === 'SELL' }]"
                    @click="setFilter('SELL')"
                >
                    Sell
                </button>
            </div>

            <div class="orders-container">
                <div v-if="filteredOrders.length === 0" class="no-orders">
                    No orders to display
                </div>
                <div
                    v-for="order in filteredOrders"
                    :key="order.id"
                    :class="['order-item', order.type.toLowerCase()]"
                >
                    <div class="order-details">
                        <div class="order-type">{{ order.type }}</div>
                        <div class="order-price">{{ formatPrice(order.price) }}</div>
                        <div class="order-amount">{{ order.amount.toFixed(4) }}</div>
                    </div>
                    <div class="order-actions">
                        <button v-if="order.status === 'OPEN'" class="cancel-btn" @click="cancelOrder(order.id)">
                            Cancel
                        </button>
                        <span v-else class="order-status">{{ order.status }}</span>
                    </div>
                </div>
            </div>
        </div>
    </div>
</template>

<script lang="ts">
import { Options, Vue } from "vue-class-component";
import { orderService } from "@/modules/trading/services/OrderService";
import { Order, OrderType, OrderStatus } from "@/modules/trading/models/Order";

@Options({
    props: {
        symbol: String,
        currentPrice: Number
    },
    emits: ['orderCreated', 'orderCancelled']
})
export default class OrderPanel extends Vue {
    symbol!: string;
    currentPrice!: number;

    // Form state - use string to match template
    orderType: any = 'BUY';
    price = 0;
    amount = 0;

    // UI state
    orderFilter = 'ALL';
    isSubmitting = false;
    errorMessage = '';
    successMessage = '';

    created() {
        // Pre-fill with current price if available
        if (this.currentPrice) {
            this.price = this.currentPrice;
        }
    }

    get isValid(): boolean {
        return this.price > 0 && this.amount > 0;
    }

    get filteredOrders(): Order[] {
        const orders = orderService.getOrders();

        if (this.orderFilter === 'ALL') {
            return orders;
        }

        return orders.filter(order => order.type === this.orderFilter);
    }

    setOrderType(type: string): void {
        this.orderType = type;
        this.clearMessages();
    }

    setFilter(filter: string): void {
        this.orderFilter = filter;
    }

    async createOrder(): Promise<void> {
        if (!this.isValid || this.isSubmitting) return;

        this.isSubmitting = true;
        this.clearMessages();

        try {
            const order = await orderService.createOrder(
                this.orderType as OrderType,  // Cast string to enum
                this.price,
                this.amount,
                this.symbol || 'BTC'
            );

            // Reset form
            this.price = this.currentPrice || 0;
            this.amount = 0;
            this.successMessage = `${this.orderType} order created successfully!`;

            // Clear success message after 5 seconds
            setTimeout(() => {
                this.successMessage = '';
            }, 5000);

            // Emit event
            this.$emit('orderCreated', order);

        } catch (error: any) {
            console.error('Order creation failed:', error);

            // Display user-friendly error message
            if (error.message) {
                this.errorMessage = error.message;
            } else {
                this.errorMessage = `Failed to create ${this.orderType} order. Please try again.`;
            }

            // Auto-clear error after 10 seconds
            setTimeout(() => {
                this.errorMessage = '';
            }, 10000);
        } finally {
            this.isSubmitting = false;
        }
    }

    async cancelOrder(orderId: string): Promise<void> {
        try {
            const cancelledOrder = await orderService.cancelOrder(orderId);
            if (cancelledOrder) {
                this.$emit('orderCancelled', cancelledOrder);
            }
        } catch (error: any) {
            console.error('Failed to cancel order:', error);
            this.errorMessage = error.message || 'Failed to cancel order';
            setTimeout(() => {
                this.errorMessage = '';
            }, 5000);
        }
    }

    formatPrice(price: number): string {
        return `$${price.toFixed(2)}`;
    }

    clearError(): void {
        this.errorMessage = '';
    }

    clearSuccess(): void {
        this.successMessage = '';
    }

    clearMessages(): void {
        this.errorMessage = '';
        this.successMessage = '';
    }
}
</script>

<style scoped lang="scss">
/* Error and success alerts */
.error-alert, .success-alert {
    display: flex;
    align-items: center;
    padding: 10px;
    border-radius: 4px;
    margin-bottom: 15px;
    font-size: 13px;
    animation: slideIn 0.3s ease-out;
}

.error-alert {
    background-color: rgba(242, 54, 69, 0.1);
    border: 1px solid rgba(242, 54, 69, 0.3);
    color: #f23645;
}

.success-alert {
    background-color: rgba(8, 153, 129, 0.1);
    border: 1px solid rgba(8, 153, 129, 0.3);
    color: #089981;
}

.error-icon, .success-icon {
    margin-right: 8px;
    font-size: 16px;
}

.error-text, .success-text {
    flex: 1;
}

.close-btn {
    background: none;
    border: none;
    font-size: 18px;
    cursor: pointer;
    padding: 0;
    margin-left: 8px;
    opacity: 0.7;
    transition: opacity 0.2s;
    color: inherit;
}

.close-btn:hover {
    opacity: 1;
}

@keyframes slideIn {
    from {
        opacity: 0;
        transform: translateY(-10px);
    }
    to {
        opacity: 1;
        transform: translateY(0);
    }
}

/* Keep all your existing styles below */
.order-panel {
    display: flex;
    width: 100%;
    background-color: #151924;
    border: 1px solid #2a2e39;
    border-radius: 4px;
    overflow: hidden;
    margin-top: 20px;

    @media (max-width: 768px) {
        flex-direction: column;
    }
}

.order-form, .order-list {
    flex: 1;
    padding: 15px;

    h3 {
        color: #d9d9d9;
        font-size: 16px;
        margin-top: 0;
        margin-bottom: 15px;
        padding-bottom: 10px;
        border-bottom: 1px solid #2a2e39;
    }
}

.order-form {
    border-right: 1px solid #2a2e39;

    @media (max-width: 768px) {
        border-right: none;
        border-bottom: 1px solid #2a2e39;
    }
}

.form-row {
    margin-bottom: 15px;

    label {
        display: block;
        color: #758696;
        font-size: 14px;
        margin-bottom: 5px;
    }

    input {
        width: 100%;
        padding: 8px 10px;
        border: 1px solid #2a2e39;
        border-radius: 4px;
        background-color: #1e222d;
        color: #d9d9d9;
        font-size: 14px;

        &:focus {
            outline: none;
            border-color: #2962ff;
        }

        &:disabled {
            opacity: 0.5;
            cursor: not-allowed;
        }
    }
}

.button-group {
    display: flex;
    width: 100%;

    .type-btn {
        flex: 1;
        padding: 8px 0;
        font-size: 14px;
        border: 1px solid #2a2e39;
        background-color: #1e222d;
        color: #d9d9d9;
        cursor: pointer;

        &:first-child {
            border-radius: 4px 0 0 4px;
        }

        &:last-child {
            border-radius: 0 4px 4px 0;
        }

        &.buy.active {
            background-color: #089981;
            border-color: #089981;
            color: white;
        }

        &.sell.active {
            background-color: #f23645;
            border-color: #f23645;
            color: white;
        }
    }
}

.create-btn {
    width: 100%;
    padding: 10px;
    border-radius: 4px;
    border: none;
    font-size: 14px;
    font-weight: 600;
    cursor: pointer;
    background-color: #2962ff;
    color: white;

    &:hover {
        background-color: #1c54e9;
    }

    &:disabled {
        background-color: #1e222d;
        color: #758696;
        cursor: not-allowed;
    }
}

.order-filters {
    display: flex;
    margin-bottom: 15px;

    .filter-btn {
        flex: 1;
        padding: 6px 0;
        font-size: 12px;
        border: 1px solid #2a2e39;
        background-color: #1e222d;
        color: #d9d9d9;
        cursor: pointer;

        &:first-child {
            border-radius: 4px 0 0 4px;
        }

        &:last-child {
            border-radius: 0 4px 4px 0;
        }

        &.active {
            background-color: #2a2e39;
            font-weight: 600;
        }
    }
}

.orders-container {
    max-height: 200px;
    overflow-y: auto;
}

.no-orders {
    color: #758696;
    text-align: center;
    padding: 20px 0;
    font-size: 14px;
}

.order-item {
    display: flex;
    justify-content: space-between;
    align-items: center;
    padding: 10px;
    margin-bottom: 8px;
    border-radius: 4px;
    background-color: #1e222d;

    &.buy {
        border-left: 3px solid #089981;
    }

    &.sell {
        border-left: 3px solid #f23645;
    }
}

.order-details {
    display: flex;
    gap: 10px;
}

.order-type {
    font-weight: 600;

    .buy & {
        color: #089981;
    }

    .sell & {
        color: #f23645;
    }
}

.order-price {
    color: #d9d9d9;
}

.order-amount {
    color: #758696;
}

.order-actions {
    .cancel-btn {
        padding: 4px 8px;
        border: none;
        border-radius: 4px;
        background-color: #f23645;
        color: white;
        font-size: 12px;
        cursor: pointer;

        &:hover {
            background-color: #d32f2f;
        }
    }

    .order-status {
        font-size: 12px;
        font-weight: 600;
        padding: 4px 8px;
        border-radius: 4px;

        .order-item.buy & {
            color: #089981;
        }

        .order-item.sell & {
            color: #f23645;
        }
    }
}

::-webkit-scrollbar {
    width: 6px;
}

::-webkit-scrollbar-track {
    background: #1e222d;
}

::-webkit-scrollbar-thumb {
    background: #2a2e39;
    border-radius: 3px;
}

::-webkit-scrollbar-thumb:hover {
    background: #3a3e49;
}
</style>