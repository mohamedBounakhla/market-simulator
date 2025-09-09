<template>
    <div class="bot-dashboard">
        <!-- Header -->
        <div class="dashboard-header">
            <div class="header-left">
                <h1>Trading Bot Dashboard</h1>
                <div class="connection-status">
                    <span :class="['status-dot', connected ? 'connected' : 'disconnected']"></span>
                    <span>{{ connected ? 'Connected' : 'Disconnected' }}</span>
                </div>
            </div>
            <div class="header-right">
                <button
                    @click="createBot"
                    :disabled="loading"
                    class="btn btn-primary"
                >
                    {{ loading ? 'Creating...' : 'Add Bot' }}
                </button>
            </div>
        </div>

        <!-- Error Message -->
        <div v-if="error" class="error-message">
            <i class="icon-alert"></i>
            {{ error }}
            <button @click="error = null" class="close-btn">×</button>
        </div>

        <!-- Bot Grid -->
        <div class="bot-grid">
            <div v-for="bot in bots" :key="bot.botId" class="bot-card">
                <!-- Bot Header -->
                <div class="bot-header">
                    <div class="bot-info">
                        <h3>{{ bot.botName }}</h3>
                        <div class="bot-meta">
              <span :class="['status-badge', getStatusClass(bot.status)]">
                {{ bot.status }}
              </span>
                            <span class="strategy-badge">{{ bot.strategy }}</span>
                        </div>
                    </div>
                    <div :class="['activity-indicator', { active: bot.status === 'RUNNING' }]">
                        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor">
                            <polyline points="22 12 18 12 15 21 9 3 6 12 2 12"></polyline>
                        </svg>
                    </div>
                </div>

                <!-- Bot Stats -->
                <div class="bot-stats">
                    <div class="stat-row">
                        <span class="stat-label">Total Value</span>
                        <span class="stat-value">${{ formatNumber(bot.totalValue || 0) }}</span>
                    </div>

                    <div class="stat-row">
                        <span class="stat-label">P&L</span>
                        <span :class="['stat-value', 'pnl', bot.pnl >= 0 ? 'positive' : 'negative']">
              <span class="pnl-icon">{{ bot.pnl >= 0 ? '↑' : '↓' }}</span>
              ${{ formatNumber(Math.abs(bot.pnl || 0)) }}
              <span class="pnl-percent">({{ (bot.pnlPercent || 0).toFixed(2) }}%)</span>
            </span>
                    </div>

                    <div class="stat-row">
                        <span class="stat-label">Cash</span>
                        <span class="stat-value">${{ formatNumber(bot.cashBalance || 0) }}</span>
                    </div>

                    <div class="stat-row">
                        <span class="stat-label">BTC</span>
                        <span class="stat-value">{{ formatCrypto(bot.positionSize || 0) }}</span>
                    </div>

                    <div class="stat-row">
                        <span class="stat-label">Trades</span>
                        <span class="stat-value">{{ bot.tradesExecuted || 0 }}</span>
                    </div>

                    <div v-if="bot.lastKnownPrice" class="stat-row">
                        <span class="stat-label">Last Price</span>
                        <span class="stat-value">${{ formatNumber(bot.lastKnownPrice) }}</span>
                    </div>
                </div>

                <!-- Bot Actions -->
                <div class="bot-actions">
                    <button
                        v-if="bot.status === 'RUNNING'"
                        @click="stopBot(bot.botId)"
                        class="btn btn-warning"
                    >
                        <span class="btn-icon">⏸</span> Stop
                    </button>
                    <button
                        v-else
                        @click="startBot(bot.botId)"
                        class="btn btn-success"
                    >
                        <span class="btn-icon">▶</span> Start
                    </button>
                    <button
                        @click="removeBot(bot.botId)"
                        class="btn btn-danger"
                    >
                        <span class="btn-icon">🗑</span>
                    </button>
                </div>
            </div>
        </div>

        <!-- Empty State -->
        <div v-if="bots.length === 0 && !loading" class="empty-state">
            <p>No bots created yet</p>
            <button @click="createBot" class="btn btn-primary">
                Create Your First Bot
            </button>
        </div>
    </div>
</template>

<script>
import { ref, onMounted, onUnmounted } from 'vue';
import { botWebSocketService } from '@/modules/bot/services/BotWebSocketService';
import { botService } from '@/modules/bot/services/BotService';

