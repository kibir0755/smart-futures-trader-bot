import React, { useState } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { 
  History, 
  TrendingUp, 
  TrendingDown, 
  DollarSign,
  Percent,
  BarChart3,
  Target,
  RefreshCw
} from 'lucide-react';
import { useTradingBot } from '@/hooks/useTradingBot';

const TradeHistory = () => {
  const { 
    activeTrades, 
    tradeHistory, 
    tradingStats, 
    refreshData,
    getCurrentPrice
  } = useTradingBot();

  const [isRefreshing, setIsRefreshing] = useState(false);

  const handleRefresh = async () => {
    setIsRefreshing(true);
    await refreshData();
    setIsRefreshing(false);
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

  const formatDate = (dateString: string) => {
    return new Date(dateString).toLocaleString();
  };

  const getPnLColor = (pnl: number) => {
    return pnl > 0 ? 'text-success' : pnl < 0 ? 'text-loss' : 'text-muted-foreground';
  };

  const getSideBadgeVariant = (side: string) => {
    return side === 'LONG' ? 'default' : 'destructive';
  };

  const StatCard = ({ 
    title, 
    value, 
    icon: Icon, 
    color = "text-foreground",
    subtitle 
  }: {
    title: string;
    value: string | number;
    icon: any;
    color?: string;
    subtitle?: string;
  }) => (
    <Card>
      <CardContent className="p-4">
        <div className="flex items-center gap-3">
          <div className="p-2 rounded-lg bg-primary/10">
            <Icon className="h-4 w-4 text-primary" />
          </div>
          <div className="flex-1">
            <div className="text-sm text-muted-foreground">{title}</div>
            <div className={`text-lg font-semibold ${color}`}>{value}</div>
            {subtitle && <div className="text-xs text-muted-foreground">{subtitle}</div>}
          </div>
        </div>
      </CardContent>
    </Card>
  );

  return (
    <div className="space-y-6">
      {/* Header */}
      <Card>
        <CardHeader>
          <div className="flex items-center justify-between">
            <div>
              <CardTitle className="flex items-center gap-2">
                <History className="h-5 w-5 text-primary" />
                Trading History & Performance
              </CardTitle>
              <CardDescription>Track your trading performance and analyze results</CardDescription>
            </div>
            <Button 
              onClick={handleRefresh} 
              disabled={isRefreshing}
              size="sm"
              variant="outline"
            >
              <RefreshCw className={`h-4 w-4 ${isRefreshing ? 'animate-spin' : ''}`} />
            </Button>
          </div>
        </CardHeader>
      </Card>

      {/* Trading Statistics */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <StatCard
          title="Total P&L"
          value={`$${tradingStats.totalPnl.toFixed(2)}`}
          icon={DollarSign}
          color={getPnLColor(tradingStats.totalPnl)}
        />
        <StatCard
          title="Win Rate"
          value={`${tradingStats.winRate.toFixed(1)}%`}
          icon={Target}
          color={tradingStats.winRate > 60 ? 'text-success' : tradingStats.winRate > 40 ? 'text-warning' : 'text-loss'}
        />
        <StatCard
          title="Total Trades"
          value={tradingStats.totalTrades}
          icon={BarChart3}
          subtitle={`${tradingStats.winningTrades}W / ${tradingStats.losingTrades}L`}
        />
        <StatCard
          title="Average P&L"
          value={`$${tradingStats.averagePnl.toFixed(2)}`}
          icon={TrendingUp}
          color={getPnLColor(tradingStats.averagePnl)}
        />
      </div>

      {/* Detailed Statistics */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <Card className="bg-gradient-profit/5 border-success/20">
          <CardHeader>
            <CardTitle className="text-success flex items-center gap-2">
              <TrendingUp className="h-4 w-4" />
              Best Performance
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-success">
              +${tradingStats.bestTrade.toFixed(2)}
            </div>
            <div className="text-sm text-muted-foreground">Best single trade</div>
          </CardContent>
        </Card>

        <Card className="bg-gradient-loss/5 border-loss/20">
          <CardHeader>
            <CardTitle className="text-loss flex items-center gap-2">
              <TrendingDown className="h-4 w-4" />
              Worst Performance
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-loss">
              ${tradingStats.worstTrade.toFixed(2)}
            </div>
            <div className="text-sm text-muted-foreground">Worst single trade</div>
          </CardContent>
        </Card>
      </div>

      {/* Trades Table */}
      <Tabs defaultValue="active" className="space-y-4">
        <TabsList>
          <TabsTrigger value="active">
            Active Trades ({activeTrades.length})
          </TabsTrigger>
          <TabsTrigger value="history">
            Trade History ({tradeHistory.length})
          </TabsTrigger>
        </TabsList>

        <TabsContent value="active">
          <Card>
            <CardHeader>
              <CardTitle>Active Positions</CardTitle>
              <CardDescription>Currently open trades and their performance</CardDescription>
            </CardHeader>
            <CardContent>
              {activeTrades.length === 0 ? (
                <div className="text-center py-8 text-muted-foreground">
                  No active trades
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>Symbol</TableHead>
                        <TableHead>Side</TableHead>
                        <TableHead>Entry Price</TableHead>
                        <TableHead>Quantity</TableHead>
                        <TableHead>Leverage</TableHead>
                        <TableHead>Stop Loss</TableHead>
                        <TableHead>Take Profit</TableHead>
                        <TableHead>Open Time</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {activeTrades.map((trade) => (
                        <TableRow key={trade.id}>
                          <TableCell className="font-medium">{trade.symbol}</TableCell>
                          <TableCell>
                            <Badge variant={getSideBadgeVariant(trade.side)}>
                              {trade.side}
                            </Badge>
                          </TableCell>
                          <TableCell>${formatPrice(trade.entryPrice)}</TableCell>
                          <TableCell>{trade.quantity}</TableCell>
                          <TableCell>{trade.leverage}x</TableCell>
                          <TableCell className="text-loss">
                            ${formatPrice(trade.stopLoss)}
                          </TableCell>
                          <TableCell className="text-success">
                            ${formatPrice(trade.takeProfit)}
                          </TableCell>
                          <TableCell>{formatDate(trade.openTime)}</TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="history">
          <Card>
            <CardHeader>
              <CardTitle>Completed Trades</CardTitle>
              <CardDescription>Historical trading performance and results</CardDescription>
            </CardHeader>
            <CardContent>
              {tradeHistory.length === 0 ? (
                <div className="text-center py-8 text-muted-foreground">
                  No trade history yet
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>Symbol</TableHead>
                        <TableHead>Side</TableHead>
                        <TableHead>Entry</TableHead>
                        <TableHead>Exit</TableHead>
                        <TableHead>Quantity</TableHead>
                        <TableHead>P&L</TableHead>
                        <TableHead>ROI</TableHead>
                        <TableHead>Duration</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {tradeHistory.slice(-20).reverse().map((trade) => {
                        const duration = trade.closeTime && trade.openTime 
                          ? Math.floor((new Date(trade.closeTime).getTime() - new Date(trade.openTime).getTime()) / (1000 * 60))
                          : 0;
                        const roi = trade.pnl && trade.entryPrice 
                          ? (trade.pnl / (trade.entryPrice * trade.quantity)) * 100
                          : 0;

                        return (
                          <TableRow key={trade.id}>
                            <TableCell className="font-medium">{trade.symbol}</TableCell>
                            <TableCell>
                              <Badge variant={getSideBadgeVariant(trade.side)}>
                                {trade.side}
                              </Badge>
                            </TableCell>
                            <TableCell>${formatPrice(trade.entryPrice)}</TableCell>
                            <TableCell>
                              {trade.exitPrice ? `$${formatPrice(trade.exitPrice)}` : '-'}
                            </TableCell>
                            <TableCell>{trade.quantity}</TableCell>
                            <TableCell className={getPnLColor(trade.pnl || 0)}>
                              {trade.pnl !== undefined ? `$${trade.pnl.toFixed(2)}` : '-'}
                            </TableCell>
                            <TableCell className={getPnLColor(roi)}>
                              {formatPercentage(roi)}
                            </TableCell>
                            <TableCell>{duration}m</TableCell>
                          </TableRow>
                        );
                      })}
                    </TableBody>
                  </Table>
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  );
};

export default TradeHistory;