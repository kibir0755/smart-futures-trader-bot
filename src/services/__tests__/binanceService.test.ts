import { describe, it, expect, beforeEach, vi, afterEach } from 'vitest';
import axios from 'axios';
import { BinanceService } from '../binanceService';

// Mock the entire axios module
vi.mock('axios', async () => {
  const mockGet = vi.fn();
  const mockPost = vi.fn();
  const mockCreate = vi.fn(() => ({
    get: mockGet,
    post: mockPost,
    defaults: { headers: { common: {} } },
  }));
  return {
    default: { create: mockCreate },
    create: mockCreate,
  };
});

// Mock CryptoJS so signature generation is deterministic in tests
vi.mock('crypto-js', () => ({
  default: {
    HmacSHA256: vi.fn(() => ({ toString: () => 'mock-signature' })),
  },
}));

const TEST_CREDENTIALS = { apiKey: 'test-api-key', secretKey: 'test-secret-key' };

describe('BinanceService', () => {
  let service: BinanceService;
  let mockApiClient: { get: ReturnType<typeof vi.fn>; post: ReturnType<typeof vi.fn>; defaults: any };

  beforeEach(() => {
    vi.clearAllMocks();
    service = new BinanceService();
    // Retrieve the mock client that was created inside the constructor
    mockApiClient = (service as any).apiClient;
  });

  // ─────────────────────────────────────────
  // Credentials
  // ─────────────────────────────────────────
  describe('setCredentials', () => {
    it('stores credentials on the service', () => {
      service.setCredentials(TEST_CREDENTIALS);
      expect((service as any).credentials).toEqual(TEST_CREDENTIALS);
    });

    it('sets the X-MBX-APIKEY header on the axios client', () => {
      service.setCredentials(TEST_CREDENTIALS);
      expect(mockApiClient.defaults.headers.common['X-MBX-APIKEY']).toBe('test-api-key');
    });
  });

  // ─────────────────────────────────────────
  // getKlines
  // ─────────────────────────────────────────
  describe('getKlines', () => {
    const rawKline = [
      1620000000000, '50000', '51000', '49000', '50500', '100',
      1620003600000, '5050000', 200, '50', '2525000',
    ];

    beforeEach(() => {
      mockApiClient.get.mockResolvedValue({ data: [rawKline] });
    });

    it('calls the correct endpoint', async () => {
      await service.getKlines('BTCUSDT', '1h', 100);
      expect(mockApiClient.get).toHaveBeenCalledWith('/fapi/v1/klines', {
        params: { symbol: 'BTCUSDT', interval: '1h', limit: 100 },
      });
    });

    it('maps raw array data to KlineData objects', async () => {
      const result = await service.getKlines('BTCUSDT', '1h', 1);
      expect(result).toHaveLength(1);
      expect(result[0]).toMatchObject({
        openTime: rawKline[0],
        open: rawKline[1],
        high: rawKline[2],
        low: rawKline[3],
        close: rawKline[4],
        volume: rawKline[5],
        closeTime: rawKline[6],
        quoteAssetVolume: rawKline[7],
        numberOfTrades: rawKline[8],
        takerBuyBaseAssetVolume: rawKline[9],
        takerBuyQuoteAssetVolume: rawKline[10],
      });
    });

    it('re-throws API errors', async () => {
      mockApiClient.get.mockRejectedValue(new Error('Network error'));
      await expect(service.getKlines('BTCUSDT', '1h')).rejects.toThrow('Network error');
    });
  });

  // ─────────────────────────────────────────
  // getSymbolPrice
  // ─────────────────────────────────────────
  describe('getSymbolPrice', () => {
    it('calls the correct endpoint and returns data', async () => {
      const mockData = { symbol: 'BTCUSDT', price: '50000' };
      mockApiClient.get.mockResolvedValue({ data: mockData });

      const result = await service.getSymbolPrice('BTCUSDT');

      expect(mockApiClient.get).toHaveBeenCalledWith('/fapi/v1/ticker/price', {
        params: { symbol: 'BTCUSDT' },
      });
      expect(result).toEqual(mockData);
    });

    it('re-throws API errors', async () => {
      mockApiClient.get.mockRejectedValue(new Error('API error'));
      await expect(service.getSymbolPrice('BTCUSDT')).rejects.toThrow('API error');
    });
  });

  // ─────────────────────────────────────────
  // getTicker24hr
  // ─────────────────────────────────────────
  describe('getTicker24hr', () => {
    it('wraps a single ticker object in an array', async () => {
      const mockData = { symbol: 'BTCUSDT', price: '50000' };
      mockApiClient.get.mockResolvedValue({ data: mockData });

      const result = await service.getTicker24hr('BTCUSDT');
      expect(Array.isArray(result)).toBe(true);
      expect(result).toHaveLength(1);
    });

    it('passes through an array response unchanged', async () => {
      const mockData = [{ symbol: 'BTCUSDT' }, { symbol: 'ETHUSDT' }];
      mockApiClient.get.mockResolvedValue({ data: mockData });

      const result = await service.getTicker24hr();
      expect(result).toHaveLength(2);
    });
  });

  // ─────────────────────────────────────────
  // Authenticated endpoints — credential guard
  // ─────────────────────────────────────────
  describe('authenticated endpoints – missing credentials', () => {
    it('getAccountInfo throws when credentials are not set', async () => {
      await expect(service.getAccountInfo()).rejects.toThrow('Credentials not set');
    });

    it('getPositions throws when credentials are not set', async () => {
      await expect(service.getPositions()).rejects.toThrow('Credentials not set');
    });

    it('placeOrder throws when credentials are not set', async () => {
      await expect(
        service.placeOrder({ symbol: 'BTCUSDT', side: 'BUY', type: 'MARKET', quantity: 0.01 })
      ).rejects.toThrow('Credentials not set');
    });

    it('closePosition throws when credentials are not set', async () => {
      await expect(service.closePosition('BTCUSDT')).rejects.toThrow('Credentials not set');
    });
  });

  // ─────────────────────────────────────────
  // getPositions
  // ─────────────────────────────────────────
  describe('getPositions', () => {
    beforeEach(() => {
      service.setCredentials(TEST_CREDENTIALS);
    });

    it('filters out positions with zero positionAmt', async () => {
      const positions = [
        { symbol: 'BTCUSDT', positionAmt: '0.5', entryPrice: '50000', markPrice: '51000', unRealizedProfit: '500', marginType: 'cross', isolatedWallet: '0', positionSide: 'LONG' },
        { symbol: 'ETHUSDT', positionAmt: '0', entryPrice: '3000', markPrice: '3100', unRealizedProfit: '0', marginType: 'cross', isolatedWallet: '0', positionSide: 'BOTH' },
        { symbol: 'BNBUSDT', positionAmt: '-1', entryPrice: '400', markPrice: '390', unRealizedProfit: '10', marginType: 'cross', isolatedWallet: '0', positionSide: 'SHORT' },
      ];
      mockApiClient.get.mockResolvedValue({ data: positions });

      const result = await service.getPositions();
      expect(result).toHaveLength(2);
      expect(result.map(p => p.symbol)).toEqual(['BTCUSDT', 'BNBUSDT']);
    });

    it('returns an empty array when all positions are zero', async () => {
      mockApiClient.get.mockResolvedValue({
        data: [{ symbol: 'BTCUSDT', positionAmt: '0', entryPrice: '0', markPrice: '0', unRealizedProfit: '0', marginType: 'cross', isolatedWallet: '0', positionSide: 'BOTH' }],
      });

      const result = await service.getPositions();
      expect(result).toHaveLength(0);
    });
  });

  // ─────────────────────────────────────────
  // placeOrder
  // ─────────────────────────────────────────
  describe('placeOrder', () => {
    beforeEach(() => {
      service.setCredentials(TEST_CREDENTIALS);
      mockApiClient.post.mockResolvedValue({ data: { orderId: 'order-1', status: 'FILLED' } });
    });

    it('posts to the correct endpoint', async () => {
      await service.placeOrder({ symbol: 'BTCUSDT', side: 'BUY', type: 'MARKET', quantity: 0.01 });
      expect(mockApiClient.post).toHaveBeenCalledWith(expect.stringContaining('/fapi/v1/order'));
    });

    it('includes leverage setup when leverage is provided', async () => {
      // changeLeverage also calls post, so we expect it to be called twice
      await service.placeOrder({ symbol: 'BTCUSDT', side: 'BUY', type: 'MARKET', quantity: 0.01, leverage: 10 });
      expect(mockApiClient.post).toHaveBeenCalledTimes(2);
      expect(mockApiClient.post).toHaveBeenCalledWith(expect.stringContaining('/fapi/v1/leverage'));
    });

    it('returns the order response from the API', async () => {
      const result = await service.placeOrder({ symbol: 'BTCUSDT', side: 'BUY', type: 'MARKET', quantity: 0.01 });
      expect(result).toEqual({ orderId: 'order-1', status: 'FILLED' });
    });
  });

  // ─────────────────────────────────────────
  // closePosition
  // ─────────────────────────────────────────
  describe('closePosition', () => {
    beforeEach(() => {
      service.setCredentials(TEST_CREDENTIALS);
    });

    it('throws when no open position is found', async () => {
      mockApiClient.get.mockResolvedValue({ data: [] }); // empty positions
      await expect(service.closePosition('BTCUSDT')).rejects.toThrow('No open position found');
    });

    it('places a SELL order to close a LONG position (positive positionAmt)', async () => {
      mockApiClient.get.mockResolvedValue({
        data: [{ symbol: 'BTCUSDT', positionAmt: '0.5', entryPrice: '50000', markPrice: '51000', unRealizedProfit: '500', marginType: 'cross', isolatedWallet: '0', positionSide: 'LONG' }],
      });
      mockApiClient.post.mockResolvedValue({ data: { orderId: 'close-1' } });

      await service.closePosition('BTCUSDT');

      expect(mockApiClient.post).toHaveBeenCalledWith(
        expect.stringContaining('side=SELL')
      );
    });

    it('places a BUY order to close a SHORT position (negative positionAmt)', async () => {
      mockApiClient.get.mockResolvedValue({
        data: [{ symbol: 'BTCUSDT', positionAmt: '-0.5', entryPrice: '50000', markPrice: '49000', unRealizedProfit: '500', marginType: 'cross', isolatedWallet: '0', positionSide: 'SHORT' }],
      });
      mockApiClient.post.mockResolvedValue({ data: { orderId: 'close-2' } });

      await service.closePosition('BTCUSDT');

      expect(mockApiClient.post).toHaveBeenCalledWith(
        expect.stringContaining('side=BUY')
      );
    });
  });

  // ─────────────────────────────────────────
  // Signature generation
  // ─────────────────────────────────────────
  describe('createSignedParams (signature generation)', () => {
    it('appends a signature to the query string', () => {
      service.setCredentials(TEST_CREDENTIALS);
      const queryString = (service as any).createSignedParams({ symbol: 'BTCUSDT' });
      expect(queryString).toContain('signature=mock-signature');
    });

    it('includes a timestamp in the signed params', () => {
      service.setCredentials(TEST_CREDENTIALS);
      const queryString = (service as any).createSignedParams({});
      expect(queryString).toContain('timestamp=');
    });

    it('throws when credentials are not set', () => {
      expect(() => (service as any).createSignedParams({})).toThrow('Credentials not set');
    });
  });
});
