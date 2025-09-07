// src/modules/bots/services/BotService.ts

import { botApiClient, BotConfig, BotStatusDTO, BotPerformance } from '../api/BotApiClient';
import { apiV1Client } from "@/modules/shared/HttpClient";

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
   * Bot presets for quick deployment - Updated with competitive strategy
   */
  public readonly presets: BotPreset[] = [
    {
      name: 'Smart Competitive',
      description: 'Intelligent market competition strategy',
      config: {
        botName: 'Smart Competitive Bot',
        initialCash: 25000,
        strategy: 'competitive',
        symbolCode: 'BTC',
        maxOrderSize: 0.2,
        minOrderSize: 0.02,
        riskTolerance: 0.5,
        autoStart: true
      }
    },
    {
      name: 'Aggressive Competitive',
      description: 'High-frequency competitive trading',
      config: {
        botName: 'Aggressive Competitive Bot',
        initialCash: 50000,
        strategy: 'competitive',
        symbolCode: 'BTC',
        maxOrderSize: 0.5,
        minOrderSize: 0.05,
        riskTolerance: 0.7,
        autoStart: true
      }
    },
    {
      name: 'Conservative Competitive',
      description: 'Careful competitive positioning',
      config: {
        botName: 'Conservative Competitive Bot',
        initialCash: 15000,
        strategy: 'competitive',
        symbolCode: 'BTC',
        maxOrderSize: 0.1,
        minOrderSize: 0.01,
        riskTolerance: 0.3,
        autoStart: true
      }
    },
    {
      name: 'Balanced Competitive',
      description: 'Balanced competitive approach',
      config: {
        botName: 'Balanced Competitive Bot',
        initialCash: 30000,
        strategy: 'competitive',
        symbolCode: 'BTC',
        maxOrderSize: 0.3,
        minOrderSize: 0.03,
        riskTolerance: 0.5,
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
  public async getAllBots(): Promise<any> {
    try {
      const response = await apiV1Client.get('/bots');

      // Handle the response properly
      if (response && response.success !== undefined) {
        // It's a wrapped response
        return response;
      } else if (Array.isArray(response)) {
        // Direct array response
        return {
          success: true,
          data: response
        };
      } else if (response && response.data) {
        // Has data property
        return {
          success: true,
          data: response.data
        };
      } else {
        // Unknown format
        return {
          success: true,
          data: []
        };
      }
    } catch (error) {
      console.error('Failed to get all bots:', error);
      return {
        success: false,
        message: error || 'Failed to fetch bots',
        data: []
      };
    }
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
  public async startBot(botId: string): Promise<any> {
    try {
      await apiV1Client.post(`/bots/${botId}/start`);
      return {
        success: true
      };
    } catch (error) {
      console.error('Failed to start bot:', error);
      return {
        success: false,
        message: error || 'Failed to start bot'
      };
    }
  }

  /**
   * Stop a bot
   */
  public async stopBot(botId: string): Promise<any> {
    try {
      await apiV1Client.post(`/bots/${botId}/stop`);
      return {
        success: true
      };
    } catch (error) {
      console.error('Failed to stop bot:', error);
      return {
        success: false,
        message: error || 'Failed to stop bot'
      };
    }
  }
  public async removeBot(botId: string): Promise<any> {
    try {
      await apiV1Client.delete(`/bots/${botId}`);
      return {
        success: true
      };
    } catch (error) {
      console.error('Failed to remove bot:', error);
      return {
        success: false,
        message: error || 'Failed to remove bot'
      };
    }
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
   * Deploy competitive swarm
   */
  public async deployCompetitiveSwarm(): Promise<void> {
    const configs: BotConfig[] = [];

    // Create 5 competitive bots with different risk profiles
    const riskProfiles = [
      { name: 'Ultra Competitive', cash: 40000, risk: 0.8, maxOrder: 0.4 },
      { name: 'High Competitive', cash: 35000, risk: 0.6, maxOrder: 0.3 },
      { name: 'Mid Competitive', cash: 30000, risk: 0.5, maxOrder: 0.25 },
      { name: 'Low Competitive', cash: 25000, risk: 0.4, maxOrder: 0.2 },
      { name: 'Safe Competitive', cash: 20000, risk: 0.3, maxOrder: 0.15 }
    ];

    for (let i = 0; i < riskProfiles.length; i++) {
      const profile = riskProfiles[i];
      configs.push({
        botName: `${profile.name} Bot ${i + 1}`,
        initialCash: profile.cash,
        strategy: 'competitive',
        symbolCode: 'BTC',
        maxOrderSize: profile.maxOrder,
        minOrderSize: 0.01,
        riskTolerance: profile.risk,
        autoStart: true
      });
    }

    await this.createBotSwarm(configs);
  }

  /**
   * Create market maker swarm (using competitive strategy)
   */
  public async deployMarketMakerSwarm(): Promise<void> {
    const configs: BotConfig[] = [];

    // Create 5 competitive bots configured as market makers
    for (let i = 0; i < 5; i++) {
      configs.push({
        botName: `Market Maker ${i + 1}`,
        initialCash: 20000 + (i * 10000),
        strategy: 'competitive',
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
   * Create chaos swarm (using competitive strategy with random-like behavior)
   */
  public async deployChaosSwarm(): Promise<void> {
    const configs: BotConfig[] = [];

    // Create 10 competitive bots with high risk for chaos-like behavior
    for (let i = 0; i < 10; i++) {
      configs.push({
        botName: `Chaos Bot ${i + 1}`,
        initialCash: 10000,
        strategy: 'competitive',
        symbolCode: 'BTC',
        maxOrderSize: 0.05,
        minOrderSize: 0.01,
        riskTolerance: 0.7 + (Math.random() * 0.3), // 70-100% risk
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