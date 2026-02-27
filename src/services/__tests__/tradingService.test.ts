import { describe, it, expect, beforeEach, vi } from 'vitest';
import { TradingService } from '../tradingService';
import type { TradingConfig } from '../tradingService';

// Mock external service modules so no real network calls are made
vi.mock('../binanceService', () => ({
  binanceService: {
    createWebSocketConnection: vi.fn(() => ({
      close: vi.fn(),
      onopen: null,
      onmessage: null,
      onerror: null,
      onclose: null,
    })),
    getKlines: vi.fn().mockResolvedValue([]),
    placeOrder: vi.fn().mockResolvedValue({ orderId: 'test-order-123' }),
    closePosition: vi.fn().mockResolvedValue({}),
    getPositions: vi.fn().mockResolvedValue([]),
  },
}));

vi.mock('../telegramService', () => ({
  telegramService: {
    sendAlert: vi.fn().mockResolvedValue(undefined),
    sendTradeNotification: vi.fn().mockResolvedValue(undefined),
  },
}));

vi.mock('../technicalAnalysis', () => ({
  technicalAnalysisService: {
    generateSignal: vi.fn().mockReturnValue({
      action: 'HOLD',
      strength: 0,
      entryPrice: 100,
      stopLoss: 0,
      takeProfit: 0,
      timeframe: '1h',
      indicators: {},
      reasoning: [],
    }),
  },
}));

const defaultConfig: TradingConfig = {
  symbol: 'BTCUSDT',
  leverage: 10,
  quantity: 0.01,
  timeframe: '1h',
  dcaLevels: 3,
  riskPercentage: 1,
  takeProfitPercentage: 2,
  stopLossPercentage: 1,
  minSignalStrength: 60,
};

