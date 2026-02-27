import axios, { AxiosInstance } from 'axios';
import CryptoJS from 'crypto-js';

export interface BinanceCredentials {
  apiKey: string;
  secretKey: string;
}

export interface FuturesPosition {
  symbol: string;
  positionAmt: string;
  entryPrice: string;
  markPrice: string;
  unRealizedProfit: string;
  marginType: string;
  isolatedWallet: string;
  positionSide: string;
}

export interface OrderParams {
  symbol: string;
  side: 'BUY' | 'SELL';
  type: 'MARKET' | 'LIMIT';
  quantity: number;
  price?: number;
  timeInForce?: 'GTC' | 'IOC' | 'FOK';
  leverage?: number;
}

export interface KlineData {
  openTime: number;
  open: string;
  high: string;
  low: string;
  close: string;
  volume: string;
  closeTime: number;
  quoteAssetVolume: string;
  numberOfTrades: number;
  takerBuyBaseAssetVolume: string;
  takerBuyQuoteAssetVolume: string;
}

export interface TickerData {
  symbol: string;
  price: string;
  priceChange: string;
  priceChangePercent: string;
  highPrice: string;
  lowPrice: string;
  volume: string;
}

export class BinanceService {
  private baseURL = 'https://fapi.binance.com';
  private apiClient: AxiosInstance;
  private credentials: BinanceCredentials | null = null;

  constructor() {
    this.apiClient = axios.create({
      baseURL: this.baseURL,
      timeout: 10000,
    });
  }

  setCredentials(credentials: BinanceCredentials) {
    this.credentials = credentials;
    this.apiClient.defaults.headers.common['X-MBX-APIKEY'] = credentials.apiKey;
  }

  private createSignature(queryString: string): string {
    if (!this.credentials) throw new Error('Credentials not set');
    return CryptoJS.HmacSHA256(queryString, this.credentials.secretKey).toString();
  }

  private createSignedParams(params: Record<string, any>): string {
    const timestamp = Date.now();
    const queryString = new URLSearchParams({ ...params, timestamp: timestamp.toString() }).toString();
    const signature = this.createSignature(queryString);
    return `${queryString}&signature=${signature}`;
  }

  // Public endpoints
  async getKlines(symbol: string, interval: string, limit: number = 100): Promise<KlineData[]> {
    try {
      const response = await this.apiClient.get('/fapi/v1/klines', {
        params: { symbol, interval, limit }
      });
      
      return response.data.map((kline: any[]) => ({
        openTime: kline[0],
        open: kline[1],
        high: kline[2],
        low: kline[3],
        close: kline[4],
        volume: kline[5],
        closeTime: kline[6],
        quoteAssetVolume: kline[7],
        numberOfTrades: kline[8],
        takerBuyBaseAssetVolume: kline[9],
        takerBuyQuoteAssetVolume: kline[10],
      }));
    } catch (error) {
      console.error('Error fetching klines:', error);
      throw error;
    }
  }

  async getTicker24hr(symbol?: string): Promise<TickerData[]> {
    try {
      const params = symbol ? { symbol } : {};
      const response = await this.apiClient.get('/fapi/v1/ticker/24hr', { params });
      return Array.isArray(response.data) ? response.data : [response.data];
    } catch (error) {
      console.error('Error fetching ticker:', error);
      throw error;
    }
  }

  async getSymbolPrice(symbol: string): Promise<{ symbol: string; price: string }> {
    try {
      const response = await this.apiClient.get('/fapi/v1/ticker/price', {
        params: { symbol }
      });
      return response.data;
    } catch (error) {
      console.error('Error fetching price:', error);
      throw error;
    }
  }

  // Private endpoints
  async getAccountInfo() {
    if (!this.credentials) throw new Error('Credentials not set');
    
    try {
      const queryString = this.createSignedParams({});
      const response = await this.apiClient.get(`/fapi/v2/account?${queryString}`);
      return response.data;
    } catch (error) {
      console.error('Error fetching account info:', error);
      throw error;
    }
  }

  async getPositions(): Promise<FuturesPosition[]> {
    if (!this.credentials) throw new Error('Credentials not set');
    
    try {
      const queryString = this.createSignedParams({});
      const response = await this.apiClient.get(`/fapi/v2/positionRisk?${queryString}`);
      return response.data.filter((pos: FuturesPosition) => parseFloat(pos.positionAmt) !== 0);
    } catch (error) {
      console.error('Error fetching positions:', error);
      throw error;
    }
  }

  async changeLeverage(symbol: string, leverage: number) {
    if (!this.credentials) throw new Error('Credentials not set');
    
    try {
      const queryString = this.createSignedParams({ symbol, leverage });
      const response = await this.apiClient.post(`/fapi/v1/leverage?${queryString}`);
      return response.data;
    } catch (error) {
      console.error('Error changing leverage:', error);
      throw error;
    }
  }

  async placeOrder(orderParams: OrderParams) {
    if (!this.credentials) throw new Error('Credentials not set');
    
    try {
      // Set leverage if provided
      if (orderParams.leverage) {
        await this.changeLeverage(orderParams.symbol, orderParams.leverage);
      }

      const params = {
        symbol: orderParams.symbol,
        side: orderParams.side,
        type: orderParams.type,
        quantity: orderParams.quantity.toString(),
        ...(orderParams.price && { price: orderParams.price.toString() }),
        ...(orderParams.timeInForce && { timeInForce: orderParams.timeInForce }),
      };

      const queryString = this.createSignedParams(params);
      const response = await this.apiClient.post(`/fapi/v1/order?${queryString}`);
      return response.data;
    } catch (error) {
      console.error('Error placing order:', error);
      throw error;
    }
  }

  async closePosition(symbol: string) {
    if (!this.credentials) throw new Error('Credentials not set');
    
    try {
      const positions = await this.getPositions();
      const position = positions.find(p => p.symbol === symbol);
      
      if (!position || parseFloat(position.positionAmt) === 0) {
        throw new Error('No open position found for this symbol');
      }

      const side = parseFloat(position.positionAmt) > 0 ? 'SELL' : 'BUY';
      const quantity = Math.abs(parseFloat(position.positionAmt));

      return await this.placeOrder({
        symbol,
        side,
        type: 'MARKET',
        quantity,
      });
    } catch (error) {
      console.error('Error closing position:', error);
      throw error;
    }
  }

  async getTradeHistory(symbol?: string, limit: number = 50) {
    if (!this.credentials) throw new Error('Credentials not set');
    
    try {
      const params = { ...(symbol && { symbol }), limit };
      const queryString = this.createSignedParams(params);
      const response = await this.apiClient.get(`/fapi/v1/userTrades?${queryString}`);
      return response.data;
    } catch (error) {
      console.error('Error fetching trade history:', error);
      throw error;
    }
  }

  // WebSocket for real-time data
  createWebSocketConnection(symbol: string, callback: (data: any) => void) {
    const wsUrl = `wss://fstream.binance.com/ws/${symbol.toLowerCase()}@ticker`;
    const ws = new WebSocket(wsUrl);

    ws.onopen = () => {
      console.log('WebSocket connected for', symbol);
    };

    ws.onmessage = (event) => {
      try {
        const data = JSON.parse(event.data);
        callback(data);
      } catch (error) {
        console.error('Error parsing WebSocket data:', error);
      }
    };

    ws.onerror = (error) => {
      console.error('WebSocket error:', error);
    };

    ws.onclose = () => {
      console.log('WebSocket disconnected for', symbol);
    };

    return ws;
  }
}

export const binanceService = new BinanceService();