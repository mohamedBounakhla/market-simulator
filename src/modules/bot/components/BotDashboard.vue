<template>
    <div class="bot-dashboard">
        <!-- Header with Statistics -->
        <div class="dashboard-header">
            <h2>Bot Trading Management</h2>
            <div class="stats-row">
                <div class="stat-card">
                    <span class="stat-label">Total Bots</span>
                    <span class="stat-value">{{ statistics.totalBots }}</span>
                </div>
                <div class="stat-card">
                    <span class="stat-label">Running</span>
                    <span class="stat-value running">{{ statistics.runningBots }}</span>
                </div>
                <div class="stat-card">
                    <span class="stat-label">Total Trades</span>
                    <span class="stat-value">{{ statistics.totalTrades }}</span>
                </div>
                <div class="stat-card">
                    <span class="stat-label">Total P&L</span>
                    <span class="stat-value" :class="statistics.totalProfitLoss >= 0 ? 'profit' : 'loss'">
            ${{ formatNumber(statistics.totalProfitLoss) }}
          </span>
                </div>
            </div>
        </div>

        <!-- Quick Actions -->
        <div class="quick-actions">
            <button class="action-btn create" @click="showCreateModal = true">
                + Create Bot
            </button>
            <button class="action-btn deploy" @click="showDeployModal = true">
                🚀 Deploy Preset
            </button>
            <button class="action-btn chaos" @click="deployChaosSwarm">
                🎲 Chaos Swarm (10 bots)
            </button>
            <button class="action-btn market" @click="deployMarketMakerSwarm">
                📈 Market Makers (5 bots)
            </button>
            <button class="action-btn stop-all" @click="stopAllBots" :disabled="statistics.runningBots === 0">
                ⛔ Stop All
            </button>
        </div>

        <!-- Bot List -->
        <div class="bot-list">
            <div v-if="bots.length === 0" class="no-bots">
                <p>No bots created yet</p>
                <button class="action-btn" @click="showCreateModal = true">Create Your First Bot</button>
            </div>

            <div v-else class="bot-grid">
                <div v-for="bot in bots" :key="bot.botId" class="bot-card" :class="bot.status.toLowerCase()">
                    <div class="bot-header">
                        <h3>{{ bot.botName }}</h3>
                        <span class="status-badge" :class="bot.status.toLowerCase()">
              {{ bot.status }}
            </span>
                    </div>

                    <div class="bot-info">
                        <div class="info-row">
                            <span class="label">Strategy:</span>
                            <span class="value">{{ bot.strategy }}</span>
                        </div>
                        <div class="info-row">
                            <span class="label">Symbol:</span>
                            <span class="value">{{ bot.symbol }}</span>
                        </div>
                        <div class="info-row">
                            <span class="label">Trades:</span>
                            <span class="value">{{ bot.tradesExecuted }}</span>
                        </div>
                        <div class="info-row" v-if="bot.lastKnownPrice">
                            <span class="label">Last Price:</span>
                            <span class="value">${{ formatNumber(bot.lastKnownPrice) }}</span>
                        </div>
                        <div class="info-row" v-if="getBotPerformance(bot.botId)">
                            <span class="label">P&L:</span>
                            <span class="value" :class="getBotPnLClass(bot.botId)">
                ${{ formatBotPnL(bot.botId) }}
                ({{ formatBotPnLPercent(bot.botId) }}%)
              </span>
                        </div>
                    </div>

                    <div class="bot-history" v-if="bot.recentHistory && bot.recentHistory.length > 0">
                        <h4>Recent Actions</h4>
                        <div class="history-list">
                            <div v-for="(action, index) in bot.recentHistory.slice(0, 3)" :key="index" class="history-item">
                                {{ formatHistoryItem(action) }}
                            </div>
                        </div>
                    </div>

                    <div class="bot-actions">
                        <button
                            v-if="bot.status === 'STOPPED' || bot.status === 'CREATED'"
                            class="btn-small start"
                            @click="startBot(bot.botId)"
                        >
                            ▶ Start
                        </button>
                        <button
                            v-else-if="bot.status === 'RUNNING'"
                            class="btn-small stop"
                            @click="stopBot(bot.botId)"
                        >
                            ⏸ Stop
                        </button>
                        <button
                            class="btn-small delete"
                            @click="deleteBot(bot.botId)"
                        >
                            🗑 Delete
                        </button>
                    </div>
                </div>
            </div>
        </div>

        <!-- Create Bot Modal -->
        <div v-if="showCreateModal" class="modal-overlay" @click.self="showCreateModal = false">
            <div class="modal">
                <h2>Create Trading Bot</h2>

                <form @submit.prevent="createBot">
                    <div class="form-group">
                        <label>Bot Name</label>
                        <input v-model="newBot.botName" type="text" required />
                    </div>

                    <div class="form-group">
                        <label>Initial Capital ($)</label>
                        <input v-model.number="newBot.initialCash" type="number" min="1000" max="1000000" required />
                    </div>

                    <div class="form-group">
                        <label>Strategy</label>
                        <select v-model="newBot.strategy" required>
                            <option value="momentum">Momentum - Follow trends</option>
                            <option value="random">Random - Chaos trading</option>
                        </select>
                    </div>

                    <div class="form-group">
                        <label>Symbol</label>
                        <select v-model="newBot.symbolCode" required>
                            <option value="BTC">BTC</option>
                            <option value="ETH">ETH</option>
                        </select>
                    </div>

                    <div class="form-row">
                        <div class="form-group">
                            <label>Min Order Size</label>
                            <input v-model.number="newBot.minOrderSize" type="number" step="0.01" min="0.01" required />
                        </div>
                        <div class="form-group">
                            <label>Max Order Size</label>
                            <input v-model.number="newBot.maxOrderSize" type="number" step="0.01" min="0.01" required />
                        </div>
                    </div>

                    <div class="form-group">
                        <label>Risk Tolerance</label>
                        <input v-model.number="newBot.riskTolerance" type="range" min="0" max="1" step="0.1" />
                        <span>{{ formatRiskTolerance() }}%</span>
                    </div>

                    <div class="form-group checkbox">
                        <label>
                            <input v-model="newBot.autoStart" type="checkbox" />
                            Auto-start after creation
                        </label>
                    </div>

                    <div class="modal-actions">
                        <button type="button" class="btn-cancel" @click="showCreateModal = false">Cancel</button>
                        <button type="submit" class="btn-primary" :disabled="creating">
                            {{ creating ? 'Creating...' : 'Create Bot' }}
                        </button>
                    </div>
                </form>
            </div>
        </div>

        <!-- Deploy Preset Modal -->
        <div v-if="showDeployModal" class="modal-overlay" @click.self="showDeployModal = false">
            <div class="modal">
                <h2>Deploy Bot Preset</h2>

                <div class="preset-list">
                    <div v-for="preset in presets" :key="preset.name" class="preset-card" @click="deployPreset(preset)">
                        <h3>{{ preset.name }}</h3>
                        <p>{{ preset.description }}</p>
                        <div class="preset-details">
                            <span>Capital: ${{ formatNumber(preset.config.initialCash) }}</span>
                            <span>Strategy: {{ preset.config.strategy }}</span>
                        </div>
                    </div>
                </div>

                <div class="modal-actions">
                    <button class="btn-cancel" @click="showDeployModal = false">Cancel</button>
                </div>
            </div>
        </div>
    </div>