export default {
    name: 'BotDashboard',
    setup() {
        // State
        const bots = ref([]);
        const connected = ref(false);
        const error = ref(null);
        const loading = ref(false);

        let reconnectTimeout = null;

        // Connect to WebSocket
        const connectWebSocket = () => {
            botWebSocketService.connect(
                // onConnect
                () => {
                    console.log('Connected to WebSocket');
                    connected.value = true;
                    error.value = null;

                    // Subscribe to bot updates
                    botWebSocketService.subscribe('/topic/bots/updates', (message) => {
                        const data = JSON.parse(message.body);
                        console.log('WS bot update:', data);
                        handleBotUpdate(data);
                    });

                    // Subscribe to bulk updates
                    botWebSocketService.subscribe('/topic/bots/bulk-updates', (message) => {
                        const data = JSON.parse(message.body);
                        console.log('WS bulk update:', data);
                        handleBulkUpdate(data);
                    });

                    // Subscribe to bot list changes
                    botWebSocketService.subscribe('/topic/bots/list', (message) => {
                        const data = JSON.parse(message.body);
                        console.log('WS list update:', data);
                        handleListUpdate(data);
                    });

                    // Subscribe to trade events
                    botWebSocketService.subscribe('/topic/bots/trades', (message) => {
                        const data = JSON.parse(message.body);
                        console.log('Trade event:', data);
                    });

                    // Request initial status
                    botWebSocketService.send('/app/bots/status');
                },
                // onError
                (error) => {
                    console.error('WebSocket connection error:', error);
                    connected.value = false;
                    error.value = 'Connection lost. Reconnecting...';

                    // Reconnect after 3 seconds
                    reconnectTimeout = setTimeout(() => {
                        connectWebSocket();
                    }, 3000);
                }
            );
        };

        // Handle single bot update
        const handleBotUpdate = (data) => {
            console.log('Handling bot update for:', data.botId, 'with data:', data);
            const index = bots.value.findIndex(b => b.botId === data.botId);
            if (index >= 0) {
                bots.value[index] = { ...bots.value[index], ...data };
                console.log('Bot after update:', bots.value[index]);
            }
        };

        // Handle bulk updates
        const handleBulkUpdate = (data) => {
            console.log('Handling bulk update:', data);
            if (Array.isArray(data)) {
                data.forEach(update => {
                    handleBotUpdate(update);
                });
            }
        };

        // Handle list updates (bot added/removed)
        const handleListUpdate = (data) => {
            console.log('Handling list update:', data);
            if (data.action === 'CREATED') {
                // Add new bot if not exists
                const exists = bots.value.find(b => b.botId === data.botId);
                if (!exists && data.botStatus) {
                    console.log('Adding new bot to list:', data.botStatus);
                    bots.value.push(data.botStatus);
                }
            } else if (data.action === 'REMOVED') {
                // Remove bot from list
                bots.value = bots.value.filter(b => b.botId !== data.botId);
            }
        };

        // Load bots from API
        const loadBots = async () => {
            try {
                console.log('Loading bots from API...');
                const result = await botService.getAllBots();
                console.log('API response:', result);

                if (result.success && result.data) {
                    bots.value = result.data;
                    console.log('Bots loaded into state:', bots.value);
                    console.log('First bot details:', bots.value[0]);
                }
            } catch (err) {
                console.error('Failed to load bots:', err);
                error.value = 'Failed to load bots';
            }
        };

        // Create a new bot
        const createBot = async () => {
            loading.value = true;
            error.value = null;

            const strategies = [
                "random",
                "momentum",
                "spread",
                "marketmaker",
                "aggressive",
                "competitive"
            ];
            const getRandomStrategy = () => strategies[Math.floor(Math.random() * strategies.length)];
            let strategy = getRandomStrategy();
            console.log(strategy)
            const botType = Math.random();
            let initialCash = 10000;
            let initialAssets = 0;

            if (botType < 0.33) {
                // Cash only (buyer)
                initialCash = 5000 + Math.random() * 15000;
                initialAssets = 0;
            } else if (botType < 0.66) {
                // Assets only (seller)
                initialCash = 1000;
                initialAssets = 0.1 + Math.random() * 0.9;
            } else {
                // Both (balanced)
                initialCash = 5000 + Math.random() * 5000;
                initialAssets = 0.1 + Math.random() * 0.4;
            }

            const config = {
                botName: `${'Bot'.charAt(0).toUpperCase() + 'Bot'.slice(1)}-Bot-${Date.now().toString().slice(-4)}`,
                initialCash: Math.round(initialCash),
                initialAssets: 10,
                strategy: strategy,
                symbolCode: 'BTC',
                maxOrderSize: 0.5,
                minOrderSize: 0.01,
                tickIntervalSeconds: 5,
                riskTolerance: 0.3 + Math.random() * 0.5,
                autoStart: true
            };

            console.log('Creating bot with config:', config);

            try {
                const result = await botService.createBot(config);
                console.log('Bot creation result:', result);

                if (!result.success) {
                    error.value = result.message || 'Failed to create bot';
                } else {
                    // Reload bots after creation
                    await loadBots();
                }
            } catch (err) {
                console.error('Failed to create bot:', err);
                error.value = 'Failed to create bot';
            } finally {
                loading.value = false;
            }
        };

        // Start a bot
        const startBot = async (botId) => {
            try {
                const result = await botService.startBot(botId);
                if (!result.success) {
                    error.value = result.message || 'Failed to start bot';
                }
            } catch (err) {
                console.error('Failed to start bot:', err);
                error.value = 'Failed to start bot';
            }
        };

        // Stop a bot
        const stopBot = async (botId) => {
            try {
                const result = await botService.stopBot(botId);
                if (!result.success) {
                    error.value = result.message || 'Failed to stop bot';
                }
            } catch (err) {
                console.error('Failed to stop bot:', err);
                error.value = 'Failed to stop bot';
            }
        };

        // Remove a bot
        const removeBot = async (botId) => {
            if (!confirm('Are you sure you want to remove this bot?')) return;

            try {
                const result = await botService.removeBot(botId);
                if (!result.success) {
                    error.value = result.message || 'Failed to remove bot';
                }
            } catch (err) {
                console.error('Failed to remove bot:', err);
                error.value = 'Failed to remove bot';
            }
        };

        // Utility functions
        const formatNumber = (num) => {
            console.log('formatNumber called with:', num, 'type:', typeof num);

            if (num === null || num === undefined) {
                return '0.00';
            }

            // Convert to number
            const value = Number(num);

            if (isNaN(value)) {
                console.warn('formatNumber: NaN after conversion, input was:', num);
                return '0.00';
            }

            const formatted = value.toLocaleString('en-US', {
                minimumFractionDigits: 2,
                maximumFractionDigits: 2
            });

            console.log('formatNumber result:', formatted);
            return formatted;
        };

        const formatCrypto = (num) => {
            if (num === null || num === undefined) {
                return '0.0000';
            }

            const value = Number(num);

            if (isNaN(value)) {
                return '0.0000';
            }

            return value.toLocaleString('en-US', {
                minimumFractionDigits: 4,
                maximumFractionDigits: 4
            });
        };

        const getStatusClass = (status) => {
            switch(status) {
                case 'RUNNING': return 'status-running';
                case 'STOPPED': return 'status-stopped';
                case 'ERROR': return 'status-error';
                default: return 'status-default';
            }
        };

        // Lifecycle
        onMounted(() => {
            connectWebSocket();
            loadBots();
        });

        onUnmounted(() => {
            botWebSocketService.disconnect();
            if (reconnectTimeout) {
                clearTimeout(reconnectTimeout);
            }
        });

        return {
            bots,
            connected,
            error,
            loading,
            createBot,
            startBot,
            stopBot,
            removeBot,
            formatNumber,
            formatCrypto,
            getStatusClass
        };
    }
};
</script>

