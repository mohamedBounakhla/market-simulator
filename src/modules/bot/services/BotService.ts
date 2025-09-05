// src/modules/bots/services/BotService.ts

import { botApiClient, BotConfig, BotStatusDTO, BotPerformance } from '../api/BotApiClient';

export interface BotPreset {
  name: string;
  description: string;
  config: BotConfig;
}

export class BotService {
  private bots: BotStatusDTO[] = [];
  private performances: Map<string, BotPerformance> = new Map();
  private refreshInterval: number | null = null;
  private updateCallbacks: Set<(bots: BotStatusDTO[]) => void> = new Set();

  /**
   * Bot presets for quick deployment
   */
  public readonly presets: BotPreset[] = [
    {
      name: 'Conservative Momentum',
      description: 'Follows trends with small positions',
      config: {
        botName: 'Conservative Momentum Bot',
        initialCash: 10000,
        strategy: 'momentum',
        symbolCode: 'BTC',
        maxOrderSize: 0.05,
        minOrderSize: 0.01,
        riskTolerance: 0.3,
        autoStart: true
      }
    },
    {
      name: 'Aggressive Momentum',
      description: 'High-risk momentum trading',
      config: {
        botName: 'Aggressive Momentum Bot',
        initialCash: 50000,
        strategy: 'momentum',
        symbolCode: 'BTC',
        maxOrderSize: 0.5,
        minOrderSize: 0.1,
        riskTolerance: 0.8,
        autoStart: true
      }
    },
    {
      name: 'Random Chaos',
      description: 'Random trades for market activity',
      config: {
        botName: 'Chaos Bot',
        initialCash: 20000,
        strategy: 'random',
        symbolCode: 'BTC',
        maxOrderSize: 0.2,
        minOrderSize: 0.01,
        riskTolerance: 0.5,
        autoStart: true
      }
    },
    {
      name: 'Market Maker',
      description: 'Creates buy/sell walls',
      config: {
        botName: 'Market Maker Bot',
        initialCash: 100000,
        strategy: 'momentum',
        symbolCode: 'BTC',
        maxOrderSize: 1.0,
        minOrderSize: 0.1,
        riskTolerance: 0.4,
        autoStart: true
      }
    }
  ];

  /**
   * Initialize the service
   */
  public async initialize(): Promise<void> {
    await this.refreshBots();
    this.startAutoRefresh();
  }

  /**
   * Start auto-refresh
   */
  private startAutoRefresh(): void {
    if (this.refreshInterval) {
      clearInterval(this.refreshInterval);
    }

    // Refresh every 2 seconds for real-time updates
    this.refreshInterval = window.setInterval(() => {
      this.refreshBots();
    }, 2000);
  }

  /**
   * Stop auto-refresh
   */
  public stopAutoRefresh(): void {
    if (this.refreshInterval) {
      clearInterval(this.refreshInterval);
      this.refreshInterval = null;
    }
  }

  /**
   * Subscribe to bot updates
   */
  public onUpdate(callback: (bots: BotStatusDTO[]) => void): () => void {
    this.updateCallbacks.add(callback);

    // Return unsubscribe function
    return () => {
      this.updateCallbacks.delete(callback);
    };
  }

  /**
   * Notify subscribers of updates
   */
  private notifyUpdate(): void {
    this.updateCallbacks.forEach(callback => {
      callback(this.bots);
    });
  }

  /**
   * Refresh bot list from backend
   */
  public async refreshBots(): Promise<void> {
    try {
      const bots = await botApiClient.listBots();

      // Check for changes
      const hasChanges = this.detectChanges(bots);

      this.bots = bots;

      // Update performances for active bots
      for (const bot of bots) {
        if (bot.status === 'RUNNING' || bot.status === 'STOPPED') {
          const performance = await botApiClient.getBotPerformance(bot);
          if (performance) {
            this.performances.set(bot.botId, performance);
          }
        }
      }

      if (hasChanges) {
        this.notifyUpdate();
      }
    } catch (error) {
      console.error('Failed to refresh bots:', error);
    }
  }

  /**
   * Detect if there are changes in bot list
   */
  private detectChanges(newBots: BotStatusDTO[]): boolean {
    if (this.bots.length !== newBots.length) return true;

    for (let i = 0; i < newBots.length; i++) {
      const oldBot = this.bots[i];
      const newBot = newBots[i];

      if (oldBot.botId !== newBot.botId ||
        oldBot.status !== newBot.status ||
        oldBot.tradesExecuted !== newBot.tradesExecuted) {
        return true;
      }
    }

    return false;
  }

