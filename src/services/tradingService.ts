import { binanceService, OrderParams } from './binanceService';
import { telegramService, TradeNotification } from './telegramService';
import { technicalAnalysisService, TradingSignal } from './technicalAnalysis';

export interface TradingConfig {
  symbol: string;
  leverage: number;
  quantity: number;
  timeframe: string;
  dcaLevels: number;
  riskPercentage: number;
  takeProfitPercentage: number;
  stopLossPercentage: number;
  minSignalStrength: number;
}

export interface Trade {
  id: string;
  symbol: string;
  side: 'LONG' | 'SHORT';
  entryPrice: number;
  quantity: number;
  leverage: number;
  status: 'OPEN' | 'CLOSED' | 'CANCELLED';
  openTime: string;
  closeTime?: string;
  pnl?: number;
  exitPrice?: number;
  fees: number;
  dcaLevel: number;
  stopLoss: number;
  takeProfit: number;
}

export interface TradingStats {
  totalTrades: number;
  winningTrades: number;
  losingTrades: number;
  winRate: number;
  totalPnl: number;
  totalFees: number;
  bestTrade: number;
  worstTrade: number;
  averagePnl: number;
}

export class TradingService {
  private isTrading = false;
  private config: TradingConfig | null = null;
  private activeTrades: Map<string, Trade> = new Map();
  private tradeHistory: Trade[] = [];
  private wsConnections: Map<string, WebSocket> = new Map();
  private lastSignals: Map<string, TradingSignal> = new Map();

  setConfig(config: TradingConfig) {
    this.config = config;
  }

  async startTrading() {
    if (!this.config) throw new Error('Trading config not set');
    
    this.isTrading = true;
    console.log('Trading started for:', this.config.symbol);

    // Start real-time monitoring
    this.startMarketMonitoring();

    await telegramService.sendAlert(
      'Trading Bot Started',
      `🚀 Trading bot is now active for ${this.config.symbol}\n\nLeverage: ${this.config.leverage}x\nQuantity: ${this.config.quantity}\nTimeframe: ${this.config.timeframe}`
    );
  }

  stopTrading() {
    this.isTrading = false;
    
    // Close all WebSocket connections
    this.wsConnections.forEach(ws => ws.close());
    this.wsConnections.clear();

    console.log('Trading stopped');
  }

  private startMarketMonitoring() {
    if (!this.config) return;

    // Monitor price changes via WebSocket
    const ws = binanceService.createWebSocketConnection(this.config.symbol, (data) => {
      this.handleMarketUpdate(data);
    });

    this.wsConnections.set(this.config.symbol, ws);

    // Periodic analysis (every 5 minutes)
    const analysisInterval = setInterval(async () => {
      if (!this.isTrading) {
        clearInterval(analysisInterval);
        return;
      }
      await this.performAnalysis();
    }, 5 * 60 * 1000);
  }

  private async handleMarketUpdate(data: any) {
    if (!this.isTrading || !this.config) return;

    const currentPrice = parseFloat(data.c); // Current price from ticker

    // Check active trades for stop loss / take profit
    for (const [tradeId, trade] of this.activeTrades) {
      await this.checkTradeExits(trade, currentPrice);
    }
  }

  private async performAnalysis() {
    if (!this.config) return;

    try {
      // Get market data
      const klines = await binanceService.getKlines(
        this.config.symbol,
        this.config.timeframe,
        100
      );

      // Generate trading signal
      const signal = technicalAnalysisService.generateSignal(klines);
      this.lastSignals.set(this.config.symbol, signal);

      // Check if we should enter a trade
      if (signal.strength >= this.config.minSignalStrength) {
        await this.considerEntry(signal);
      }

    } catch (error) {
      console.error('Error in analysis:', error);
      await this.sendErrorNotification(error as Error);
    }
  }

  private async considerEntry(signal: TradingSignal) {
    if (!this.config) return;

    // Check if we already have an open position
    const hasOpenPosition = this.activeTrades.has(this.config.symbol);
    if (hasOpenPosition) return;

    // Only enter high-confidence trades
    if (signal.action === 'HOLD') return;

    try {
      const side = signal.action === 'BUY' ? 'LONG' : 'SHORT';
      const orderSide = signal.action === 'BUY' ? 'BUY' : 'SELL';

      // Place the order
      const orderParams: OrderParams = {
        symbol: this.config.symbol,
        side: orderSide,
        type: 'MARKET',
        quantity: this.config.quantity,
        leverage: this.config.leverage,
      };

      const order = await binanceService.placeOrder(orderParams);

      // Create trade record
      const trade: Trade = {
        id: order.orderId || Date.now().toString(),
        symbol: this.config.symbol,
        side,
        entryPrice: signal.entryPrice,
        quantity: this.config.quantity,
        leverage: this.config.leverage,
        status: 'OPEN',
        openTime: new Date().toISOString(),
        fees: 0,
        dcaLevel: 1,
        stopLoss: signal.stopLoss,
        takeProfit: signal.takeProfit,
      };

      this.activeTrades.set(trade.id, trade);

      // Send notification
      await this.sendTradeNotification({
        type: 'ENTRY',
        symbol: trade.symbol,
        side: trade.side,
        entryPrice: trade.entryPrice,
        quantity: trade.quantity,
        timestamp: new Date().toLocaleString(),
      });

    } catch (error) {
      console.error('Error entering trade:', error);
      await this.sendErrorNotification(error as Error);
    }
  }