<style scoped>
.bot-dashboard {
    padding: 2rem;
    background: #0f1419;
    min-height: 100vh;
    color: #e1e8ed;
}

.dashboard-header {
    display: flex;
    justify-content: space-between;
    align-items: center;
    margin-bottom: 2rem;
}

.header-left {
    display: flex;
    align-items: center;
    gap: 2rem;
}

.dashboard-header h1 {
    font-size: 1.875rem;
    font-weight: 700;
    margin: 0;
}

.connection-status {
    display: flex;
    align-items: center;
    gap: 0.5rem;
    font-size: 0.875rem;
    color: #8899a6;
}

.status-dot {
    width: 0.5rem;
    height: 0.5rem;
    border-radius: 50%;
}

.status-dot.connected {
    background: #1da1f2;
    box-shadow: 0 0 8px rgba(29, 161, 242, 0.6);
}

.status-dot.disconnected {
    background: #e0245e;
}

.btn {
    padding: 0.5rem 1.5rem;
    border: none;
    border-radius: 0.5rem;
    font-weight: 500;
    cursor: pointer;
    transition: all 0.2s;
    display: inline-flex;
    align-items: center;
    gap: 0.5rem;
}

.btn:disabled {
    opacity: 0.5;
    cursor: not-allowed;
}

