<template>
    <div class="portfolio-summary">
        <div class="header-row">
            <h2>Portfolio Overview</h2>
            <div v-if="wsConnected" class="ws-indicator">
                <span class="dot connected"></span>
                <span>Live</span>
                <span v-if="lastUpdate" class="last-update">{{ lastUpdate }}</span>
            </div>
        </div>

        <div v-if="!hasValidPortfolioId" class="error">
            <p>No portfolio ID found. Please log in again.</p>
            <button @click="redirectToLogin" class="action-btn">Go to Login</button>
        </div>

        <div v-else-if="loading" class="loading">
            Loading portfolio data...
        </div>

        <div v-else-if="error" class="error">
            <p>{{ error }}</p>
            <button @click="retryLoad" class="action-btn">Retry</button>
        </div>

        <div v-else class="portfolio-content">
            <!-- Total Value -->
            <div class="summary-card">
                <h3>Total Value</h3>
                <div class="value">${{ formatNumber(totalValue) }}</div>
                <div class="change" :class="totalChangeClass">
                    {{ totalChange >= 0 ? '+' : '' }}{{ formatNumber(totalChange) }}
                    ({{ formatPercent(totalChangePercent) }}%)
                </div>
            </div>

            <!-- Cash Balances -->
            <div class="section">
                <h3>Cash Balances</h3>
                <div v-if="Object.keys(cashBalances).length === 0" class="no-data">
                    No cash balances
                </div>
                <div v-else class="cash-list">
                    <div v-for="(balance, currency) in cashBalances" :key="currency" class="cash-item">
                        <span class="currency">{{ currency }}</span>
                        <span class="amount">{{ formatNumber(getBalanceAmount(balance)) }}</span>
                        <span v-if="getReservedAmount(balance) > 0" class="reserved">
                            ({{ formatNumber(getReservedAmount(balance)) }} reserved)
                        </span>
                    </div>
                </div>
            </div>

            <!-- Positions -->
            <div class="section">
                <h3>Positions</h3>
                <div v-if="positions.length === 0" class="no-positions">
                    No open positions
                </div>
                <div v-else class="positions-list">
                    <div v-for="position in positions" :key="position.symbol" class="position-item">
                        <div class="position-header">
                            <span class="symbol">{{ position.symbol }}</span>
                            <span class="quantity">{{ formatNumber(position.quantity) }}</span>
                        </div>
                        <div class="position-details">
                            <span class="avg-price">Avg: ${{ formatNumber(position.averagePrice) }}</span>
                            <span class="current-price">Now: ${{ formatNumber(position.currentPrice) }}</span>
                        </div>
                        <div class="position-pnl" :class="position.pnl >= 0 ? 'profit' : 'loss'">
                            {{ position.pnl >= 0 ? '+' : '' }}${{ formatNumber(Math.abs(position.pnl)) }}
                            ({{ formatPercent(position.pnlPercent) }}%)
                        </div>
                    </div>
                </div>
            </div>

            <!-- Quick Actions -->
            <div class="section">
                <h3>Quick Actions</h3>
                <div class="quick-actions">
                    <button @click="depositFunds" class="action-btn deposit">
                        Deposit Funds
                    </button>
                    <button @click="withdrawFunds" class="action-btn withdraw">
                        Withdraw Funds
                    </button>
                </div>
            </div>
        </div>
    </div>
</template>

<script lang="ts">
import { Options, Vue } from "vue-class-component";
import { portfolioApiClient } from "@/modules/portfolio/api/PortfolioApiClient";
import { authService } from "@/modules/auth/api/AuthService";
import { portfolioWebSocketService, PortfolioUpdate } from "@/modules/portfolio/services/PortfolioWebSocketService";

@Options({})
export default class PortfolioSummary extends Vue {
    loading = true;
    error = "";
    portfolioId = "";
    hasValidPortfolioId = false;
    wsConnected = false;
    lastUpdate = "";

    totalValue = 0;
    totalChange = 0;
    totalChangePercent = 0;

    cashBalances: Record<string, any> = {};
    positions: any[] = [];

    private refreshInterval: number | null = null;

    async mounted() {
        // Get portfolio ID from auth service
        this.portfolioId = authService.getPortfolioId() || "";

        // Validate portfolio ID
        if (!this.portfolioId || this.portfolioId === 'undefined' || this.portfolioId === 'null') {
            console.error('Invalid portfolio ID:', this.portfolioId);
            this.hasValidPortfolioId = false;
            this.loading = false;
            return;
        }

        this.hasValidPortfolioId = true;
        await this.loadPortfolio();

        // Connect to WebSocket for real-time updates
        this.connectWebSocket();

        // Refresh every 30 seconds as backup
        this.refreshInterval = window.setInterval(() => {
            this.loadPortfolio();
        }, 30000);
    }