describe('TradingService', () => {
  let service: TradingService;

  beforeEach(() => {
    service = new TradingService();
    vi.clearAllMocks();
  });

  // ─────────────────────────────────────────
  // Initial state
  // ─────────────────────────────────────────
  describe('initial state', () => {
    it('is not trading by default', () => {
      expect(service.isCurrentlyTrading()).toBe(false);
    });

    it('returns an empty active trades list by default', () => {
      expect(service.getActiveTrades()).toEqual([]);
    });

    it('returns an empty trade history by default', () => {
      expect(service.getTradeHistory()).toEqual([]);
    });

    it('returns null signal for any symbol by default', () => {
      expect(service.getLastSignal('BTCUSDT')).toBeNull();
    });
  });

  // ─────────────────────────────────────────
  // Config management
  // ─────────────────────────────────────────
  describe('setConfig', () => {
    it('can be set without error', () => {
      expect(() => service.setConfig(defaultConfig)).not.toThrow();
    });
  });

  // ─────────────────────────────────────────
  // startTrading / stopTrading
  // ─────────────────────────────────────────
  describe('startTrading', () => {
    it('throws when config is not set', async () => {
      await expect(service.startTrading()).rejects.toThrow('Trading config not set');
    });

    it('sets isCurrentlyTrading to true after start', async () => {
      service.setConfig(defaultConfig);
      await service.startTrading();
      expect(service.isCurrentlyTrading()).toBe(true);
    });

    it('sends a Telegram alert on start', async () => {
      const { telegramService } = await import('../telegramService');
      service.setConfig(defaultConfig);
      await service.startTrading();
      expect(telegramService.sendAlert).toHaveBeenCalledWith(
        'Trading Bot Started',
        expect.stringContaining('BTCUSDT')
      );
    });
  });

  describe('stopTrading', () => {
    it('sets isCurrentlyTrading to false', async () => {
      service.setConfig(defaultConfig);
      await service.startTrading();
      service.stopTrading();
      expect(service.isCurrentlyTrading()).toBe(false);
    });

    it('can be called safely without having started trading', () => {
      expect(() => service.stopTrading()).not.toThrow();
    });
  });

  // ─────────────────────────────────────────
  // getTradingStats – empty history
  // ─────────────────────────────────────────
  describe('getTradingStats – empty history', () => {
    it('returns zero totalTrades', () => {
      expect(service.getTradingStats().totalTrades).toBe(0);
    });

    it('returns zero winRate', () => {
      expect(service.getTradingStats().winRate).toBe(0);
    });

    it('returns zero totalPnl', () => {
      expect(service.getTradingStats().totalPnl).toBe(0);
    });

    it('returns zero bestTrade', () => {
      expect(service.getTradingStats().bestTrade).toBe(0);
    });

    it('returns zero worstTrade', () => {
      expect(service.getTradingStats().worstTrade).toBe(0);
    });

    it('returns zero averagePnl', () => {
      expect(service.getTradingStats().averagePnl).toBe(0);
    });

    it('returns zero totalFees', () => {
      expect(service.getTradingStats().totalFees).toBe(0);
    });
  });

  // ─────────────────────────────────────────
  // getTradingStats – seeded history via internal state
  // ─────────────────────────────────────────
  describe('getTradingStats – with trade history', () => {
    // Access private state through type casting (common unit-test pattern)
    function seedHistory(svc: TradingService, trades: Array<{ pnl: number; fees?: number }>) {
      const svcAny = svc as any;
      svcAny.tradeHistory = trades.map((t, i) => ({
        id: `trade-${i}`,
        symbol: 'BTCUSDT',
        side: 'LONG',
        entryPrice: 100,
        quantity: 1,
        leverage: 10,
        status: 'CLOSED',
        openTime: new Date().toISOString(),
        closeTime: new Date().toISOString(),
        pnl: t.pnl,
        exitPrice: 101,
        fees: t.fees ?? 0,
        dcaLevel: 1,
        stopLoss: 95,
        takeProfit: 105,
      }));
    }

    it('counts total, winning, and losing trades correctly', () => {
      seedHistory(service, [{ pnl: 50 }, { pnl: -20 }, { pnl: 30 }, { pnl: -10 }]);
      const stats = service.getTradingStats();
      expect(stats.totalTrades).toBe(4);
      expect(stats.winningTrades).toBe(2);
      expect(stats.losingTrades).toBe(2);
    });

    it('calculates win rate as a percentage', () => {
      seedHistory(service, [{ pnl: 10 }, { pnl: 10 }, { pnl: 10 }, { pnl: -5 }]);
      expect(service.getTradingStats().winRate).toBeCloseTo(75);
    });

    it('sums up total P&L', () => {
      seedHistory(service, [{ pnl: 100 }, { pnl: -30 }, { pnl: 50 }]);
      expect(service.getTradingStats().totalPnl).toBeCloseTo(120);
    });

    it('identifies the best trade', () => {
      seedHistory(service, [{ pnl: 10 }, { pnl: 200 }, { pnl: -50 }]);
      expect(service.getTradingStats().bestTrade).toBe(200);
    });

    it('identifies the worst trade', () => {
      seedHistory(service, [{ pnl: 10 }, { pnl: 200 }, { pnl: -50 }]);
      expect(service.getTradingStats().worstTrade).toBe(-50);
    });

    it('calculates average P&L', () => {
      seedHistory(service, [{ pnl: 60 }, { pnl: -20 }, { pnl: 80 }]);
      // avg = (60 - 20 + 80) / 3 = 40
      expect(service.getTradingStats().averagePnl).toBeCloseTo(40);
    });

    it('sums total fees', () => {
      seedHistory(service, [{ pnl: 10, fees: 2 }, { pnl: 20, fees: 3 }]);
      expect(service.getTradingStats().totalFees).toBeCloseTo(5);
    });

    it('handles a 100% win rate', () => {
      seedHistory(service, [{ pnl: 10 }, { pnl: 20 }, { pnl: 30 }]);
      expect(service.getTradingStats().winRate).toBe(100);
    });

    it('handles a 0% win rate', () => {
      seedHistory(service, [{ pnl: -10 }, { pnl: -20 }]);
      expect(service.getTradingStats().winRate).toBe(0);
    });
  });

  // ─────────────────────────────────────────
  // checkTradeExits (private – tested via internal call)
  // ─────────────────────────────────────────
  describe('checkTradeExits (trade exit conditions)', () => {
    // Invoke private method directly through type cast
    async function checkExits(
      svc: TradingService,
      overrides: Partial<{
        side: 'LONG' | 'SHORT';
        takeProfit: number;
        stopLoss: number;
        entryPrice: number;
      }>,
      currentPrice: number
    ) {
      const trade = {
        id: 'test-trade',
        symbol: 'BTCUSDT',
        side: 'LONG' as const,
        entryPrice: 100,
        quantity: 1,
        leverage: 10,
        status: 'OPEN' as const,
        openTime: new Date().toISOString(),
        fees: 0,
        dcaLevel: 1,
        stopLoss: 90,
        takeProfit: 120,
        ...overrides,
      };
      // Add to activeTrades so closeTrade can remove it
      (svc as any).activeTrades.set(trade.id, trade);
      await (svc as any).checkTradeExits(trade, currentPrice);
    }

    it('closes a LONG trade when price reaches take profit', async () => {
      const { binanceService } = await import('../binanceService');
      service.setConfig(defaultConfig);
      await checkExits(service, { side: 'LONG', takeProfit: 120, stopLoss: 90 }, 120);
      expect(binanceService.closePosition).toHaveBeenCalledWith('BTCUSDT');
    });

    it('closes a LONG trade when price drops to stop loss', async () => {
      const { binanceService } = await import('../binanceService');
      service.setConfig(defaultConfig);
      await checkExits(service, { side: 'LONG', takeProfit: 120, stopLoss: 90 }, 90);
      expect(binanceService.closePosition).toHaveBeenCalledWith('BTCUSDT');
    });

    it('closes a SHORT trade when price drops to take profit', async () => {
      const { binanceService } = await import('../binanceService');
      service.setConfig(defaultConfig);
      await checkExits(service, { side: 'SHORT', takeProfit: 80, stopLoss: 110 }, 80);
      expect(binanceService.closePosition).toHaveBeenCalledWith('BTCUSDT');
    });

    it('closes a SHORT trade when price rises to stop loss', async () => {
      const { binanceService } = await import('../binanceService');
      service.setConfig(defaultConfig);
      await checkExits(service, { side: 'SHORT', takeProfit: 80, stopLoss: 110 }, 110);
      expect(binanceService.closePosition).toHaveBeenCalledWith('BTCUSDT');
    });

    it('does NOT close a trade when price is between stop loss and take profit', async () => {
      const { binanceService } = await import('../binanceService');
      service.setConfig(defaultConfig);
      await checkExits(service, { side: 'LONG', takeProfit: 120, stopLoss: 90 }, 105);
      expect(binanceService.closePosition).not.toHaveBeenCalled();
    });
  });

  // ─────────────────────────────────────────
  // calculatePnL (private – tested via type cast)
  // ─────────────────────────────────────────
  describe('calculatePnL', () => {
    function pnl(
      svc: TradingService,
      side: 'LONG' | 'SHORT',
      entryPrice: number,
      exitPrice: number,
      quantity = 1,
      leverage = 1
    ): number {
      const trade = { side, entryPrice, quantity, leverage } as any;
      return (svc as any).calculatePnL(trade, exitPrice);
    }

    it('LONG profit: positive when exit > entry', () => {
      expect(pnl(service, 'LONG', 100, 110)).toBeCloseTo(10);
    });

    it('LONG loss: negative when exit < entry', () => {
      expect(pnl(service, 'LONG', 100, 90)).toBeCloseTo(-10);
    });

    it('SHORT profit: positive when exit < entry', () => {
      expect(pnl(service, 'SHORT', 100, 90)).toBeCloseTo(10);
    });

    it('SHORT loss: negative when exit > entry', () => {
      expect(pnl(service, 'SHORT', 100, 110)).toBeCloseTo(-10);
    });

    it('leverage multiplies the P&L', () => {
      expect(pnl(service, 'LONG', 100, 110, 1, 10)).toBeCloseTo(100);
      expect(pnl(service, 'SHORT', 100, 90, 1, 10)).toBeCloseTo(100);
    });

    it('quantity scales the P&L linearly', () => {
      expect(pnl(service, 'LONG', 100, 110, 2, 1)).toBeCloseTo(20);
    });

    it('P&L is zero when entry equals exit', () => {
      expect(pnl(service, 'LONG', 100, 100)).toBeCloseTo(0);
      expect(pnl(service, 'SHORT', 100, 100)).toBeCloseTo(0);
    });
  });
});
