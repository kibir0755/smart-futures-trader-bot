import { KlineData } from './binanceService';

export interface TechnicalIndicators {
  rsi: number;
  macd: {
    macd: number;
    signal: number;
    histogram: number;
  };
  bollingerBands: {
    upper: number;
    middle: number;
    lower: number;
  };
  ema: {
    ema9: number;
    ema21: number;
    ema50: number;
  };
  support: number;
  resistance: number;
  trend: 'BULLISH' | 'BEARISH' | 'NEUTRAL';
  signal: 'STRONG_BUY' | 'BUY' | 'NEUTRAL' | 'SELL' | 'STRONG_SELL';
  confidence: number;
}

export interface TradingSignal {
  action: 'BUY' | 'SELL' | 'HOLD';
  strength: number; // 0-100
  entryPrice: number;
  stopLoss: number;
  takeProfit: number;
  timeframe: string;
  indicators: TechnicalIndicators;
  reasoning: string[];
}

export class TechnicalAnalysisService {
  // RSI Calculation
  calculateRSI(prices: number[], period: number = 14): number {
    if (prices.length < period + 1) return 50;

    let gains = 0;
    let losses = 0;

    for (let i = 1; i <= period; i++) {
      const change = prices[i] - prices[i - 1];
      if (change > 0) gains += change;
      else losses -= change;
    }

    let avgGain = gains / period;
    let avgLoss = losses / period;

    for (let i = period + 1; i < prices.length; i++) {
      const change = prices[i] - prices[i - 1];
      const gain = change > 0 ? change : 0;
      const loss = change < 0 ? -change : 0;

      avgGain = ((avgGain * (period - 1)) + gain) / period;
      avgLoss = ((avgLoss * (period - 1)) + loss) / period;
    }

    if (avgLoss === 0) return 100;
    const rs = avgGain / avgLoss;
    return 100 - (100 / (1 + rs));
  }

  // EMA Calculation
  calculateEMA(prices: number[], period: number): number {
    if (prices.length < period) return prices[prices.length - 1];

    const k = 2 / (period + 1);
    let ema = prices[0];

    for (let i = 1; i < prices.length; i++) {
      ema = (prices[i] * k) + (ema * (1 - k));
    }

    return ema;
  }

  // MACD Calculation
  calculateMACD(prices: number[]): { macd: number; signal: number; histogram: number } {
    const ema12 = this.calculateEMA(prices, 12);
    const ema26 = this.calculateEMA(prices, 26);
    const macd = ema12 - ema26;

    // Signal line is 9-period EMA of MACD
    const macdValues = [];
    for (let i = 26; i <= prices.length; i++) {
      const slice = prices.slice(0, i);
      const ema12Slice = this.calculateEMA(slice, 12);
      const ema26Slice = this.calculateEMA(slice, 26);
      macdValues.push(ema12Slice - ema26Slice);
    }

    const signal = this.calculateEMA(macdValues, 9);
    const histogram = macd - signal;

    return { macd, signal, histogram };
  }

  // Bollinger Bands
  calculateBollingerBands(prices: number[], period: number = 20, stdDev: number = 2) {
    const sma = prices.slice(-period).reduce((a, b) => a + b) / period;
    const squaredDiffs = prices.slice(-period).map(price => Math.pow(price - sma, 2));
    const variance = squaredDiffs.reduce((a, b) => a + b) / period;
    const standardDeviation = Math.sqrt(variance);

    return {
      upper: sma + (standardDeviation * stdDev),
      middle: sma,
      lower: sma - (standardDeviation * stdDev)
    };
  }

  // Support and Resistance
  findSupportResistance(klines: KlineData[]): { support: number; resistance: number } {
    const highs = klines.map(k => parseFloat(k.high));
    const lows = klines.map(k => parseFloat(k.low));

    // Simple approach: find recent significant levels
    const sortedHighs = [...highs].sort((a, b) => b - a);
    const sortedLows = [...lows].sort((a, b) => a - b);

    const resistance = sortedHighs[Math.floor(sortedHighs.length * 0.1)]; // Top 10%
    const support = sortedLows[Math.floor(sortedLows.length * 0.1)]; // Bottom 10%

    return { support, resistance };
  }

  // Trend Analysis
  analyzeTrend(ema9: number, ema21: number, ema50: number, currentPrice: number): 'BULLISH' | 'BEARISH' | 'NEUTRAL' {
    if (ema9 > ema21 && ema21 > ema50 && currentPrice > ema9) {
      return 'BULLISH';
    } else if (ema9 < ema21 && ema21 < ema50 && currentPrice < ema9) {
      return 'BEARISH';
    }
    return 'NEUTRAL';
  }