    beforeUnmount() {
        if (this.refreshInterval) {
            clearInterval(this.refreshInterval);
        }

        // Disconnect WebSocket
        if (this.portfolioId) {
            portfolioWebSocketService.unsubscribeFromPortfolio(this.portfolioId);
        }
    }

    connectWebSocket() {
        portfolioWebSocketService.connect(
            () => {
                this.wsConnected = true;
                console.log('Portfolio WebSocket connected');

                // Subscribe to portfolio updates
                portfolioWebSocketService.subscribeToPortfolio(
                    this.portfolioId,
                    this.handlePortfolioUpdate.bind(this),
                    this.handlePortfolioSnapshot.bind(this)
                );
            },
            (error) => {
                console.error('Portfolio WebSocket error:', error);
                this.wsConnected = false;
            }
        );
    }

    handlePortfolioUpdate(update: PortfolioUpdate) {
        console.log('Portfolio update received:', update);
        this.lastUpdate = new Date().toLocaleTimeString();

        switch (update.updateType) {
            case 'CASH_CHANGE':
                if (update.cashBalances) {
                    this.updateCashBalances(update.cashBalances);
                }
                break;

            case 'POSITION_CHANGE':
                if (update.assetPositions) {
                    this.updatePositions(update.assetPositions);
                }
                break;

            case 'FULL_UPDATE':
                if (update.cashBalances) {
                    this.updateCashBalances(update.cashBalances);
                }
                if (update.assetPositions) {
                    this.updatePositions(update.assetPositions);
                }
                break;
        }

        // Recalculate total value
        this.calculateTotalValue();
    }

    handlePortfolioSnapshot(snapshot: any) {
        console.log('Portfolio snapshot received:', snapshot);

        // Update all data from snapshot
        if (snapshot.cashBalances) {
            this.cashBalances = snapshot.cashBalances;
        }

        if (snapshot.positions) {
            this.positions = Array.isArray(snapshot.positions)
                ? snapshot.positions
                : this.convertPositionsToArray(snapshot.positions);
        }

        this.calculateTotalValue();
    }

    updateCashBalances(balances: Record<string, any>) {
        // Merge new balances with existing
        for (const [currency, balance] of Object.entries(balances)) {
            if (typeof balance === 'number') {
                // Simple number format
                this.cashBalances[currency] = {
                    available: balance,
                    reserved: 0,
                    total: balance
                };
            } else {
                // Object format
                this.cashBalances[currency] = balance;
            }
        }
    }

    updatePositions(positions: Record<string, number>) {
        // Update position quantities
        for (const [symbol, quantity] of Object.entries(positions)) {
            const existingPos = this.positions.find(p => p.symbol === symbol);
            if (existingPos) {
                existingPos.quantity = quantity;
            } else {
                // Add new position
                this.positions.push({
                    symbol,
                    quantity,
                    averagePrice: 0,
                    currentPrice: 0,
                    pnl: 0,
                    pnlPercent: 0
                });
            }
        }

        // Remove positions with 0 quantity
        this.positions = this.positions.filter(p => p.quantity > 0);
    }

    convertPositionsToArray(positions: Record<string, number>): any[] {
        return Object.entries(positions).map(([symbol, quantity]) => ({
            symbol,
            quantity,
            averagePrice: 0,
            currentPrice: 0,
            pnl: 0,
            pnlPercent: 0
        }));
    }

    async loadPortfolio() {
        if (!this.hasValidPortfolioId) {
            return;
        }

        try {
            this.loading = true;
            this.error = "";

            console.log('Loading portfolio with ID:', this.portfolioId);
            const snapshot = await portfolioApiClient.getPortfolioSnapshot(this.portfolioId);

            // Process cash balances
            this.cashBalances = snapshot.cashBalances || {};

            // Process positions
            this.positions = snapshot.positions || [];

            // Calculate total value
            this.calculateTotalValue();

            this.loading = false;
        } catch (err: any) {
            console.error("Portfolio load error:", err);

            if (err.message?.includes('401') || err.message?.includes('Authentication')) {
                this.error = "Authentication failed. Please login again.";
                setTimeout(() => this.redirectToLogin(), 2000);
            } else {
                this.error = err.message || "Failed to load portfolio data";
            }

            this.loading = false;
        }
    }

    calculateTotalValue() {
        let total = 0;

        // Add cash balances
        for (const balance of Object.values(this.cashBalances)) {
            if (balance && typeof balance === 'object') {
                // Use total if available, otherwise sum available and reserved
                const balanceTotal = balance.total ||
                    ((balance.available || 0) + (balance.reserved || 0));
                total += balanceTotal;
            } else if (typeof balance === 'number') {
                total += balance;
            }
        }

        // Add position values
        for (const position of this.positions) {
            if (position && position.quantity && position.currentPrice) {
                total += position.quantity * position.currentPrice;
            }
        }

        this.totalValue = total;

        // Calculate change (mock for now, should come from backend)
        this.totalChange = total * 0.02; // Mock 2% change
        this.totalChangePercent = 2;
    }

