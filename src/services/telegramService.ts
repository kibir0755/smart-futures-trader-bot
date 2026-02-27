import axios from 'axios';

export interface TelegramConfig {
  botToken: string;
  chatId: string;
}

export interface TradeNotification {
  type: 'ENTRY' | 'EXIT' | 'PROFIT' | 'LOSS' | 'ERROR';
  symbol: string;
  side: 'LONG' | 'SHORT';
  entryPrice?: number;
  exitPrice?: number;
  quantity: number;
  pnl?: number;
  percentage?: number;
  message?: string;
  timestamp: string;
}

export class TelegramService {
  private config: TelegramConfig | null = null;

  setConfig(config: TelegramConfig) {
    this.config = config;
  }

  private async sendMessage(message: string) {
    if (!this.config) {
      console.warn('Telegram config not set');
      return;
    }

    try {
      await axios.post(`https://api.telegram.org/bot${this.config.botToken}/sendMessage`, {
        chat_id: this.config.chatId,
        text: message,
        parse_mode: 'HTML',
      });
    } catch (error) {
      console.error('Error sending Telegram message:', error);
    }
  }

  async sendTradeNotification(notification: TradeNotification) {
    let message = '';
    const emoji = {
      ENTRY: '🚀',
      EXIT: '🏁',
      PROFIT: '💰',
      LOSS: '📉',
      ERROR: '❌'
    };

    const directionEmoji = notification.side === 'LONG' ? '📈' : '📉';

    switch (notification.type) {
      case 'ENTRY':
        message = `
${emoji.ENTRY} <b>TRADE OPENED</b> ${directionEmoji}

<b>Symbol:</b> ${notification.symbol}
<b>Side:</b> ${notification.side}
<b>Entry Price:</b> $${notification.entryPrice?.toFixed(4)}
<b>Quantity:</b> ${notification.quantity}
<b>Time:</b> ${notification.timestamp}

🎯 <i>AI Analysis Complete - High Probability Setup Detected</i>
        `;
        break;

      case 'EXIT':
        const profitEmoji = (notification.pnl || 0) > 0 ? '💰' : '📉';
        const pnlColor = (notification.pnl || 0) > 0 ? '+' : '';
        message = `
${emoji.EXIT} <b>TRADE CLOSED</b> ${profitEmoji}

<b>Symbol:</b> ${notification.symbol}
<b>Side:</b> ${notification.side}
<b>Entry:</b> $${notification.entryPrice?.toFixed(4)}
<b>Exit:</b> $${notification.exitPrice?.toFixed(4)}
<b>Quantity:</b> ${notification.quantity}
<b>P&L:</b> ${pnlColor}$${notification.pnl?.toFixed(2)} (${pnlColor}${notification.percentage?.toFixed(2)}%)
<b>Time:</b> ${notification.timestamp}

✅ <i>Trade Completed Successfully</i>
        `;
        break;

      case 'PROFIT':
        message = `
${emoji.PROFIT} <b>PROFIT TARGET HIT!</b> 🎉

<b>Symbol:</b> ${notification.symbol}
<b>Profit:</b> +$${notification.pnl?.toFixed(2)}
<b>Percentage:</b> +${notification.percentage?.toFixed(2)}%
<b>Time:</b> ${notification.timestamp}

🚀 <i>Another Winning Trade!</i>
        `;
        break;

      case 'LOSS':
        message = `
${emoji.LOSS} <b>STOP LOSS HIT</b>

<b>Symbol:</b> ${notification.symbol}
<b>Loss:</b> -$${Math.abs(notification.pnl || 0).toFixed(2)}
<b>Percentage:</b> ${notification.percentage?.toFixed(2)}%
<b>Time:</b> ${notification.timestamp}

🔄 <i>Risk Management Active - Position Closed</i>
        `;
        break;

      case 'ERROR':
        message = `
${emoji.ERROR} <b>TRADING ERROR</b>

<b>Symbol:</b> ${notification.symbol}
<b>Error:</b> ${notification.message}
<b>Time:</b> ${notification.timestamp}

⚠️ <i>Please check the trading bot</i>
        `;
        break;
    }

    await this.sendMessage(message);
  }

  async sendDailyReport(totalPnl: number, totalTrades: number, winRate: number) {
    const message = `
📊 <b>DAILY TRADING REPORT</b> 📊

<b>Total P&L:</b> ${totalPnl >= 0 ? '+' : ''}$${totalPnl.toFixed(2)}
<b>Total Trades:</b> ${totalTrades}
<b>Win Rate:</b> ${winRate.toFixed(1)}%
<b>Date:</b> ${new Date().toLocaleDateString()}

${totalPnl >= 0 ? '🎉 Profitable Day!' : '📈 Learning Day - Tomorrow We Rise!'}
    `;

    await this.sendMessage(message);
  }

  async sendAlert(title: string, message: string) {
    const alertMessage = `
🚨 <b>${title}</b>

${message}

<b>Time:</b> ${new Date().toLocaleString()}
    `;

    await this.sendMessage(alertMessage);
  }

  async testConnection(): Promise<boolean> {
    if (!this.config) return false;

    try {
      await this.sendMessage('🤖 Trading Bot Connected Successfully!\n\n✅ Ready to trade and notify you of all activities.');
      return true;
    } catch (error) {
      console.error('Telegram test failed:', error);
      return false;
    }
  }
}

export const telegramService = new TelegramService();