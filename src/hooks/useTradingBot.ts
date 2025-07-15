import { useState, useEffect, useCallback } from 'react';
import { binanceService, BinanceCredentials } from '@/services/binanceService';
import { telegramService, TelegramConfig } from '@/services/telegramService';
import { tradingService, TradingConfig, Trade, TradingStats } from '@/services/tradingService';
import { TradingSignal } from '@/services/technicalAnalysis';

export interface BotStatus {
  isConnected: boolean;
  isTrading: boolean;
  lastUpdate: string;
  error?: string;
}

export const useTradingBot = () => {
  const [botStatus, setBotStatus] = useState<BotStatus>({
    isConnected: false,
    isTrading: false,
    lastUpdate: '',
  });

  const [credentials, setCredentials] = useState<BinanceCredentials | null>(null);
  const [telegramConfig, setTelegramConfig] = useState<TelegramConfig | null>(null);
  const [tradingConfig, setTradingConfig] = useState<TradingConfig | null>(null);
  const [activeTrades, setActiveTrades] = useState<Trade[]>([]);
  const [tradeHistory, setTradeHistory] = useState<Trade[]>([]);
  const [tradingStats, setTradingStats] = useState<TradingStats>({
    totalTrades: 0,
    winningTrades: 0,
    losingTrades: 0,
    winRate: 0,
    totalPnl: 0,
    totalFees: 0,
    bestTrade: 0,
    worstTrade: 0,
    averagePnl: 0,
  });
  const [currentSignal, setCurrentSignal] = useState<TradingSignal | null>(null);
  const [accountInfo, setAccountInfo] = useState<any>(null);

  // Initialize services
  const initializeBinance = useCallback(async (creds: BinanceCredentials) => {
    try {
      binanceService.setCredentials(creds);
      const account = await binanceService.getAccountInfo();
      setAccountInfo(account);
      setCredentials(creds);
      setBotStatus(prev => ({ ...prev, isConnected: true, error: undefined }));
      return true;
    } catch (error) {
      setBotStatus(prev => ({ 
        ...prev, 
        isConnected: false, 
        error: error instanceof Error ? error.message : 'Connection failed' 
      }));
      return false;
    }
  }, []);

  const initializeTelegram = useCallback(async (config: TelegramConfig) => {
    try {
      telegramService.setConfig(config);
      const isValid = await telegramService.testConnection();
      if (isValid) {
        setTelegramConfig(config);
        return true;
      }
      throw new Error('Telegram connection test failed');
    } catch (error) {
      setBotStatus(prev => ({ 
        ...prev, 
        error: error instanceof Error ? error.message : 'Telegram setup failed' 
      }));
      return false;
    }
  }, []);

  const setupTrading = useCallback((config: TradingConfig) => {
    tradingService.setConfig(config);
    setTradingConfig(config);
  }, []);

  const startTrading = useCallback(async () => {
    if (!credentials || !tradingConfig) {
      setBotStatus(prev => ({ ...prev, error: 'Missing configuration' }));
      return false;
    }

    try {
      await tradingService.startTrading();
      setBotStatus(prev => ({ 
        ...prev, 
        isTrading: true, 
        lastUpdate: new Date().toISOString(),
        error: undefined 
      }));
      return true;
    } catch (error) {
      setBotStatus(prev => ({ 
        ...prev, 
        error: error instanceof Error ? error.message : 'Failed to start trading' 
      }));
      return false;
    }
  }, [credentials, tradingConfig]);

  const stopTrading = useCallback(() => {
    tradingService.stopTrading();
    setBotStatus(prev => ({ 
      ...prev, 
      isTrading: false, 
      lastUpdate: new Date().toISOString() 
    }));
  }, []);

  const refreshData = useCallback(async () => {
    try {
      // Update active trades
      const active = tradingService.getActiveTrades();
      setActiveTrades(active);

      // Update trade history
      const history = tradingService.getTradeHistory();
      setTradeHistory(history);

      // Update stats
      const stats = tradingService.getTradingStats();
      setTradingStats(stats);

      // Update current signal
      if (tradingConfig) {
        const signal = tradingService.getLastSignal(tradingConfig.symbol);
        setCurrentSignal(signal);
      }

      // Update account info
      if (credentials) {
        const account = await binanceService.getAccountInfo();
        setAccountInfo(account);
      }

      setBotStatus(prev => ({ 
        ...prev, 
        lastUpdate: new Date().toISOString(),
        error: undefined 
      }));
    } catch (error) {
      setBotStatus(prev => ({ 
        ...prev, 
        error: error instanceof Error ? error.message : 'Failed to refresh data' 
      }));
    }
  }, [credentials, tradingConfig]);

  const getPositions = useCallback(async () => {
    if (!credentials) return [];
    try {
      return await binanceService.getPositions();
    } catch (error) {
      console.error('Error fetching positions:', error);
      return [];
    }
  }, [credentials]);

  const getMarketData = useCallback(async (symbol: string, interval: string) => {
    try {
      return await binanceService.getKlines(symbol, interval, 50);
    } catch (error) {
      console.error('Error fetching market data:', error);
      return [];
    }
  }, []);

  const getCurrentPrice = useCallback(async (symbol: string) => {
    try {
      const data = await binanceService.getSymbolPrice(symbol);
      return parseFloat(data.price);
    } catch (error) {
      console.error('Error fetching price:', error);
      return 0;
    }
  }, []);

  // Auto-refresh data every 30 seconds when trading
  useEffect(() => {
    if (!botStatus.isTrading) return;

    const interval = setInterval(refreshData, 30000);
    return () => clearInterval(interval);
  }, [botStatus.isTrading, refreshData]);

  return {
    // State
    botStatus,
    credentials,
    telegramConfig,
    tradingConfig,
    activeTrades,
    tradeHistory,
    tradingStats,
    currentSignal,
    accountInfo,

    // Actions
    initializeBinance,
    initializeTelegram,
    setupTrading,
    startTrading,
    stopTrading,
    refreshData,
    getPositions,
    getMarketData,
    getCurrentPrice,

    // Status checks
    isConnected: botStatus.isConnected,
    isTrading: botStatus.isTrading,
    hasError: !!botStatus.error,
  };
};