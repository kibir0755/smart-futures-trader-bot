import { describe, it, expect, beforeEach, vi } from 'vitest';
import axios from 'axios';
import { TelegramService } from '../telegramService';

vi.mock('axios');
const mockedAxios = vi.mocked(axios, true);

const TEST_CONFIG = { botToken: 'test-bot-token', chatId: 'test-chat-id' };

describe('TelegramService', () => {
  let service: TelegramService;

  beforeEach(() => {
    service = new TelegramService();
    vi.clearAllMocks();
  });

  // ─────────────────────────────────────────
  // testConnection
  // ─────────────────────────────────────────
  describe('testConnection', () => {
    it('returns false when config is not set', async () => {
      const result = await service.testConnection();
      expect(result).toBe(false);
    });

    it('returns true after a successful message send', async () => {
      mockedAxios.post = vi.fn().mockResolvedValue({ data: { ok: true } });
      service.setConfig(TEST_CONFIG);
      const result = await service.testConnection();
      expect(result).toBe(true);
    });

    it('returns true even when the underlying API call throws (sendMessage silently swallows errors)', async () => {
      // NOTE: This test documents a known limitation: sendMessage() catches and suppresses
      // errors internally, so testConnection() cannot detect a failed Telegram request.
      // This is an area identified for improvement — sendMessage should propagate errors
      // so that testConnection() can reliably return false on failure.
      mockedAxios.post = vi.fn().mockRejectedValue(new Error('Network error'));
      service.setConfig(TEST_CONFIG);
      const result = await service.testConnection();
      expect(result).toBe(true); // true because sendMessage swallows the error
    });
  });

  // ─────────────────────────────────────────
  // sendMessage – missing config
  // ─────────────────────────────────────────
  describe('sendMessage (via sendAlert)', () => {
    it('does not call axios when config is not set', async () => {
      mockedAxios.post = vi.fn();
      await service.sendAlert('Test', 'Message');
      expect(mockedAxios.post).not.toHaveBeenCalled();
    });

    it('posts to the correct Telegram URL', async () => {
      mockedAxios.post = vi.fn().mockResolvedValue({});
      service.setConfig(TEST_CONFIG);
      await service.sendAlert('Test', 'Message');
      expect(mockedAxios.post).toHaveBeenCalledWith(
        `https://api.telegram.org/bot${TEST_CONFIG.botToken}/sendMessage`,
        expect.objectContaining({ chat_id: TEST_CONFIG.chatId })
      );
    });
  });

  // ─────────────────────────────────────────
  // sendTradeNotification
  // ─────────────────────────────────────────
  describe('sendTradeNotification', () => {
    const baseNotification = {
      symbol: 'BTCUSDT',
      side: 'LONG' as const,
      quantity: 0.01,
      timestamp: '2024-01-01 12:00:00',
    };

    beforeEach(() => {
      mockedAxios.post = vi.fn().mockResolvedValue({});
      service.setConfig(TEST_CONFIG);
    });

    it('sends an ENTRY notification containing symbol and entry price', async () => {
      await service.sendTradeNotification({
        ...baseNotification,
        type: 'ENTRY',
        entryPrice: 50000,
      });
      const sentText: string = (mockedAxios.post as any).mock.calls[0][1].text;
      expect(sentText).toContain('BTCUSDT');
      expect(sentText).toContain('50000.0000');
      expect(sentText).toContain('TRADE OPENED');
    });

    it('sends a PROFIT notification containing the profit amount', async () => {
      await service.sendTradeNotification({
        ...baseNotification,
        type: 'PROFIT',
        pnl: 250.5,
        percentage: 5.01,
      });
      const sentText: string = (mockedAxios.post as any).mock.calls[0][1].text;
      expect(sentText).toContain('250.50');
      expect(sentText).toContain('PROFIT TARGET HIT');
    });

    it('sends a LOSS notification with positive loss value', async () => {
      await service.sendTradeNotification({
        ...baseNotification,
        type: 'LOSS',
        pnl: -150,
        percentage: -3,
      });
      const sentText: string = (mockedAxios.post as any).mock.calls[0][1].text;
      expect(sentText).toContain('150.00'); // absolute value displayed
      expect(sentText).toContain('STOP LOSS HIT');
    });

    it('sends an EXIT notification containing entry and exit prices', async () => {
      await service.sendTradeNotification({
        ...baseNotification,
        type: 'EXIT',
        entryPrice: 50000,
        exitPrice: 52000,
        pnl: 200,
        percentage: 4,
      });
      const sentText: string = (mockedAxios.post as any).mock.calls[0][1].text;
      expect(sentText).toContain('50000.0000');
      expect(sentText).toContain('52000.0000');
      expect(sentText).toContain('TRADE CLOSED');
    });

    it('sends an ERROR notification containing the error message', async () => {
      await service.sendTradeNotification({
        ...baseNotification,
        type: 'ERROR',
        message: 'Order placement failed: insufficient balance',
      });
      const sentText: string = (mockedAxios.post as any).mock.calls[0][1].text;
      expect(sentText).toContain('Order placement failed: insufficient balance');
      expect(sentText).toContain('TRADING ERROR');
    });

    it('uses HTML parse mode', async () => {
      await service.sendTradeNotification({ ...baseNotification, type: 'ENTRY', entryPrice: 100 });
      const payload = (mockedAxios.post as any).mock.calls[0][1];
      expect(payload.parse_mode).toBe('HTML');
    });

    it('uses a different emoji for SHORT vs LONG side', async () => {
      await service.sendTradeNotification({ ...baseNotification, type: 'ENTRY', entryPrice: 100, side: 'LONG' });
      const longText: string = (mockedAxios.post as any).mock.calls[0][1].text;

      vi.clearAllMocks();
      mockedAxios.post = vi.fn().mockResolvedValue({});

      await service.sendTradeNotification({ ...baseNotification, type: 'ENTRY', entryPrice: 100, side: 'SHORT' });
      const shortText: string = (mockedAxios.post as any).mock.calls[0][1].text;

      // The direction emoji differs between LONG (📈) and SHORT (📉)
      expect(longText).not.toBe(shortText);
    });
  });

  // ─────────────────────────────────────────
  // sendDailyReport
  // ─────────────────────────────────────────
  describe('sendDailyReport', () => {
    beforeEach(() => {
      mockedAxios.post = vi.fn().mockResolvedValue({});
      service.setConfig(TEST_CONFIG);
    });

    it('includes P&L, trade count, and win rate in the message', async () => {
      await service.sendDailyReport(500.75, 20, 70);
      const sentText: string = (mockedAxios.post as any).mock.calls[0][1].text;
      expect(sentText).toContain('500.75');
      expect(sentText).toContain('20');
      expect(sentText).toContain('70.0%');
    });

    it('shows positive P&L with a + prefix', async () => {
      await service.sendDailyReport(100, 5, 80);
      const sentText: string = (mockedAxios.post as any).mock.calls[0][1].text;
      expect(sentText).toContain('+$100.00');
    });

    it('does NOT show + prefix for negative P&L', async () => {
      await service.sendDailyReport(-50, 5, 40);
      const sentText: string = (mockedAxios.post as any).mock.calls[0][1].text;
      expect(sentText).not.toContain('+$');
      // The format is "$-50.00" (not "-$50.00") because the template appends
      // the sign before the dollar sign only for positive values
      expect(sentText).toContain('$-50.00');
    });

    it('contains DAILY TRADING REPORT heading', async () => {
      await service.sendDailyReport(0, 0, 0);
      const sentText: string = (mockedAxios.post as any).mock.calls[0][1].text;
      expect(sentText).toContain('DAILY TRADING REPORT');
    });
  });

  // ─────────────────────────────────────────
  // sendAlert
  // ─────────────────────────────────────────
  describe('sendAlert', () => {
    beforeEach(() => {
      mockedAxios.post = vi.fn().mockResolvedValue({});
      service.setConfig(TEST_CONFIG);
    });

    it('includes the title and body in the sent message', async () => {
      await service.sendAlert('Bot Started', 'Trading is now active');
      const sentText: string = (mockedAxios.post as any).mock.calls[0][1].text;
      expect(sentText).toContain('Bot Started');
      expect(sentText).toContain('Trading is now active');
    });

    it('includes a timestamp in the alert', async () => {
      await service.sendAlert('Title', 'Body');
      const sentText: string = (mockedAxios.post as any).mock.calls[0][1].text;
      expect(sentText).toContain('Time:');
    });
  });
});