  private async checkTradeExits(trade: Trade, currentPrice: number) {
    let shouldExit = false;
    let exitReason = '';

    // Check take profit
    if (trade.side === 'LONG' && currentPrice >= trade.takeProfit) {
      shouldExit = true;
      exitReason = 'Take Profit Hit';
    } else if (trade.side === 'SHORT' && currentPrice <= trade.takeProfit) {
      shouldExit = true;
      exitReason = 'Take Profit Hit';
    }

    // Check stop loss
    if (trade.side === 'LONG' && currentPrice <= trade.stopLoss) {
      shouldExit = true;
      exitReason = 'Stop Loss Hit';
    } else if (trade.side === 'SHORT' && currentPrice >= trade.stopLoss) {
      shouldExit = true;
      exitReason = 'Stop Loss Hit';
    }

    if (shouldExit) {
      await this.closeTrade(trade, currentPrice, exitReason);
    }
  }

  private async closeTrade(trade: Trade, exitPrice: number, reason: string) {
    try {
      // Close position on Binance
      await binanceService.closePosition(trade.symbol);

      // Calculate P&L
      const pnl = this.calculatePnL(trade, exitPrice);
      const percentage = (pnl / (trade.entryPrice * trade.quantity)) * 100;

      // Update trade record
      trade.status = 'CLOSED';
      trade.closeTime = new Date().toISOString();
      trade.exitPrice = exitPrice;
      trade.pnl = pnl;

      // Move to history
      this.tradeHistory.push(trade);
      this.activeTrades.delete(trade.id);

      // Send notification
      await this.sendTradeNotification({
        type: pnl > 0 ? 'PROFIT' : 'LOSS',
        symbol: trade.symbol,
        side: trade.side,
        entryPrice: trade.entryPrice,
        exitPrice,
        quantity: trade.quantity,
        pnl,
        percentage,
        timestamp: new Date().toLocaleString(),
        message: reason,
      });

    } catch (error) {
      console.error('Error closing trade:', error);
      await this.sendErrorNotification(error as Error);
    }
  }

  private calculatePnL(trade: Trade, exitPrice: number): number {
    const entryValue = trade.entryPrice * trade.quantity;
    const exitValue = exitPrice * trade.quantity;

    if (trade.side === 'LONG') {
      return (exitValue - entryValue) * trade.leverage;
    } else {
      return (entryValue - exitValue) * trade.leverage;
    }
  }

  private async sendTradeNotification(notification: Omit<TradeNotification, 'type'> & { type: TradeNotification['type'] }) {
    await telegramService.sendTradeNotification(notification as TradeNotification);
  }

  private async sendErrorNotification(error: Error) {
    await telegramService.sendTradeNotification({
      type: 'ERROR',
      symbol: this.config?.symbol || 'UNKNOWN',
      side: 'LONG',
      quantity: 0,
      timestamp: new Date().toLocaleString(),
      message: error.message,
    });
  }

  // Getters
  getActiveTrades(): Trade[] {
    return Array.from(this.activeTrades.values());
  }

  getTradeHistory(): Trade[] {
    return this.tradeHistory;
  }

  getTradingStats(): TradingStats {
    const allTrades = this.tradeHistory.filter(t => t.pnl !== undefined);
    const winningTrades = allTrades.filter(t => (t.pnl || 0) > 0);
    const losingTrades = allTrades.filter(t => (t.pnl || 0) < 0);

    return {
      totalTrades: allTrades.length,
      winningTrades: winningTrades.length,
      losingTrades: losingTrades.length,
      winRate: allTrades.length > 0 ? (winningTrades.length / allTrades.length) * 100 : 0,
      totalPnl: allTrades.reduce((sum, t) => sum + (t.pnl || 0), 0),
      totalFees: allTrades.reduce((sum, t) => sum + t.fees, 0),
      bestTrade: Math.max(...allTrades.map(t => t.pnl || 0), 0),
      worstTrade: Math.min(...allTrades.map(t => t.pnl || 0), 0),
      averagePnl: allTrades.length > 0 ? allTrades.reduce((sum, t) => sum + (t.pnl || 0), 0) / allTrades.length : 0,
    };
  }

  getLastSignal(symbol: string): TradingSignal | null {
    return this.lastSignals.get(symbol) || null;
  }

  isCurrentlyTrading(): boolean {
    return this.isTrading;
  }
}

export const tradingService = new TradingService();