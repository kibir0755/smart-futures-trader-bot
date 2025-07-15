import React, { useState } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Badge } from '@/components/ui/badge';
import { Separator } from '@/components/ui/separator';
import { Settings, Key, MessageSquare, TrendingUp, AlertCircle, CheckCircle } from 'lucide-react';
import { useTradingBot } from '@/hooks/useTradingBot';
import { BinanceCredentials } from '@/services/binanceService';
import { TelegramConfig } from '@/services/telegramService';
import { TradingConfig } from '@/services/tradingService';
import { useToast } from '@/hooks/use-toast';

const TradingDashboard = () => {
  const { 
    botStatus, 
    credentials,
    telegramConfig,
    tradingConfig,
    initializeBinance,
    initializeTelegram,
    setupTrading,
    startTrading,
    stopTrading,
    isConnected,
    isTrading,
    hasError
  } = useTradingBot();

  const { toast } = useToast();

  const [binanceForm, setBinanceForm] = useState({
    apiKey: '',
    secretKey: ''
  });

  const [telegramForm, setTelegramForm] = useState({
    botToken: '',
    chatId: ''
  });

  const [tradingForm, setTradingForm] = useState({
    symbol: 'BTCUSDT',
    leverage: 10,
    quantity: 0.01,
    timeframe: '1h',
    dcaLevels: 3,
    riskPercentage: 2,
    takeProfitPercentage: 4,
    stopLossPercentage: 2,
    minSignalStrength: 70
  });

  const handleBinanceSetup = async () => {
    if (!binanceForm.apiKey || !binanceForm.secretKey) {
      toast({
        title: "Missing Credentials",
        description: "Please enter both API key and secret key",
        variant: "destructive"
      });
      return;
    }

    const success = await initializeBinance(binanceForm as BinanceCredentials);
    if (success) {
      toast({
        title: "Binance Connected",
        description: "Successfully connected to Binance Futures",
        variant: "default"
      });
    }
  };

  const handleTelegramSetup = async () => {
    if (!telegramForm.botToken || !telegramForm.chatId) {
      toast({
        title: "Missing Telegram Config",
        description: "Please enter both bot token and chat ID",
        variant: "destructive"
      });
      return;
    }

    const success = await initializeTelegram(telegramForm as TelegramConfig);
    if (success) {
      toast({
        title: "Telegram Connected",
        description: "Successfully connected to Telegram bot",
        variant: "default"
      });
    }
  };

  const handleTradingSetup = () => {
    setupTrading(tradingForm as TradingConfig);
    toast({
      title: "Trading Configured",
      description: "Trading parameters have been set",
      variant: "default"
    });
  };

  const handleStartTrading = async () => {
    const success = await startTrading();
    if (success) {
      toast({
        title: "Trading Started",
        description: "AI trading bot is now active",
        variant: "default"
      });
    }
  };

  const handleStopTrading = () => {
    stopTrading();
    toast({
      title: "Trading Stopped",
      description: "Trading bot has been stopped",
      variant: "default"
    });
  };

  const StatusIndicator = ({ isActive, label }: { isActive: boolean; label: string }) => (
    <div className="flex items-center gap-2">
      {isActive ? (
        <CheckCircle className="h-4 w-4 text-success" />
      ) : (
        <AlertCircle className="h-4 w-4 text-muted-foreground" />
      )}
      <span className="text-sm">{label}</span>
      <Badge variant={isActive ? "default" : "secondary"}>
        {isActive ? "Connected" : "Not Connected"}
      </Badge>
    </div>
  );

  return (
    <div className="space-y-6">
      {/* Status Overview */}
      <Card className="bg-gradient-card border-border">
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <TrendingUp className="h-5 w-5 text-primary" />
            Trading Bot Status
          </CardTitle>
          <CardDescription>Current status and connections</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <StatusIndicator isActive={isConnected} label="Binance API" />
            <StatusIndicator isActive={!!telegramConfig} label="Telegram Bot" />
            <StatusIndicator isActive={!!tradingConfig} label="Trading Config" />
          </div>
          
          {hasError && (
            <div className="bg-destructive/10 border border-destructive/20 rounded-lg p-3">
              <p className="text-destructive text-sm">{botStatus.error}</p>
            </div>
          )}

          <div className="flex gap-3">
            <Button
              onClick={handleStartTrading}
              disabled={!isConnected || !tradingConfig || isTrading}
              className="bg-gradient-profit text-profit-foreground hover:shadow-profit"
            >
              Start Trading
            </Button>
            <Button
              onClick={handleStopTrading}
              disabled={!isTrading}
              variant="outline"
              className="border-loss text-loss hover:bg-loss/10"
            >
              Stop Trading
            </Button>
          </div>
        </CardContent>
      </Card>

      {/* Configuration Tabs */}
      <Tabs defaultValue="binance" className="space-y-4">
        <TabsList className="grid w-full grid-cols-3">
          <TabsTrigger value="binance" className="flex items-center gap-2">
            <Key className="h-4 w-4" />
            Binance API
          </TabsTrigger>
          <TabsTrigger value="telegram" className="flex items-center gap-2">
            <MessageSquare className="h-4 w-4" />
            Telegram
          </TabsTrigger>
          <TabsTrigger value="trading" className="flex items-center gap-2">
            <Settings className="h-4 w-4" />
            Trading
          </TabsTrigger>
        </TabsList>

        <TabsContent value="binance">
          <Card>
            <CardHeader>
              <CardTitle>Binance Futures API Configuration</CardTitle>
              <CardDescription>
                Configure your Binance Futures API credentials for automated trading
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="space-y-2">
                <Label htmlFor="apiKey">API Key</Label>
                <Input
                  id="apiKey"
                  type="password"
                  placeholder="Enter your Binance API key"
                  value={binanceForm.apiKey}
                  onChange={(e) => setBinanceForm(prev => ({ ...prev, apiKey: e.target.value }))}
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="secretKey">Secret Key</Label>
                <Input
                  id="secretKey"
                  type="password"
                  placeholder="Enter your Binance secret key"
                  value={binanceForm.secretKey}
                  onChange={(e) => setBinanceForm(prev => ({ ...prev, secretKey: e.target.value }))}
                />
              </div>
              <Button onClick={handleBinanceSetup} className="w-full">
                Connect to Binance
              </Button>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="telegram">
          <Card>
            <CardHeader>
              <CardTitle>Telegram Bot Configuration</CardTitle>
              <CardDescription>
                Setup Telegram notifications for trade alerts and reports
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="space-y-2">
                <Label htmlFor="botToken">Bot Token</Label>
                <Input
                  id="botToken"
                  type="password"
                  placeholder="Enter your Telegram bot token"
                  value={telegramForm.botToken}
                  onChange={(e) => setTelegramForm(prev => ({ ...prev, botToken: e.target.value }))}
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="chatId">Chat ID</Label>
                <Input
                  id="chatId"
                  placeholder="Enter your Telegram chat ID"
                  value={telegramForm.chatId}
                  onChange={(e) => setTelegramForm(prev => ({ ...prev, chatId: e.target.value }))}
                />
              </div>
              <Button onClick={handleTelegramSetup} className="w-full">
                Connect Telegram
              </Button>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="trading">
          <Card>
            <CardHeader>
              <CardTitle>Trading Parameters</CardTitle>
              <CardDescription>
                Configure your trading strategy and risk management settings
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-6">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label htmlFor="symbol">Trading Pair</Label>
                  <Select 
                    value={tradingForm.symbol} 
                    onValueChange={(value) => setTradingForm(prev => ({ ...prev, symbol: value }))}
                  >
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="BTCUSDT">BTC/USDT</SelectItem>
                      <SelectItem value="ETHUSDT">ETH/USDT</SelectItem>
                      <SelectItem value="ADAUSDT">ADA/USDT</SelectItem>
                      <SelectItem value="SOLUSDT">SOL/USDT</SelectItem>
                      <SelectItem value="XRPUSDT">XRP/USDT</SelectItem>
                    </SelectContent>
                  </Select>
                </div>

                <div className="space-y-2">
                  <Label htmlFor="timeframe">Timeframe</Label>
                  <Select 
                    value={tradingForm.timeframe} 
                    onValueChange={(value) => setTradingForm(prev => ({ ...prev, timeframe: value }))}
                  >
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="15m">15 Minutes</SelectItem>
                      <SelectItem value="1h">1 Hour</SelectItem>
                      <SelectItem value="4h">4 Hours</SelectItem>
                      <SelectItem value="1d">1 Day</SelectItem>
                    </SelectContent>
                  </Select>
                </div>

                <div className="space-y-2">
                  <Label htmlFor="leverage">Leverage (1-125x)</Label>
                  <Input
                    id="leverage"
                    type="number"
                    min="1"
                    max="125"
                    value={tradingForm.leverage}
                    onChange={(e) => setTradingForm(prev => ({ ...prev, leverage: parseInt(e.target.value) || 1 }))}
                  />
                </div>

                <div className="space-y-2">
                  <Label htmlFor="quantity">Position Size</Label>
                  <Input
                    id="quantity"
                    type="number"
                    step="0.001"
                    min="0.001"
                    value={tradingForm.quantity}
                    onChange={(e) => setTradingForm(prev => ({ ...prev, quantity: parseFloat(e.target.value) || 0.001 }))}
                  />
                </div>

                <div className="space-y-2">
                  <Label htmlFor="minSignalStrength">Min Signal Strength (%)</Label>
                  <Input
                    id="minSignalStrength"
                    type="number"
                    min="50"
                    max="100"
                    value={tradingForm.minSignalStrength}
                    onChange={(e) => setTradingForm(prev => ({ ...prev, minSignalStrength: parseInt(e.target.value) || 70 }))}
                  />
                </div>

                <div className="space-y-2">
                  <Label htmlFor="dcaLevels">DCA Levels</Label>
                  <Input
                    id="dcaLevels"
                    type="number"
                    min="1"
                    max="10"
                    value={tradingForm.dcaLevels}
                    onChange={(e) => setTradingForm(prev => ({ ...prev, dcaLevels: parseInt(e.target.value) || 3 }))}
                  />
                </div>
              </div>

              <Separator />

              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <div className="space-y-2">
                  <Label htmlFor="takeProfitPercentage">Take Profit (%)</Label>
                  <Input
                    id="takeProfitPercentage"
                    type="number"
                    step="0.1"
                    min="0.1"
                    value={tradingForm.takeProfitPercentage}
                    onChange={(e) => setTradingForm(prev => ({ ...prev, takeProfitPercentage: parseFloat(e.target.value) || 4 }))}
                  />
                </div>

                <div className="space-y-2">
                  <Label htmlFor="stopLossPercentage">Stop Loss (%)</Label>
                  <Input
                    id="stopLossPercentage"
                    type="number"
                    step="0.1"
                    min="0.1"
                    value={tradingForm.stopLossPercentage}
                    onChange={(e) => setTradingForm(prev => ({ ...prev, stopLossPercentage: parseFloat(e.target.value) || 2 }))}
                  />
                </div>

                <div className="space-y-2">
                  <Label htmlFor="riskPercentage">Risk per Trade (%)</Label>
                  <Input
                    id="riskPercentage"
                    type="number"
                    step="0.1"
                    min="0.1"
                    max="10"
                    value={tradingForm.riskPercentage}
                    onChange={(e) => setTradingForm(prev => ({ ...prev, riskPercentage: parseFloat(e.target.value) || 2 }))}
                  />
                </div>
              </div>

              <Button onClick={handleTradingSetup} className="w-full">
                Save Trading Configuration
              </Button>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  );
};

export default TradingDashboard;