  // Generate Trading Signal
  generateSignal(klines: KlineData[]): TradingSignal {
    const closePrices = klines.map(k => parseFloat(k.close));
    const currentPrice = closePrices[closePrices.length - 1];

    // Calculate indicators
    const rsi = this.calculateRSI(closePrices);
    const macd = this.calculateMACD(closePrices);
    const bollingerBands = this.calculateBollingerBands(closePrices);
    const ema9 = this.calculateEMA(closePrices, 9);
    const ema21 = this.calculateEMA(closePrices, 21);
    const ema50 = this.calculateEMA(closePrices, 50);
    const { support, resistance } = this.findSupportResistance(klines);
    const trend = this.analyzeTrend(ema9, ema21, ema50, currentPrice);

    const indicators: TechnicalIndicators = {
      rsi,
      macd,
      bollingerBands,
      ema: { ema9, ema21, ema50 },
      support,
      resistance,
      trend,
      signal: 'NEUTRAL',
      confidence: 0
    };

    // Signal generation logic
    const signals = [];
    const reasoning = [];

    // RSI signals
    if (rsi < 30) {
      signals.push({ type: 'BUY', strength: 30 });
      reasoning.push('RSI oversold (< 30)');
    } else if (rsi > 70) {
      signals.push({ type: 'SELL', strength: 30 });
      reasoning.push('RSI overbought (> 70)');
    }

    // MACD signals
    if (macd.macd > macd.signal && macd.histogram > 0) {
      signals.push({ type: 'BUY', strength: 25 });
      reasoning.push('MACD bullish crossover');
    } else if (macd.macd < macd.signal && macd.histogram < 0) {
      signals.push({ type: 'SELL', strength: 25 });
      reasoning.push('MACD bearish crossover');
    }

    // Bollinger Bands signals
    if (currentPrice < bollingerBands.lower) {
      signals.push({ type: 'BUY', strength: 20 });
      reasoning.push('Price below lower Bollinger Band');
    } else if (currentPrice > bollingerBands.upper) {
      signals.push({ type: 'SELL', strength: 20 });
      reasoning.push('Price above upper Bollinger Band');
    }

    // EMA trend signals
    if (trend === 'BULLISH') {
      signals.push({ type: 'BUY', strength: 25 });
      reasoning.push('Bullish EMA alignment');
    } else if (trend === 'BEARISH') {
      signals.push({ type: 'SELL', strength: 25 });
      reasoning.push('Bearish EMA alignment');
    }

    // Calculate final signal
    let buyStrength = signals.filter(s => s.type === 'BUY').reduce((sum, s) => sum + s.strength, 0);
    let sellStrength = signals.filter(s => s.type === 'SELL').reduce((sum, s) => sum + s.strength, 0);

    let action: 'BUY' | 'SELL' | 'HOLD' = 'HOLD';
    let strength = 0;
    let signal: typeof indicators.signal = 'NEUTRAL';

    if (buyStrength > sellStrength && buyStrength > 50) {
      action = 'BUY';
      strength = buyStrength;
      signal = buyStrength > 80 ? 'STRONG_BUY' : 'BUY';
    } else if (sellStrength > buyStrength && sellStrength > 50) {
      action = 'SELL';
      strength = sellStrength;
      signal = sellStrength > 80 ? 'STRONG_SELL' : 'SELL';
    }

    indicators.signal = signal;
    indicators.confidence = strength;

    // Calculate entry, stop loss, and take profit
    const volatility = this.calculateVolatility(closePrices);
    let entryPrice = currentPrice;
    let stopLoss = 0;
    let takeProfit = 0;

    if (action === 'BUY') {
      stopLoss = Math.max(support, currentPrice * (1 - volatility * 1.5));
      takeProfit = Math.min(resistance, currentPrice * (1 + volatility * 2));
    } else if (action === 'SELL') {
      stopLoss = Math.min(resistance, currentPrice * (1 + volatility * 1.5));
      takeProfit = Math.max(support, currentPrice * (1 - volatility * 2));
    }

    return {
      action,
      strength,
      entryPrice,
      stopLoss,
      takeProfit,
      timeframe: '1h',
      indicators,
      reasoning
    };
  }

  private calculateVolatility(prices: number[], period: number = 20): number {
    if (prices.length < period) return 0.02; // Default 2%

    const returns = [];
    for (let i = 1; i < prices.length; i++) {
      returns.push((prices[i] - prices[i - 1]) / prices[i - 1]);
    }

    const avgReturn = returns.reduce((a, b) => a + b) / returns.length;
    const squaredDiffs = returns.map(r => Math.pow(r - avgReturn, 2));
    const variance = squaredDiffs.reduce((a, b) => a + b) / squaredDiffs.length;
    
    return Math.sqrt(variance);
  }

  // DCA Strategy
  calculateDCALevels(basePrice: number, totalInvestment: number, levels: number = 5): number[] {
    const dcaLevels = [];
    const priceDecrement = 0.02; // 2% decrease per level

    for (let i = 0; i < levels; i++) {
      const price = basePrice * (1 - (priceDecrement * i));
      dcaLevels.push(price);
    }

    return dcaLevels;
  }
}

export const technicalAnalysisService = new TechnicalAnalysisService();