    getBalanceAmount(balance: any): number {
        if (typeof balance === 'number') {
            return balance;
        }
        return balance?.available || balance?.total || 0;
    }

    getReservedAmount(balance: any): number {
        if (typeof balance === 'object' && balance !== null) {
            return balance.reserved || 0;
        }
        return 0;
    }

    get totalChangeClass() {
        return this.totalChange >= 0 ? 'positive' : 'negative';
    }

    formatNumber(num: number): string {
        if (typeof num !== 'number' || isNaN(num)) {
            return '0.00';
        }
        return num.toLocaleString('en-US', {
            minimumFractionDigits: 2,
            maximumFractionDigits: 2
        });
    }

    formatPercent(num: number): string {
        if (typeof num !== 'number' || isNaN(num)) {
            return '0.00';
        }
        return num.toFixed(2);
    }

    retryLoad() {
        this.loadPortfolio();
    }

    redirectToLogin() {
        // Clear auth data
        authService.logout();
        // Redirect to login
        this.$router.push('/auth');
    }

    depositFunds() {
        // TODO: Open deposit modal
        console.log("Open deposit modal");
    }

    withdrawFunds() {
        // TODO: Open withdraw modal
        console.log("Open withdraw modal");
    }
}
</script>

<style scoped>
.portfolio-summary {
    background: #1a1d29;
    border-radius: 8px;
    padding: 20px;
    color: #d9d9d9;
}

.header-row {
    display: flex;
    justify-content: space-between;
    align-items: center;
    margin-bottom: 20px;
}

.ws-indicator {
    display: flex;
    align-items: center;
    gap: 8px;
    font-size: 12px;
    color: #888;
}

.ws-indicator .dot {
    width: 8px;
    height: 8px;
    border-radius: 50%;
}

.ws-indicator .dot.connected {
    background-color: #22c55e;
    animation: pulse 2s infinite;
}

.ws-indicator .last-update {
    margin-left: 8px;
    font-size: 11px;
    opacity: 0.7;
}

@keyframes pulse {
    0% {
        box-shadow: 0 0 0 0 rgba(34, 197, 94, 0.7);
    }
    70% {
        box-shadow: 0 0 0 10px rgba(34, 197, 94, 0);
    }
    100% {
        box-shadow: 0 0 0 0 rgba(34, 197, 94, 0);
    }
}

/* Rest of existing styles */
.loading, .error, .no-data, .no-positions {
    text-align: center;
    padding: 20px;
    color: #888;
}

.error {
    color: #ef4444;
}

.action-btn {
    background: #2563eb;
    color: white;
    border: none;
    padding: 10px 20px;
    border-radius: 4px;
    cursor: pointer;
}

.action-btn:hover {
    background: #1d4ed8;
}

.summary-card {
    background: #2a2e39;
    padding: 20px;
    border-radius: 8px;
    margin-bottom: 20px;
}

.summary-card h3 {
    margin: 0 0 10px 0;
    font-size: 14px;
    color: #999;
}

.value {
    font-size: 32px;
    font-weight: bold;
    margin-bottom: 8px;
}

.change {
    font-size: 16px;
}

.change.positive {
    color: #089981;
}

.change.negative {
    color: #f23645;
}

.section {
    margin-top: 20px;
}

.section h3 {
    margin: 0 0 12px 0;
    font-size: 16px;
    color: #d9d9d9;
}

.cash-list, .positions-list {
    display: flex;
    flex-direction: column;
    gap: 8px;
}

.cash-item, .position-item {
    background: #2a2e39;
    padding: 12px;
    border-radius: 6px;
}

.cash-item {
    display: flex;
    align-items: center;
    gap: 12px;
}

.currency {
    font-weight: 600;
    color: #0A9D58;
}

.amount {
    font-size: 18px;
}

.reserved {
    color: #999;
    font-size: 14px;
}

.position-header {
    display: flex;
    justify-content: space-between;
    margin-bottom: 8px;
}

.symbol {
    font-weight: 600;
    font-size: 16px;
}

.quantity {
    color: #999;
}

.position-details {
    display: flex;
    gap: 16px;
    margin-bottom: 8px;
    font-size: 14px;
    color: #999;
}

.position-pnl {
    font-size: 14px;
    font-weight: 600;
}

.position-pnl.profit {
    color: #089981;
}

.position-pnl.loss {
    color: #f23645;
}

.no-positions, .no-data {
    padding: 20px;
    text-align: center;
    color: #666;
    background: #2a2e39;
    border-radius: 6px;
}

.quick-actions {
    display: flex;
    gap: 12px;
}

.quick-actions .action-btn {
    flex: 1;
    padding: 12px;
}

.action-btn.withdraw {
    background: #666;
}

.action-btn.withdraw:hover {
    background: #555;
}
</style>