</template>

<script lang="ts">
import { Options, Vue } from "vue-class-component";
import { botService } from "@/modules/bot/services/BotService";
import { BotStatusDTO, BotConfig, BotPerformance } from "@/modules/bot/api/BotApiClient";

@Options({})
export default class BotDashboard extends Vue {
    bots: BotStatusDTO[] = [];
    performances: Map<string, BotPerformance> = new Map();
    showCreateModal = false;
    showDeployModal = false;
    creating = false;

    newBot: BotConfig = {
        botName: 'Trading Bot',
        initialCash: 10000,
        strategy: 'momentum',
        symbolCode: 'BTC',
        minOrderSize: 0.01,
        maxOrderSize: 0.1,
        riskTolerance: 0.5,
        autoStart: true
    };

    private unsubscribe: (() => void) | null = null;

    get statistics() {
        return botService.getStatistics();
    }

    get presets() {
        return botService.presets;
    }

    async mounted() {
        // Initialize bot service
        await botService.initialize();

        // Get initial bot list
        this.bots = botService.getBots();

        // Subscribe to updates
        this.unsubscribe = botService.onUpdate((bots) => {
            this.bots = bots;
            this.updatePerformances();
        });
    }

    beforeUnmount() {
        if (this.unsubscribe) {
            this.unsubscribe();
        }
    }