.btn-primary {
    background: #1da1f2;
    color: white;
}

.btn-primary:hover:not(:disabled) {
    background: #1a91da;
}

.btn-success {
    background: rgba(23, 191, 99, 0.1);
    color: #17bf63;
    border: 1px solid #17bf63;
}

.btn-success:hover:not(:disabled) {
    background: rgba(23, 191, 99, 0.2);
}

.btn-warning {
    background: rgba(255, 173, 31, 0.1);
    color: #ffad1f;
    border: 1px solid #ffad1f;
}

.btn-warning:hover:not(:disabled) {
    background: rgba(255, 173, 31, 0.2);
}

.btn-danger {
    background: rgba(224, 36, 94, 0.1);
    color: #e0245e;
    padding: 0.5rem;
}

.btn-danger:hover:not(:disabled) {
    background: rgba(224, 36, 94, 0.2);
}

.error-message {
    background: rgba(224, 36, 94, 0.1);
    border: 1px solid #e0245e;
    color: #e0245e;
    padding: 1rem;
    border-radius: 0.5rem;
    margin-bottom: 2rem;
    display: flex;
    align-items: center;
    gap: 0.5rem;
}

.close-btn {
    margin-left: auto;
    background: none;
    border: none;
    color: #e0245e;
    font-size: 1.5rem;
    cursor: pointer;
    padding: 0;
    line-height: 1;
}

.bot-grid {
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(320px, 1fr));
    gap: 1.5rem;
}

.bot-card {
    background: #192734;
    border: 1px solid #2f3336;
    border-radius: 0.75rem;
    padding: 1.5rem;
    transition: all 0.2s;
}

.bot-card:hover {
    border-color: #1da1f2;
    box-shadow: 0 4px 12px rgba(29, 161, 242, 0.1);
}

.bot-header {
    display: flex;
    justify-content: space-between;
    align-items: flex-start;
    margin-bottom: 1.5rem;
}

.bot-info h3 {
    font-size: 1.125rem;
    margin: 0 0 0.5rem 0;
    color: #ffffff;
}

.bot-meta {
    display: flex;
    gap: 0.5rem;
}

.status-badge {
    padding: 0.25rem 0.5rem;
    border-radius: 0.25rem;
    font-size: 0.75rem;
    font-weight: 500;
    text-transform: uppercase;
}

.status-running {
    background: rgba(23, 191, 99, 0.2);
    color: #17bf63;
}

.status-stopped {
    background: rgba(255, 173, 31, 0.2);
    color: #ffad1f;
}

.status-error {
    background: rgba(224, 36, 94, 0.2);
    color: #e0245e;
}

.status-default {
    background: rgba(136, 153, 166, 0.2);
    color: #8899a6;
}

.strategy-badge {
    padding: 0.25rem 0.5rem;
    border-radius: 0.25rem;
    font-size: 0.75rem;
    background: rgba(29, 161, 242, 0.1);
    color: #1da1f2;
}

.activity-indicator {
    color: #657786;
}

.activity-indicator.active {
    color: #17bf63;
    animation: pulse 2s infinite;
}

@keyframes pulse {
    0%, 100% { opacity: 1; }
    50% { opacity: 0.5; }
}

.bot-stats {
    margin-bottom: 1.5rem;
}

.stat-row {
    display: flex;
    justify-content: space-between;
    align-items: center;
    padding: 0.5rem 0;
    border-bottom: 1px solid rgba(47, 51, 54, 0.5);
}

.stat-row:last-child {
    border-bottom: none;
}

.stat-label {
    color: #8899a6;
    font-size: 0.875rem;
}

.stat-value {
    font-weight: 500;
    color: #ffffff;
}

.pnl {
    display: flex;
    align-items: center;
    gap: 0.25rem;
}

.pnl.positive {
    color: #17bf63;
}

.pnl.negative {
    color: #e0245e;
}

.pnl-icon {
    font-size: 0.75rem;
}

.pnl-percent {
    font-size: 0.75rem;
    opacity: 0.8;
}

.bot-actions {
    display: flex;
    gap: 0.5rem;
}

.bot-actions .btn {
    flex: 1;
}

.bot-actions .btn-danger {
    flex: 0;
}

.btn-icon {
    font-size: 0.875rem;
}

.empty-state {
    text-align: center;
    padding: 4rem 2rem;
}

.empty-state p {
    color: #8899a6;
    margin-bottom: 1.5rem;
    font-size: 1.125rem;
}
</style>