import { describe, it, expect, beforeEach } from 'vitest';
import { TechnicalAnalysisService } from '../technicalAnalysis';
import type { KlineData } from '../binanceService';

// Helper to build a minimal KlineData object
function makeKline(close: number, high?: number, low?: number): KlineData {
  return {
    openTime: 0,
    open: close.toString(),
    high: (high ?? close).toString(),
    low: (low ?? close).toString(),
    close: close.toString(),
    volume: '1000',
    closeTime: 0,
    quoteAssetVolume: '1000',
    numberOfTrades: 10,
    takerBuyBaseAssetVolume: '500',
    takerBuyQuoteAssetVolume: '500',
  };
}

// Generate a linearly increasing price series
function ascendingPrices(start: number, count: number, step = 1): number[] {
  return Array.from({ length: count }, (_, i) => start + i * step);
}

// Generate a linearly decreasing price series
function descendingPrices(start: number, count: number, step = 1): number[] {
  return Array.from({ length: count }, (_, i) => start - i * step);
}

describe('TechnicalAnalysisService', () => {
  let service: TechnicalAnalysisService;

  beforeEach(() => {
    service = new TechnicalAnalysisService();
  });

  // ─────────────────────────────────────────
  // RSI
  // ─────────────────────────────────────────
  describe('calculateRSI', () => {
    it('returns 50 when there is insufficient data (fewer than period+1 prices)', () => {
      const prices = [100, 101]; // only 2 values, default period is 14
      expect(service.calculateRSI(prices)).toBe(50);
    });

    it('returns 50 exactly at the boundary (period prices, not period+1)', () => {
      const prices = ascendingPrices(100, 14); // 14 values, need 15
      expect(service.calculateRSI(prices)).toBe(50);
    });

    it('returns 100 when all price movements are gains (avgLoss === 0)', () => {
      const prices = ascendingPrices(100, 20); // strictly increasing
      expect(service.calculateRSI(prices)).toBe(100);
    });

    it('returns a low RSI value when all price movements are losses', () => {
      const prices = descendingPrices(200, 20); // strictly decreasing
      const rsi = service.calculateRSI(prices);
      expect(rsi).toBeLessThan(10);
    });

    it('returns a value in [0, 100] for a mixed price series', () => {
      const prices = [100, 102, 101, 105, 103, 108, 106, 110, 107, 112, 109, 114, 111, 116, 113];
      const rsi = service.calculateRSI(prices);
      expect(rsi).toBeGreaterThanOrEqual(0);
      expect(rsi).toBeLessThanOrEqual(100);
    });

    it('returns RSI > 70 (overbought) for a strongly bullish series', () => {
      // Many consecutive gains followed by a tiny dip
      const prices = [...ascendingPrices(100, 18), 117, 116];
      const rsi = service.calculateRSI(prices);
      expect(rsi).toBeGreaterThan(70);
    });

    it('returns RSI < 30 (oversold) for a strongly bearish series', () => {
      // Many consecutive losses followed by a tiny bounce
      const prices = [...descendingPrices(200, 18), 182, 183];
      const rsi = service.calculateRSI(prices);
      expect(rsi).toBeLessThan(30);
    });

    it('respects a custom period', () => {
      const prices = ascendingPrices(100, 10); // 10 prices
      // With period=9, we have 10 >= 9+1 → should not return 50
      const rsi = service.calculateRSI(prices, 9);
      expect(rsi).toBe(100); // all gains, no losses
    });
  });

  // ─────────────────────────────────────────
  // EMA
  // ─────────────────────────────────────────
  describe('calculateEMA', () => {
    it('returns the last price when there are fewer prices than the period', () => {
      const prices = [100, 110, 120];
      expect(service.calculateEMA(prices, 10)).toBe(120);
    });

    it('returns the only price when there is a single price', () => {
      expect(service.calculateEMA([150], 5)).toBe(150);
    });

    it('returns a value between min and max of the price series', () => {
      const prices = ascendingPrices(100, 30);
      const ema = service.calculateEMA(prices, 14);
      expect(ema).toBeGreaterThanOrEqual(100);
      expect(ema).toBeLessThanOrEqual(129);
    });

    it('a longer-period EMA lags more than a shorter-period EMA on an up-trend', () => {
      const prices = ascendingPrices(100, 50, 2); // strong uptrend
      const ema9 = service.calculateEMA(prices, 9);
      const ema26 = service.calculateEMA(prices, 26);
      // In an uptrend, faster EMA (9) should be closer to current price than slower EMA (26)
      const currentPrice = prices[prices.length - 1];
      expect(Math.abs(currentPrice - ema9)).toBeLessThan(Math.abs(currentPrice - ema26));
    });

    it('produces equal EMA values for a flat price series regardless of period', () => {
      const prices = new Array(30).fill(100);
      expect(service.calculateEMA(prices, 9)).toBeCloseTo(100);
      expect(service.calculateEMA(prices, 21)).toBeCloseTo(100);
    });
  });

  // ─────────────────────────────────────────
  // MACD
  // ─────────────────────────────────────────
  describe('calculateMACD', () => {
    it('returns an object with macd, signal, and histogram fields', () => {
      const prices = ascendingPrices(100, 50);
      const result = service.calculateMACD(prices);
      expect(result).toHaveProperty('macd');
      expect(result).toHaveProperty('signal');
      expect(result).toHaveProperty('histogram');
    });

    it('histogram equals macd minus signal', () => {
      const prices = ascendingPrices(100, 50);
      const { macd, signal, histogram } = service.calculateMACD(prices);
      expect(histogram).toBeCloseTo(macd - signal, 10);
    });

    it('returns positive MACD in a strong uptrend (EMA12 > EMA26)', () => {
      const prices = ascendingPrices(100, 60, 3);
      const { macd } = service.calculateMACD(prices);
      expect(macd).toBeGreaterThan(0);
    });

    it('returns negative MACD in a strong downtrend (EMA12 < EMA26)', () => {
      const prices = descendingPrices(300, 60, 3);
      const { macd } = service.calculateMACD(prices);
      expect(macd).toBeLessThan(0);
    });
  });

  // ─────────────────────────────────────────
  // Bollinger Bands
  // ─────────────────────────────────────────
  describe('calculateBollingerBands', () => {
    it('returns upper, middle, and lower bands', () => {
      const prices = ascendingPrices(100, 30);
      const result = service.calculateBollingerBands(prices);
      expect(result).toHaveProperty('upper');
      expect(result).toHaveProperty('middle');
      expect(result).toHaveProperty('lower');
    });

    it('enforces band ordering: upper >= middle >= lower', () => {
      const prices = [98, 100, 102, 99, 101, 103, 97, 100, 98, 101, 99, 102,
                      100, 98, 101, 103, 99, 100, 102, 101, 100, 99, 101, 102, 98];
      const { upper, middle, lower } = service.calculateBollingerBands(prices);
      expect(upper).toBeGreaterThanOrEqual(middle);
      expect(middle).toBeGreaterThanOrEqual(lower);
    });

    it('returns equal bands (upper = middle = lower) for a flat price series', () => {
      const prices = new Array(25).fill(100);
      const { upper, middle, lower } = service.calculateBollingerBands(prices, 20);
      expect(upper).toBeCloseTo(100);
      expect(middle).toBeCloseTo(100);
      expect(lower).toBeCloseTo(100);
    });

    it('middle band equals the SMA of the last `period` prices', () => {
      const prices = [90, 95, 100, 105, 110, 115, 120, 125, 130, 135,
                      140, 145, 150, 155, 160, 165, 170, 175, 180, 185, 190];
      const period = 5;
      const expected = (165 + 170 + 175 + 180 + 185 + 190) / period; // last 5 of these
      const { middle } = service.calculateBollingerBands(prices, period);
      // Last 5 prices: 165, 170, 175, 180, 185, 190 — actually last 5 of 21 elements
      const last5 = prices.slice(-period);
      const sma = last5.reduce((a, b) => a + b) / period;
      expect(middle).toBeCloseTo(sma);
    });

    it('wider bands for a high-volatility series', () => {
      const stable = new Array(25).fill(0).map((_, i) => 100 + (i % 2 === 0 ? 1 : -1));
      const volatile = new Array(25).fill(0).map((_, i) => 100 + (i % 2 === 0 ? 20 : -20));
      const stableBands = service.calculateBollingerBands(stable);
      const volatileBands = service.calculateBollingerBands(volatile);
      const stableWidth = stableBands.upper - stableBands.lower;
      const volatileWidth = volatileBands.upper - volatileBands.lower;
      expect(volatileWidth).toBeGreaterThan(stableWidth);
    });
  });

  // ─────────────────────────────────────────
  // analyzeTrend
  // ─────────────────────────────────────────
  describe('analyzeTrend', () => {
    it('returns BULLISH when ema9 > ema21 > ema50 and price > ema9', () => {
      expect(service.analyzeTrend(110, 105, 100, 115)).toBe('BULLISH');
    });

    it('returns BEARISH when ema9 < ema21 < ema50 and price < ema9', () => {
      expect(service.analyzeTrend(100, 105, 110, 95)).toBe('BEARISH');
    });

    it('returns NEUTRAL when EMAs are aligned bullish but price is below ema9', () => {
      expect(service.analyzeTrend(110, 105, 100, 108)).toBe('NEUTRAL');
    });

    it('returns NEUTRAL when EMA order is mixed', () => {
      expect(service.analyzeTrend(105, 110, 100, 107)).toBe('NEUTRAL');
    });

    it('returns NEUTRAL when ema21 equals ema50 (boundary condition)', () => {
      expect(service.analyzeTrend(110, 105, 105, 115)).toBe('NEUTRAL');
    });
  });

  // ─────────────────────────────────────────
  // findSupportResistance
  // ─────────────────────────────────────────
  describe('findSupportResistance', () => {
    it('returns support and resistance as numbers', () => {
      const klines = ascendingPrices(100, 20).map(p => makeKline(p, p + 5, p - 5));
      const { support, resistance } = service.findSupportResistance(klines);
      expect(typeof support).toBe('number');
      expect(typeof resistance).toBe('number');
    });

    it('support is less than resistance', () => {
      const klines = [80, 90, 100, 110, 120, 130, 140, 150, 160, 170].map(p =>
        makeKline(p, p + 10, p - 10)
      );
      const { support, resistance } = service.findSupportResistance(klines);
      expect(support).toBeLessThan(resistance);
    });

    it('resistance is near the high end of the price range', () => {
      const highs = [100, 110, 120, 130, 140, 150, 160, 170, 180, 190];
      const klines = highs.map(h => makeKline(h, h, h - 10));
      const { resistance } = service.findSupportResistance(klines);
      // Algorithm: sortedHighs[Math.floor(n * 0.1)]
      // With 10 elements → index 1 (second-highest = 180)
      expect(resistance).toBe(180);
    });

    it('support is near the low end of the price range', () => {
      const lows = [50, 60, 70, 80, 90, 100, 110, 120, 130, 140];
      const klines = lows.map(l => makeKline(l + 10, l + 20, l));
      const { support } = service.findSupportResistance(klines);
      // Algorithm: sortedLows[Math.floor(n * 0.1)]
      // With 10 elements → index 1 (second-lowest = 60)
      expect(support).toBe(60);
    });
  });

  // ─────────────────────────────────────────
  // calculateDCALevels
  // ─────────────────────────────────────────
  describe('calculateDCALevels', () => {
    it('returns the correct number of levels', () => {
      const levels = service.calculateDCALevels(100, 1000, 5);
      expect(levels).toHaveLength(5);
    });

    it('first level equals the base price', () => {
      const levels = service.calculateDCALevels(100, 1000, 5);
      expect(levels[0]).toBeCloseTo(100);
    });

    it('each subsequent level is 2% below the previous', () => {
      const basePrice = 100;
      const levels = service.calculateDCALevels(basePrice, 1000, 5);
      for (let i = 1; i < levels.length; i++) {
        expect(levels[i]).toBeCloseTo(basePrice * (1 - 0.02 * i));
      }
    });

    it('works for a single level (returns array with base price)', () => {
      const levels = service.calculateDCALevels(200, 500, 1);
      expect(levels).toHaveLength(1);
      expect(levels[0]).toBeCloseTo(200);
    });

    it('all levels are strictly decreasing', () => {
      const levels = service.calculateDCALevels(1000, 5000, 6);
      for (let i = 1; i < levels.length; i++) {
        expect(levels[i]).toBeLessThan(levels[i - 1]);
      }
    });
  });

  // ─────────────────────────────────────────
  // generateSignal (integration)
  // ─────────────────────────────────────────
  describe('generateSignal', () => {
    function makeKlines(prices: number[]): KlineData[] {
      return prices.map((p, i) =>
        makeKline(p, p * 1.01, p * 0.99)
      );
    }

    it('returns a valid TradingSignal shape with required fields', () => {
      const klines = makeKlines(ascendingPrices(100, 60, 1));
      const signal = service.generateSignal(klines);

      expect(signal).toHaveProperty('action');
      expect(signal).toHaveProperty('strength');
      expect(signal).toHaveProperty('entryPrice');
      expect(signal).toHaveProperty('stopLoss');
      expect(signal).toHaveProperty('takeProfit');
      expect(signal).toHaveProperty('timeframe');
      expect(signal).toHaveProperty('indicators');
      expect(signal).toHaveProperty('reasoning');
    });

    it('action is one of BUY, SELL, or HOLD', () => {
      const klines = makeKlines(ascendingPrices(100, 60));
      const { action } = service.generateSignal(klines);
      expect(['BUY', 'SELL', 'HOLD']).toContain(action);
    });

    it('strength is 0 when action is HOLD', () => {
      // A flat price series should produce a neutral/HOLD signal
      const klines = makeKlines(new Array(60).fill(100));
      const { action, strength } = service.generateSignal(klines);
      if (action === 'HOLD') {
        expect(strength).toBe(0);
      }
    });

    it('entryPrice equals the last close price', () => {
      const prices = ascendingPrices(100, 60);
      const klines = makeKlines(prices);
      const { entryPrice } = service.generateSignal(klines);
      expect(entryPrice).toBeCloseTo(prices[prices.length - 1]);
    });

    it('reasoning is an array of strings', () => {
      const klines = makeKlines(ascendingPrices(100, 60));
      const { reasoning } = service.generateSignal(klines);
      expect(Array.isArray(reasoning)).toBe(true);
      reasoning.forEach(r => expect(typeof r).toBe('string'));
    });

    it('stopLoss and takeProfit are 0 for HOLD signals', () => {
      const klines = makeKlines(new Array(60).fill(100));
      const { action, stopLoss, takeProfit } = service.generateSignal(klines);
      if (action === 'HOLD') {
        expect(stopLoss).toBe(0);
        expect(takeProfit).toBe(0);
      }
    });

    it('indicators.confidence matches signal strength', () => {
      const klines = makeKlines(ascendingPrices(100, 60));
      const { strength, indicators } = service.generateSignal(klines);
      expect(indicators.confidence).toBe(strength);
    });
  });
});