    updatePerformances() {
        for (const bot of this.bots) {
            const perf = botService.getBotPerformance(bot.botId);
            if (perf) {
                this.performances.set(bot.botId, perf);
            }
        }
    }

    getBotPerformance(botId: string): BotPerformance | undefined {
        return this.performances.get(botId) || botService.getBotPerformance(botId);
    }

    getBotPnLClass(botId: string): string {
        const perf = this.getBotPerformance(botId);
        if (!perf) return '';
        return perf.profitLoss >= 0 ? 'profit' : 'loss';
    }

    formatBotPnL(botId: string): string {
        const perf = this.getBotPerformance(botId);
        if (!perf) return '0.00';
        return this.formatNumber(perf.profitLoss);
    }

    formatBotPnLPercent(botId: string): string {
        const perf = this.getBotPerformance(botId);
        if (!perf) return '0.00';
        return this.formatPercent(perf.profitLossPercent);
    }

    async createBot() {
        this.creating = true;
        try {
            await botService.createBot(this.newBot);
            this.showCreateModal = false;
            this.resetNewBot();
        } catch (error: any) {
            alert('Failed to create bot: ' + error.message);
        } finally {
            this.creating = false;
        }
    }

    async deployPreset(preset: any) {
        try {
            await botService.createBot(preset.config);
            this.showDeployModal = false;
        } catch (error: any) {
            alert('Failed to deploy preset: ' + error.message);
        }
    }

    async startBot(botId: string) {
        try {
            await botService.startBot(botId);
        } catch (error: any) {
            alert('Failed to start bot: ' + error.message);
        }
    }

    async stopBot(botId: string) {
        try {
            await botService.stopBot(botId);
        } catch (error: any) {
            alert('Failed to stop bot: ' + error.message);
        }
    }

    async deleteBot(botId: string) {
        if (!confirm('Are you sure you want to delete this bot?')) {
            return;
        }

        try {
            await botService.deleteBot(botId);
        } catch (error: any) {
            alert('Failed to delete bot: ' + error.message);
        }
    }

    async stopAllBots() {
        if (!confirm('Stop all running bots?')) {
            return;
        }

        try {
            await botService.stopAllBots();
        } catch (error: any) {
            alert('Failed to stop all bots: ' + error.message);
        }
    }

    async deployChaosSwarm() {
        if (!confirm('Deploy 10 random trading bots?')) {
            return;
        }

        try {
            await botService.deployChaosSwarm();
        } catch (error: any) {
            alert('Failed to deploy chaos swarm: ' + error.message);
        }
    }

    async deployMarketMakerSwarm() {
        if (!confirm('Deploy 5 market maker bots?')) {
            return;
        }

        try {
            await botService.deployMarketMakerSwarm();
        } catch (error: any) {
            alert('Failed to deploy market maker swarm: ' + error.message);
        }
    }

    resetNewBot() {
        this.newBot = {
            botName: 'Trading Bot',
            initialCash: 10000,
            strategy: 'momentum',
            symbolCode: 'BTC',
            minOrderSize: 0.01,
            maxOrderSize: 0.1,
            riskTolerance: 0.5,
            autoStart: true
        };
    }
    formatRiskTolerance(): string {
        if (!this.newBot.riskTolerance) return '0';
        return (this.newBot.riskTolerance * 100).toFixed(0);
    }

