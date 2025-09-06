// src/modules/bots/api/BotApiClient.ts

import { apiV1Client } from '@/modules/shared/HttpClient';

export interface BotConfig {
  botName: string;
  initialCash: number;
  strategy: 'random' | 'momentum' | 'competitive';
  symbolCode: string;
  maxOrderSize: number;
  minOrderSize: number;
  tickIntervalSeconds?: number;
  riskTolerance?: number;
  autoStart?: boolean;
}

export interface BotStatusDTO {
  botId: string;
  portfolioId: string;
  botName: string;
  strategy: string;
  symbol: string;
  status: 'CREATED' | 'INITIALIZED' | 'RUNNING' | 'STOPPED' | 'ERROR' | 'TERMINATED';
  tradesExecuted: number;
  lastActionTime?: string;
  lastKnownPrice?: number;
  recentHistory?: string[];
}

export interface BotPerformance {
  botId: string;
  totalValue: number;
  initialValue: number;
  profitLoss: number;
  profitLossPercent: number;
  winRate?: number;
  totalTrades?: number;
}

export class BotApiClient {
  /**
   * Create and start a new bot
   */
  public async createBot(config: BotConfig): Promise<BotStatusDTO> {
    try {
      const response = await apiV1Client.post<BotStatusDTO>('/bots', config);
      console.log('Bot created:', response);
      return response;
    } catch (error) {
      console.error('Failed to create bot:', error);
      throw error;
    }
  }

  /**
   * List all bots with status
   */
  public async listBots(): Promise<BotStatusDTO[]> {
    try {
      const response = await apiV1Client.get<BotStatusDTO[]>('/bots');
      return Array.isArray(response) ? response : [];
    } catch (error) {
      console.error('Failed to list bots:', error);
      return [];
    }
  }

  /**
   * Get specific bot status
   */
  public async getBotStatus(botId: string): Promise<BotStatusDTO | null> {
    try {
      const response = await apiV1Client.get<BotStatusDTO>(`/bots/${botId}`);
      return response;
    } catch (error) {
      console.error(`Failed to get bot ${botId} status:`, error);
      return null;
    }
  }

  /**
   * Start a stopped bot
   */
  public async startBot(botId: string): Promise<void> {
    try {
      await apiV1Client.post(`/bots/${botId}/start`);
      console.log(`Bot ${botId} started`);
    } catch (error) {
      console.error(`Failed to start bot ${botId}:`, error);
      throw error;
    }
  }

  /**
   * Stop a running bot
   */
  public async stopBot(botId: string): Promise<void> {
    try {
      await apiV1Client.post(`/bots/${botId}/stop`);
      console.log(`Bot ${botId} stopped`);
    } catch (error) {
      console.error(`Failed to stop bot ${botId}:`, error);
      throw error;
    }
  }

  /**
   * Remove bot completely
   */
  public async deleteBot(botId: string): Promise<void> {
    try {
      await apiV1Client.delete(`/bots/${botId}`);
      console.log(`Bot ${botId} deleted`);
    } catch (error) {
      console.error(`Failed to delete bot ${botId}:`, error);
      throw error;
    }
  }

  /**
   * Emergency stop all bots
   */
  public async stopAllBots(): Promise<void> {
    try {
      await apiV1Client.post('/bots/stop-all');
      console.log('All bots stopped');
    } catch (error) {
      console.error('Failed to stop all bots:', error);
      throw error;
    }
  }

  /**
   * Get bot performance by fetching portfolio snapshot
   */
  public async getBotPerformance(bot: BotStatusDTO): Promise<BotPerformance | null> {
    try {
      if (!bot.portfolioId) {
        return null;
      }

      const snapshot = await apiV1Client.get<any>(`/portfolios/${bot.portfolioId}/snapshot`);

      // Extract initial value from bot config or assume from cash
      const initialValue = snapshot.initialValue || 50000; // Default initial
      const totalValue = snapshot.totalValue || 0;
      const profitLoss = totalValue - initialValue;
      const profitLossPercent = initialValue > 0 ? (profitLoss / initialValue) * 100 : 0;

      return {
        botId: bot.botId,
        totalValue,
        initialValue,
        profitLoss,
        profitLossPercent,
        winRate: snapshot.winRate,
        totalTrades: bot.tradesExecuted
      };
    } catch (error) {
      console.error(`Failed to get performance for bot ${bot.botId}:`, error);
      return null;
    }
  }
}

// Export singleton instance
export const botApiClient = new BotApiClient();