import React, { useState } from 'react';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Bot, BarChart3, History, Settings, TrendingUp } from 'lucide-react';
import TradingDashboard from '@/components/trading/TradingDashboard';
import TradingInterface from '@/components/trading/TradingInterface';
import MarketAnalysis from '@/components/trading/MarketAnalysis';
import TradeHistory from '@/components/trading/TradeHistory';
import { useTradingBot } from '@/hooks/useTradingBot';

const Index = () => {
  const { isConnected, isTrading } = useTradingBot();

  return (
    <div className="min-h-screen bg-background">
      {/* Header */}
      <div className="border-b border-border bg-card">
        <div className="container mx-auto px-4 py-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-4">
              <div className="flex items-center gap-3">
                <div className="p-2 rounded-lg bg-primary/10">
                  <Bot className="h-6 w-6 text-primary" />
                </div>
                <div>
                  <h1 className="text-2xl font-bold">Smart Futures Trader Bot</h1>
                  <p className="text-sm text-muted-foreground">
                    AI-Powered Binance Futures Trading with DCA Strategy
                  </p>
                </div>
              </div>
            </div>
            <div className="flex items-center gap-3">
              <Badge variant={isConnected ? "default" : "secondary"}>
                {isConnected ? "Connected" : "Disconnected"}
              </Badge>
              <Badge variant={isTrading ? "default" : "outline"}>
                {isTrading ? "Trading Active" : "Standby"}
              </Badge>
            </div>
          </div>
        </div>
      </div>

      {/* Main Content */}
      <div className="container mx-auto px-4 py-8">
        <Tabs defaultValue="dashboard" className="space-y-6">
          <TabsList className="grid w-full grid-cols-4 lg:w-auto lg:grid-cols-4">
            <TabsTrigger value="dashboard" className="flex items-center gap-2">
              <Bot className="h-4 w-4" />
              <span className="hidden sm:inline">Dashboard</span>
            </TabsTrigger>
            <TabsTrigger value="analysis" className="flex items-center gap-2">
              <BarChart3 className="h-4 w-4" />
              <span className="hidden sm:inline">Analysis</span>
            </TabsTrigger>
            <TabsTrigger value="history" className="flex items-center gap-2">
              <History className="h-4 w-4" />
              <span className="hidden sm:inline">History</span>
            </TabsTrigger>
            <TabsTrigger value="settings" className="flex items-center gap-2">
              <Settings className="h-4 w-4" />
              <span className="hidden sm:inline">Settings</span>
            </TabsTrigger>
          </TabsList>

          <TabsContent value="dashboard" className="space-y-6">
            <TradingInterface />
          </TabsContent>

          <TabsContent value="analysis" className="space-y-6">
            <MarketAnalysis />
          </TabsContent>

          <TabsContent value="history" className="space-y-6">
            <TradeHistory />
          </TabsContent>

          <TabsContent value="settings" className="space-y-6">
            <TradingDashboard />
          </TabsContent>
        </Tabs>
      </div>

      {/* Footer */}
      <div className="border-t border-border bg-card/50 mt-16">
        <div className="container mx-auto px-4 py-6">
          <div className="flex items-center justify-center gap-2 text-sm text-muted-foreground">
            <TrendingUp className="h-4 w-4 text-primary" />
            <span>AI Trading Bot - Automated Futures Trading with Advanced Risk Management</span>
          </div>
        </div>
      </div>
    </div>
  );
};

export default Index;