    formatNumber(num: number): string {
        return Math.abs(num).toFixed(2);
    }

    formatPercent(num: number): string {
        return num.toFixed(2);
    }

    formatHistoryItem(item: string): string {
        // Simplify the history item display
        const parts = item.split(' - ');
        if (parts.length > 1) {
            return parts[1]; // Return just the action part
        }
        return item;
    }
}
</script>

<style scoped lang="scss">
.bot-dashboard {
    padding: 20px;
    background: #0d0f14;
    min-height: 100vh;
}

.dashboard-header {
    margin-bottom: 30px;

    h2 {
        color: #d9d9d9;
        margin-bottom: 20px;
    }
}

.stats-row {
    display: flex;
    gap: 20px;
    flex-wrap: wrap;
}

.stat-card {
    background: #151924;
    border: 1px solid #2a2e39;
    border-radius: 8px;
    padding: 15px 20px;
    flex: 1;
    min-width: 150px;

    .stat-label {
        display: block;
        color: #758696;
        font-size: 12px;
        margin-bottom: 5px;
    }

    .stat-value {
        display: block;
        color: #d9d9d9;
        font-size: 24px;
        font-weight: bold;

        &.running { color: #089981; }
        &.profit { color: #089981; }
        &.loss { color: #f23645; }
    }
}

.quick-actions {
    display: flex;
    gap: 10px;
    margin-bottom: 30px;
    flex-wrap: wrap;

    .action-btn {
        padding: 10px 20px;
        border: none;
        border-radius: 4px;
        font-size: 14px;
        font-weight: 600;
        cursor: pointer;
        transition: all 0.2s;

        &.create {
            background: #2962ff;
            color: white;
            &:hover { background: #1c54e9; }
        }

        &.deploy {
            background: #089981;
            color: white;
            &:hover { background: #067661; }
        }

        &.chaos {
            background: #ff9800;
            color: white;
            &:hover { background: #f57c00; }
        }

        &.market {
            background: #9c27b0;
            color: white;
            &:hover { background: #7b1fa2; }
        }

        &.stop-all {
            background: #f23645;
            color: white;
            &:hover { background: #d32f2f; }
            &:disabled {
                opacity: 0.5;
                cursor: not-allowed;
            }
        }
    }
}

.bot-grid {
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(350px, 1fr));
    gap: 20px;
}

.bot-card {
    background: #151924;
    border: 1px solid #2a2e39;
    border-radius: 8px;
    padding: 20px;
    transition: all 0.2s;

    &.running {
        border-color: #089981;
        box-shadow: 0 0 10px rgba(8, 153, 129, 0.1);
    }

    &.stopped {
        opacity: 0.8;
    }

    &.error {
        border-color: #f23645;
    }

    .bot-header {
        display: flex;
        justify-content: space-between;
        align-items: center;
        margin-bottom: 15px;

        h3 {
            color: #d9d9d9;
            font-size: 16px;
            margin: 0;
        }
    }

    .status-badge {
        padding: 4px 8px;
        border-radius: 4px;
        font-size: 12px;
        font-weight: 600;

        &.running {
            background: rgba(8, 153, 129, 0.2);
            color: #089981;
        }

        &.stopped, &.created {
            background: rgba(117, 134, 150, 0.2);
            color: #758696;
        }

        &.error, &.terminated {
            background: rgba(242, 54, 69, 0.2);
            color: #f23645;
        }
    }

    .bot-info {
        margin-bottom: 15px;

        .info-row {
            display: flex;
            justify-content: space-between;
            padding: 5px 0;
            font-size: 14px;

            .label {
                color: #758696;
            }

            .value {
                color: #d9d9d9;
                font-weight: 500;

                &.profit { color: #089981; }
                &.loss { color: #f23645; }
            }
        }
    }

    .bot-history {
        margin: 15px 0;
        padding-top: 15px;
        border-top: 1px solid #2a2e39;

        h4 {
            color: #758696;
            font-size: 12px;
            margin: 0 0 10px 0;
        }

        .history-list {
            .history-item {
                font-size: 12px;
                color: #758696;
                padding: 3px 0;
                white-space: nowrap;
                overflow: hidden;
                text-overflow: ellipsis;
            }
        }
    }

    .bot-actions {
        display: flex;
        gap: 10px;
        margin-top: 15px;

        .btn-small {
            flex: 1;
            padding: 6px 12px;
            border: none;
            border-radius: 4px;
            font-size: 12px;
            cursor: pointer;
            transition: all 0.2s;

            &.start {
                background: #089981;
                color: white;
                &:hover { background: #067661; }
            }

            &.stop {
                background: #ff9800;
                color: white;
                &:hover { background: #f57c00; }
            }

            &.delete {
                background: #f23645;
                color: white;
                &:hover { background: #d32f2f; }
            }
        }
    }
}

.no-bots {
    text-align: center;
    padding: 60px 20px;
    color: #758696;

    p {
        margin-bottom: 20px;
    }

    .action-btn {
        padding: 10px 30px;
        background: #2962ff;
        color: white;
        border: none;
        border-radius: 4px;
        font-size: 14px;
        font-weight: 600;
        cursor: pointer;

        &:hover {
            background: #1c54e9;
        }
    }
}

// Modal styles
.modal-overlay {
    position: fixed;
    top: 0;
    left: 0;
    right: 0;
    bottom: 0;
    background: rgba(0, 0, 0, 0.7);
    display: flex;
    align-items: center;
    justify-content: center;
    z-index: 1000;
}

.modal {
    background: #151924;
    border: 1px solid #2a2e39;
    border-radius: 8px;
    padding: 30px;
    width: 90%;
    max-width: 500px;
    max-height: 80vh;
    overflow-y: auto;

    h2 {
        color: #d9d9d9;
        margin: 0 0 20px 0;
    }

    .form-group {
        margin-bottom: 15px;

        label {
            display: block;
            color: #758696;
            font-size: 14px;
            margin-bottom: 5px;
        }

        input, select {
            width: 100%;
            padding: 8px 12px;
            background: #0d0f14;
            border: 1px solid #2a2e39;
            border-radius: 4px;
            color: #d9d9d9;
            font-size: 14px;

            &:focus {
                outline: none;
                border-color: #2962ff;
            }
        }

        &.checkbox {
            label {
                display: flex;
                align-items: center;
                cursor: pointer;

                input {
                    width: auto;
                    margin-right: 10px;
                }
            }
        }
    }

    .form-row {
        display: flex;
        gap: 15px;

        .form-group {
            flex: 1;
        }
    }

    .modal-actions {
        display: flex;
        gap: 10px;
        justify-content: flex-end;
        margin-top: 20px;

        .btn-cancel {
            padding: 10px 20px;
            background: transparent;
            border: 1px solid #2a2e39;
            color: #758696;
            border-radius: 4px;
            cursor: pointer;

            &:hover {
                background: #1e222d;
            }
        }

        .btn-primary {
            padding: 10px 20px;
            background: #2962ff;
            border: none;
            color: white;
            border-radius: 4px;
            font-weight: 600;
            cursor: pointer;

            &:hover {
                background: #1c54e9;
            }

            &:disabled {
                opacity: 0.5;
                cursor: not-allowed;
            }
        }
    }
}

.preset-list {
    display: flex;
    flex-direction: column;
    gap: 10px;

    .preset-card {
        background: #0d0f14;
        border: 1px solid #2a2e39;
        border-radius: 4px;
        padding: 15px;
        cursor: pointer;
        transition: all 0.2s;

        &:hover {
            border-color: #2962ff;
            transform: translateY(-2px);
        }

        h3 {
            color: #d9d9d9;
            font-size: 16px;
            margin: 0 0 5px 0;
        }

        p {
            color: #758696;
            font-size: 14px;
            margin: 0 0 10px 0;
        }

        .preset-details {
            display: flex;
            gap: 20px;
            font-size: 12px;
            color: #758696;
        }
    }
}
</style>