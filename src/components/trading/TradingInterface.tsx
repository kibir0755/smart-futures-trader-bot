import React from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Progress } from '@/components/ui/progress';
import { Separator } from '@/components/ui/separator';
import { 
  Bot, 
  Activity, 
  TrendingUp, 
  TrendingDown, 
  DollarSign,
  Target,
  Shield,
  Zap,
  Brain,
  Settings
} from 'lucide-react';
import { useTradingBot } from '@/hooks/useTradingBot';

const TradingInterface = () => {
  const { 
    botStatus, 
    tradingStats, 
    currentSignal, 
    activeTrades,
    accountInfo,
    isConnected,
    isTrading,
    tradingConfig
  } = useTradingBot();

  const formatPrice = (price: number) => {
    return price.toLocaleString('en-US', {
      minimumFractionDigits: 2,
      maximumFractionDigits: 6
    });
  };

  const getStatusColor = () => {
    if (!isConnected) return 'text-muted-foreground';
    if (isTrading) return 'text-success';
    return 'text-warning';
  };

  const getStatusText = () => {
    if (!isConnected) return 'Disconnected';
    if (isTrading) return 'Trading Active';
    return 'Connected - Ready to Trade';
  };

  const getSignalStrengthColor = (strength: number) => {
    if (strength >= 80) return 'text-success';
    if (strength >= 60) return 'text-warning';
    return 'text-muted-foreground';
  };

  return (
    <div className="space-y-6">
      {/* Main Status Card */}
      <Card className="bg-gradient-card border-border shadow-glow">
        <CardHeader>
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="p-3 rounded-lg bg-primary/10">
                <Bot className="h-6 w-6 text-primary" />
              </div>
              <div>
                <CardTitle className="text-xl">AI Trading Bot</CardTitle>
                <CardDescription>Automated Binance Futures Trading</CardDescription>
              </div>
            </div>
            <div className="text-right">
              <div className={`text-lg font-semibold ${getStatusColor()}`}>
                {getStatusText()}
              </div>
              <div className="text-sm text-muted-foreground">
                {botStatus.lastUpdate && `Updated: ${new Date(botStatus.lastUpdate).toLocaleTimeString()}`}
              </div>
            </div>
          </div>
        </CardHeader>
      </Card>

      {/* Quick Stats */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <Card className="bg-gradient-profit/10 border-success/20">
          <CardContent className="p-4">
            <div className="flex items-center gap-3">
              <DollarSign className="h-5 w-5 text-success" />
              <div>
                <div className="text-sm text-muted-foreground">Total P&L</div>
                <div className="text-lg font-bold text-success">
                  ${tradingStats.totalPnl.toFixed(2)}
                </div>
              </div>
            </div>
          </CardContent>
        </Card>

        <Card className="bg-gradient-card border-border">
          <CardContent className="p-4">
            <div className="flex items-center gap-3">
              <Target className="h-5 w-5 text-primary" />
              <div>
                <div className="text-sm text-muted-foreground">Win Rate</div>
                <div className="text-lg font-bold">
                  {tradingStats.winRate.toFixed(1)}%
                </div>
              </div>
            </div>
          </CardContent>
        </Card>

        <Card className="bg-gradient-card border-border">
          <CardContent className="p-4">
            <div className="flex items-center gap-3">
              <Activity className="h-5 w-5 text-info" />
              <div>
                <div className="text-sm text-muted-foreground">Active Trades</div>
                <div className="text-lg font-bold">
                  {activeTrades.length}
                </div>
              </div>
            </div>
          </CardContent>
        </Card>

        <Card className="bg-gradient-card border-border">
          <CardContent className="p-4">
            <div className="flex items-center gap-3">
              <TrendingUp className="h-5 w-5 text-warning" />
              <div>
                <div className="text-sm text-muted-foreground">Total Trades</div>
                <div className="text-lg font-bold">
                  {tradingStats.totalTrades}
                </div>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Current Trading Configuration */}
      {tradingConfig && (
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Settings className="h-5 w-5 text-primary" />
              Current Configuration
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
              <div>
                <div className="text-sm text-muted-foreground">Symbol</div>
                <div className="font-semibold">{tradingConfig.symbol}</div>
              </div>
              <div>
                <div className="text-sm text-muted-foreground">Leverage</div>
                <div className="font-semibold">{tradingConfig.leverage}x</div>
              </div>
              <div>
                <div className="text-sm text-muted-foreground">Position Size</div>
                <div className="font-semibold">{tradingConfig.quantity}</div>
              </div>
              <div>
                <div className="text-sm text-muted-foreground">Timeframe</div>
                <div className="font-semibold">{tradingConfig.timeframe}</div>
              </div>
            </div>
          </CardContent>
        </Card>
      )}

      {/* AI Signal Analysis */}
      {currentSignal && (
        <Card className="bg-gradient-card">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Brain className="h-5 w-5 text-primary" />
              Live AI Analysis
            </CardTitle>
            <CardDescription>
              Real-time market analysis and trading signal strength
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-6">
            {/* Signal Strength */}
            <div>
              <div className="flex items-center justify-between mb-2">
                <span className="text-sm font-medium">Signal Strength</span>
                <span className={`font-bold ${getSignalStrengthColor(currentSignal.strength)}`}>
                  {currentSignal.strength}%
                </span>
              </div>
              <Progress value={currentSignal.strength} className="h-3" />
              <div className="flex justify-between text-xs text-muted-foreground mt-1">
                <span>Weak (0%)</span>
                <span>Strong (100%)</span>
              </div>
            </div>

            {/* Current Signal */}
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-3">
                <div className="flex items-center gap-2">
                  {currentSignal.action === 'BUY' ? (
                    <TrendingUp className="h-5 w-5 text-success" />
                  ) : currentSignal.action === 'SELL' ? (
                    <TrendingDown className="h-5 w-5 text-loss" />
                  ) : (
                    <Activity className="h-5 w-5 text-muted-foreground" />
                  )}
                  <span className="font-semibold">
                    {currentSignal.action}
                  </span>
                </div>
                <Badge 
                  variant={
                    currentSignal.indicators.signal.includes('BUY') ? 'default' :
                    currentSignal.indicators.signal.includes('SELL') ? 'destructive' : 'secondary'
                  }
                >
                  {currentSignal.indicators.signal.replace('_', ' ')}
                </Badge>
              </div>
              <div className="text-right">
                <div className="text-sm text-muted-foreground">Confidence</div>
                <div className="text-lg font-bold">{currentSignal.indicators.confidence}%</div>
              </div>
            </div>

            <Separator />

            {/* Price Levels */}
            <div className="grid grid-cols-3 gap-4 text-center">
              <div className="space-y-1">
                <div className="text-xs text-muted-foreground">ENTRY PRICE</div>
                <div className="font-semibold">${formatPrice(currentSignal.entryPrice)}</div>
              </div>
              <div className="space-y-1">
                <div className="text-xs text-muted-foreground">STOP LOSS</div>
                <div className="font-semibold text-loss">${formatPrice(currentSignal.stopLoss)}</div>
              </div>
              <div className="space-y-1">
                <div className="text-xs text-muted-foreground">TAKE PROFIT</div>
                <div className="font-semibold text-success">${formatPrice(currentSignal.takeProfit)}</div>
              </div>
            </div>

            <Separator />

            {/* Key Indicators */}
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
              <div className="text-center">
                <div className="text-xs text-muted-foreground">RSI</div>
                <div className="font-semibold">{currentSignal.indicators.rsi.toFixed(1)}</div>
              </div>
              <div className="text-center">
                <div className="text-xs text-muted-foreground">TREND</div>
                <Badge 
                  variant="outline" 
                  className={
                    currentSignal.indicators.trend === 'BULLISH' ? 'text-success border-success' :
                    currentSignal.indicators.trend === 'BEARISH' ? 'text-loss border-loss' :
                    'text-muted-foreground'
                  }
                >
                  {currentSignal.indicators.trend}
                </Badge>
              </div>
              <div className="text-center">
                <div className="text-xs text-muted-foreground">SUPPORT</div>
                <div className="font-semibold text-success">${formatPrice(currentSignal.indicators.support)}</div>
              </div>
              <div className="text-center">
                <div className="text-xs text-muted-foreground">RESISTANCE</div>
                <div className="font-semibold text-loss">${formatPrice(currentSignal.indicators.resistance)}</div>
              </div>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Account Information */}
      {accountInfo && (
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Shield className="h-5 w-5 text-primary" />
              Account Overview
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-2 md:grid-cols-3 gap-4">
              <div>
                <div className="text-sm text-muted-foreground">Total Balance</div>
                <div className="text-lg font-semibold">
                  ${parseFloat(accountInfo.totalWalletBalance || '0').toFixed(2)}
                </div>
              </div>
              <div>
                <div className="text-sm text-muted-foreground">Available Balance</div>
                <div className="text-lg font-semibold">
                  ${parseFloat(accountInfo.availableBalance || '0').toFixed(2)}
                </div>
              </div>
              <div>
                <div className="text-sm text-muted-foreground">Unrealized PnL</div>
                <div className={`text-lg font-semibold ${
                  parseFloat(accountInfo.totalUnrealizedProfit || '0') >= 0 ? 'text-success' : 'text-loss'
                }`}>
                  ${parseFloat(accountInfo.totalUnrealizedProfit || '0').toFixed(2)}
                </div>
              </div>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Features List */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Zap className="h-5 w-5 text-primary" />
            Bot Features
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-sm">
            <div className="space-y-2">
              <div className="flex items-center gap-2">
                <div className="w-2 h-2 bg-success rounded-full" />
                <span>Real-time Technical Analysis</span>
              </div>
              <div className="flex items-center gap-2">
                <div className="w-2 h-2 bg-success rounded-full" />
                <span>Automated Trade Execution</span>
              </div>
              <div className="flex items-center gap-2">
                <div className="w-2 h-2 bg-success rounded-full" />
                <span>DCA Strategy Implementation</span>
              </div>
              <div className="flex items-center gap-2">
                <div className="w-2 h-2 bg-success rounded-full" />
                <span>Risk Management & Stop Loss</span>
              </div>
            </div>
            <div className="space-y-2">
              <div className="flex items-center gap-2">
                <div className="w-2 h-2 bg-success rounded-full" />
                <span>Telegram Trade Notifications</span>
              </div>
              <div className="flex items-center gap-2">
                <div className="w-2 h-2 bg-success rounded-full" />
                <span>Multi-timeframe Analysis</span>
              </div>
              <div className="flex items-center gap-2">
                <div className="w-2 h-2 bg-success rounded-full" />
                <span>Advanced Indicators (RSI, MACD, EMA)</span>
              </div>
              <div className="flex items-center gap-2">
                <div className="w-2 h-2 bg-success rounded-full" />
                <span>Support & Resistance Detection</span>
              </div>
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  );
};

export default TradingInterface;