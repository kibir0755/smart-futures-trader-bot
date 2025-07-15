import React, { useState, useEffect } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Progress } from '@/components/ui/progress';
import { Separator } from '@/components/ui/separator';
import { 
  TrendingUp, 
  TrendingDown, 
  Activity, 
  Target, 
  Shield,
  RefreshCw,
  BarChart3,
  Brain
} from 'lucide-react';
import { useTradingBot } from '@/hooks/useTradingBot';
import { technicalAnalysisService } from '@/services/technicalAnalysis';

const MarketAnalysis = () => {
  const { currentSignal, getMarketData, getCurrentPrice, tradingConfig } = useTradingBot();
  const [selectedSymbol, setSelectedSymbol] = useState('BTCUSDT');
  const [selectedTimeframe, setSelectedTimeframe] = useState('1h');
  const [currentPrice, setCurrentPrice] = useState<number>(0);
  const [isLoading, setIsLoading] = useState(false);
  const [lastUpdate, setLastUpdate] = useState<string>('');

  const symbols = ['BTCUSDT', 'ETHUSDT', 'ADAUSDT', 'SOLUSDT', 'XRPUSDT', 'BNBUSDT'];
  const timeframes = [
    { value: '15m', label: '15 Minutes' },
    { value: '1h', label: '1 Hour' },
    { value: '4h', label: '4 Hours' },
    { value: '1d', label: '1 Day' }
  ];

  const refreshAnalysis = async () => {
    setIsLoading(true);
    try {
      const price = await getCurrentPrice(selectedSymbol);
      setCurrentPrice(price);
      setLastUpdate(new Date().toLocaleString());
    } catch (error) {
      console.error('Error refreshing analysis:', error);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    refreshAnalysis();
    const interval = setInterval(refreshAnalysis, 30000); // Refresh every 30 seconds
    return () => clearInterval(interval);
  }, [selectedSymbol, selectedTimeframe]);

  const getSignalColor = (signal: string) => {
    switch (signal) {
      case 'STRONG_BUY': return 'text-success';
      case 'BUY': return 'text-success';
      case 'STRONG_SELL': return 'text-loss';
      case 'SELL': return 'text-loss';
      default: return 'text-muted-foreground';
    }
  };

  const getSignalBadgeVariant = (signal: string) => {
    switch (signal) {
      case 'STRONG_BUY':
      case 'BUY':
        return 'default' as const;
      case 'STRONG_SELL':
      case 'SELL':
        return 'destructive' as const;
      default:
        return 'secondary' as const;
    }
  };

  const getTrendColor = (trend: string) => {
    switch (trend) {
      case 'BULLISH': return 'text-success';
      case 'BEARISH': return 'text-loss';
      default: return 'text-muted-foreground';
    }
  };

  const getRSIColor = (rsi: number) => {
    if (rsi > 70) return 'text-loss';
    if (rsi < 30) return 'text-success';
    return 'text-muted-foreground';
  };

  const formatPrice = (price: number) => {
    return price.toLocaleString('en-US', {
      minimumFractionDigits: 2,
      maximumFractionDigits: 6
    });
  };

  const formatPercentage = (value: number) => {
    return `${value > 0 ? '+' : ''}${value.toFixed(2)}%`;
  };

  return (
    <div className="space-y-6">
      {/* Controls */}
      <Card>
        <CardHeader>
          <div className="flex items-center justify-between">
            <div>
              <CardTitle className="flex items-center gap-2">
                <BarChart3 className="h-5 w-5 text-primary" />
                Market Analysis
              </CardTitle>
              <CardDescription>Real-time technical analysis and trading signals</CardDescription>
            </div>
            <Button 
              onClick={refreshAnalysis} 
              disabled={isLoading}
              size="sm"
              variant="outline"
            >
              <RefreshCw className={`h-4 w-4 ${isLoading ? 'animate-spin' : ''}`} />
            </Button>
          </div>
        </CardHeader>
        <CardContent>
          <div className="flex gap-4">
            <div className="flex-1">
              <Select value={selectedSymbol} onValueChange={setSelectedSymbol}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {symbols.map(symbol => (
                    <SelectItem key={symbol} value={symbol}>
                      {symbol}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="flex-1">
              <Select value={selectedTimeframe} onValueChange={setSelectedTimeframe}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {timeframes.map(tf => (
                    <SelectItem key={tf.value} value={tf.value}>
                      {tf.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>
          {lastUpdate && (
            <p className="text-sm text-muted-foreground mt-2">
              Last updated: {lastUpdate}
            </p>
          )}
        </CardContent>
      </Card>

      {/* Current Price */}
      <Card className="bg-gradient-card">
        <CardHeader>
          <CardTitle className="text-lg">{selectedSymbol}</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="text-3xl font-bold text-foreground">
            ${formatPrice(currentPrice)}
          </div>
        </CardContent>
      </Card>

      {/* Trading Signal */}
      {currentSignal && (
        <Card className="bg-gradient-card">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Brain className="h-5 w-5 text-primary" />
              AI Trading Signal
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-3">
                <Badge 
                  variant={getSignalBadgeVariant(currentSignal.indicators.signal)}
                  className="text-sm px-3 py-1"
                >
                  {currentSignal.indicators.signal.replace('_', ' ')}
                </Badge>
                <div className="flex items-center gap-2">
                  {currentSignal.action === 'BUY' ? (
                    <TrendingUp className="h-4 w-4 text-success" />
                  ) : currentSignal.action === 'SELL' ? (
                    <TrendingDown className="h-4 w-4 text-loss" />
                  ) : (
                    <Activity className="h-4 w-4 text-muted-foreground" />
                  )}
                  <span className={getSignalColor(currentSignal.indicators.signal)}>
                    {currentSignal.action}
                  </span>
                </div>
              </div>
              <div className="text-right">
                <div className="text-sm text-muted-foreground">Confidence</div>
                <div className="text-lg font-semibold">{currentSignal.strength}%</div>
              </div>
            </div>

            <Progress 
              value={currentSignal.strength} 
              className="h-2"
            />

            <div className="grid grid-cols-3 gap-4 text-sm">
              <div className="text-center">
                <div className="text-muted-foreground">Entry</div>
                <div className="font-semibold">${formatPrice(currentSignal.entryPrice)}</div>
              </div>
              <div className="text-center">
                <div className="text-muted-foreground">Stop Loss</div>
                <div className="font-semibold text-loss">${formatPrice(currentSignal.stopLoss)}</div>
              </div>
              <div className="text-center">
                <div className="text-muted-foreground">Take Profit</div>
                <div className="font-semibold text-success">${formatPrice(currentSignal.takeProfit)}</div>
              </div>
            </div>

            {currentSignal.reasoning.length > 0 && (
              <div className="space-y-2">
                <div className="text-sm font-medium">Analysis Reasoning:</div>
                <ul className="text-sm text-muted-foreground space-y-1">
                  {currentSignal.reasoning.map((reason, index) => (
                    <li key={index} className="flex items-center gap-2">
                      <div className="w-1 h-1 bg-primary rounded-full" />
                      {reason}
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </CardContent>
        </Card>
      )}

      {/* Technical Indicators */}
      {currentSignal && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {/* RSI */}
          <Card>
            <CardHeader>
              <CardTitle className="text-base">RSI (Relative Strength Index)</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="flex items-center justify-between mb-2">
                <span className="text-sm text-muted-foreground">Value</span>
                <span className={`font-semibold ${getRSIColor(currentSignal.indicators.rsi)}`}>
                  {currentSignal.indicators.rsi.toFixed(2)}
                </span>
              </div>
              <Progress 
                value={currentSignal.indicators.rsi} 
                className="h-2"
              />
              <div className="flex justify-between text-xs text-muted-foreground mt-1">
                <span>Oversold (30)</span>
                <span>Neutral (50)</span>
                <span>Overbought (70)</span>
              </div>
            </CardContent>
          </Card>

          {/* MACD */}
          <Card>
            <CardHeader>
              <CardTitle className="text-base">MACD</CardTitle>
            </CardHeader>
            <CardContent className="space-y-2">
              <div className="flex justify-between">
                <span className="text-sm text-muted-foreground">MACD</span>
                <span className="font-semibold">
                  {currentSignal.indicators.macd.macd.toFixed(4)}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-sm text-muted-foreground">Signal</span>
                <span className="font-semibold">
                  {currentSignal.indicators.macd.signal.toFixed(4)}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-sm text-muted-foreground">Histogram</span>
                <span className={`font-semibold ${
                  currentSignal.indicators.macd.histogram > 0 ? 'text-success' : 'text-loss'
                }`}>
                  {currentSignal.indicators.macd.histogram.toFixed(4)}
                </span>
              </div>
            </CardContent>
          </Card>

          {/* Bollinger Bands */}
          <Card>
            <CardHeader>
              <CardTitle className="text-base">Bollinger Bands</CardTitle>
            </CardHeader>
            <CardContent className="space-y-2">
              <div className="flex justify-between">
                <span className="text-sm text-muted-foreground">Upper</span>
                <span className="font-semibold">
                  ${formatPrice(currentSignal.indicators.bollingerBands.upper)}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-sm text-muted-foreground">Middle</span>
                <span className="font-semibold">
                  ${formatPrice(currentSignal.indicators.bollingerBands.middle)}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-sm text-muted-foreground">Lower</span>
                <span className="font-semibold">
                  ${formatPrice(currentSignal.indicators.bollingerBands.lower)}
                </span>
              </div>
            </CardContent>
          </Card>

          {/* EMAs */}
          <Card>
            <CardHeader>
              <CardTitle className="text-base">Moving Averages</CardTitle>
            </CardHeader>
            <CardContent className="space-y-2">
              <div className="flex justify-between">
                <span className="text-sm text-muted-foreground">EMA 9</span>
                <span className="font-semibold">
                  ${formatPrice(currentSignal.indicators.ema.ema9)}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-sm text-muted-foreground">EMA 21</span>
                <span className="font-semibold">
                  ${formatPrice(currentSignal.indicators.ema.ema21)}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-sm text-muted-foreground">EMA 50</span>
                <span className="font-semibold">
                  ${formatPrice(currentSignal.indicators.ema.ema50)}
                </span>
              </div>
              <Separator className="my-2" />
              <div className="flex justify-between">
                <span className="text-sm text-muted-foreground">Trend</span>
                <Badge 
                  variant="outline" 
                  className={getTrendColor(currentSignal.indicators.trend)}
                >
                  {currentSignal.indicators.trend}
                </Badge>
              </div>
            </CardContent>
          </Card>
        </div>
      )}

      {/* Support & Resistance */}
      {currentSignal && (
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Target className="h-4 w-4" />
              Support & Resistance Levels
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-2 gap-4">
              <div className="text-center">
                <div className="text-sm text-muted-foreground mb-1">Support</div>
                <div className="text-lg font-semibold text-success">
                  ${formatPrice(currentSignal.indicators.support)}
                </div>
              </div>
              <div className="text-center">
                <div className="text-sm text-muted-foreground mb-1">Resistance</div>
                <div className="text-lg font-semibold text-loss">
                  ${formatPrice(currentSignal.indicators.resistance)}
                </div>
              </div>
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  );
};

export default MarketAnalysis;