  /**
   * Get all bots
   */
  public getBots(): BotStatusDTO[] {
    return [...this.bots];
  }

  /**
   * Get bot by ID
   */
  public getBot(botId: string): BotStatusDTO | undefined {
    return this.bots.find(bot => bot.botId === botId);
  }

  /**
   * Get bot performance
   */
  public getBotPerformance(botId: string): BotPerformance | undefined {
    return this.performances.get(botId);
  }

  /**
   * Create a new bot
   */
  public async createBot(config: BotConfig): Promise<BotStatusDTO> {
    try {
      const bot = await botApiClient.createBot(config);
      await this.refreshBots();
      return bot;
    } catch (error) {
      console.error('Failed to create bot:', error);
      throw error;
    }
  }

  /**
   * Create multiple bots (swarm mode)
   */
  public async createBotSwarm(configs: BotConfig[]): Promise<BotStatusDTO[]> {
    const results: BotStatusDTO[] = [];

    for (const config of configs) {
      try {
        const bot = await botApiClient.createBot(config);
        results.push(bot);

        // Small delay to avoid overwhelming the backend
        await new Promise(resolve => setTimeout(resolve, 500));
      } catch (error) {
        console.error('Failed to create bot in swarm:', error);
      }
    }

    await this.refreshBots();
    return results;
  }

  /**
   * Start a bot
   */
  public async startBot(botId: string): Promise<void> {
    await botApiClient.startBot(botId);
    await this.refreshBots();
  }

  /**
   * Stop a bot
   */
  public async stopBot(botId: string): Promise<void> {
    await botApiClient.stopBot(botId);
    await this.refreshBots();
  }

  /**
   * Delete a bot
   */
  public async deleteBot(botId: string): Promise<void> {
    await botApiClient.deleteBot(botId);
    this.performances.delete(botId);
    await this.refreshBots();
  }

  /**
   * Stop all bots (emergency stop)
   */
  public async stopAllBots(): Promise<void> {
    await botApiClient.stopAllBots();
    await this.refreshBots();
  }

  /**
   * Get statistics
   */
  public getStatistics(): {
    totalBots: number;
    runningBots: number;
    stoppedBots: number;
    totalTrades: number;
    totalProfitLoss: number;
  } {
    const stats = {
      totalBots: this.bots.length,
      runningBots: 0,
      stoppedBots: 0,
      totalTrades: 0,
      totalProfitLoss: 0
    };

    for (const bot of this.bots) {
      if (bot.status === 'RUNNING') {
        stats.runningBots++;
      } else if (bot.status === 'STOPPED') {
        stats.stoppedBots++;
      }

      stats.totalTrades += bot.tradesExecuted || 0;

      const performance = this.performances.get(bot.botId);
      if (performance) {
        stats.totalProfitLoss += performance.profitLoss;
      }
    }

    return stats;
  }

  /**
   * Create market maker swarm
   */
  public async deployMarketMakerSwarm(): Promise<void> {
    const configs: BotConfig[] = [];

    // Create 5 momentum bots with different parameters
    for (let i = 0; i < 5; i++) {
      configs.push({
        botName: `Market Maker ${i + 1}`,
        initialCash: 20000 + (i * 10000),
        strategy: 'momentum',
        symbolCode: 'BTC',
        maxOrderSize: 0.1 + (i * 0.1),
        minOrderSize: 0.01,
        riskTolerance: 0.3 + (i * 0.1),
        autoStart: true
      });
    }

    await this.createBotSwarm(configs);
  }

  /**
   * Create chaos swarm for high activity
   */
  public async deployChaosSwarm(): Promise<void> {
    const configs: BotConfig[] = [];

    // Create 10 random bots
    for (let i = 0; i < 10; i++) {
      configs.push({
        botName: `Chaos Bot ${i + 1}`,
        initialCash: 10000,
        strategy: 'random',
        symbolCode: 'BTC',
        maxOrderSize: 0.05,
        minOrderSize: 0.01,
        riskTolerance: Math.random(),
        autoStart: true
      });
    }

    await this.createBotSwarm(configs);
  }

  /**
   * Cleanup - call when component unmounts
   */
  public cleanup(): void {
    this.stopAutoRefresh();
    this.updateCallbacks.clear();
    this.bots = [];
    this.performances.clear();
  }
}

// Export singleton instance
export const botService = new BotService();