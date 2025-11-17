import {
  BotStrategyConfig,
  MarketData,
  TechnicalIndicators,
  RecommendationAction,
} from "../../shared/bot";

interface AnalysisResult {
  recommendation: RecommendationAction;
  confidence: number;
  reasoning: string;
}

/**
 * Calculate RSI (Relative Strength Index)
 * Simplified calculation using price changes
 */
function calculateRSI(prices: number[], period: number = 14): number {
  if (prices.length < period + 1) return 50; // Default neutral

  let gains = 0;
  let losses = 0;

  for (let i = prices.length - period; i < prices.length; i++) {
    const change = prices[i] - prices[i - 1];
    if (change > 0) gains += change;
    else losses += Math.abs(change);
  }

  const avgGain = gains / period;
  const avgLoss = losses / period;

  if (avgLoss === 0) return 100;
  const rs = avgGain / avgLoss;
  return 100 - 100 / (1 + rs);
}

/**
 * Analyze RSI strategy
 */
function analyzeRSI(
  indicators: TechnicalIndicators,
  riskLevel: string,
  marketData: MarketData
): AnalysisResult {
  const rsi = indicators.rsi || 50;
  
  // Risk-adjusted thresholds
  const thresholds = {
    LOW: { oversold: 25, overbought: 75 },
    MEDIUM: { oversold: 30, overbought: 70 },
    HIGH: { oversold: 35, overbought: 65 },
  };

  const { oversold, overbought } = thresholds[riskLevel as keyof typeof thresholds];

  if (rsi < oversold) {
    const confidence = Math.min(95, 60 + (oversold - rsi) * 2);
    return {
      recommendation: "BUY",
      confidence,
      reasoning: `Strong RSI buy signal detected. RSI at ${rsi.toFixed(2)} (oversold below ${oversold}). Price: $${marketData.price.toFixed(2)}`,
    };
  } else if (rsi > overbought) {
    const confidence = Math.min(95, 60 + (rsi - overbought) * 2);
    return {
      recommendation: "SELL",
      confidence,
      reasoning: `Strong RSI sell signal. RSI at ${rsi.toFixed(2)} (overbought above ${overbought}). Consider taking profits.`,
    };
  } else {
    const confidence = 50 + Math.abs(50 - rsi) * 0.5;
    return {
      recommendation: "HOLD",
      confidence,
      reasoning: `RSI at ${rsi.toFixed(2)} is neutral. No clear signal. Wait for better entry/exit point.`,
    };
  }
}

/**
 * Analyze MACD strategy
 */
function analyzeMacd(
  indicators: TechnicalIndicators,
  riskLevel: string,
  marketData: MarketData
): AnalysisResult {
  if (!indicators.macd) {
    return {
      recommendation: "HOLD",
      confidence: 40,
      reasoning: "Insufficient MACD data for analysis.",
    };
  }

  const { macd, signal, histogram } = indicators.macd;
  const prevHistogram = histogram - 0.5; // Simulated previous value

  // Bullish crossover
  if (histogram > 0 && prevHistogram <= 0) {
    const confidence = Math.min(90, 65 + Math.abs(histogram) * 10);
    return {
      recommendation: "BUY",
      confidence,
      reasoning: `MACD bullish crossover detected. MACD (${macd.toFixed(2)}) crossed above signal (${signal.toFixed(2)}). Strong upward momentum.`,
    };
  }
  // Bearish crossover
  else if (histogram < 0 && prevHistogram >= 0) {
    const confidence = Math.min(90, 65 + Math.abs(histogram) * 10);
    return {
      recommendation: "SELL",
      confidence,
      reasoning: `MACD bearish crossover detected. MACD (${macd.toFixed(2)}) crossed below signal (${signal.toFixed(2)}). Downward momentum expected.`,
    };
  }
  // Continuing trend
  else if (histogram > 0) {
    return {
      recommendation: "HOLD",
      confidence: 55 + Math.abs(histogram) * 5,
      reasoning: `MACD shows bullish momentum but no fresh crossover. Current position looks favorable. MACD: ${macd.toFixed(2)}`,
    };
  } else {
    return {
      recommendation: "HOLD",
      confidence: 50,
      reasoning: `MACD shows bearish momentum. No clear entry signal. Wait for reversal. MACD: ${macd.toFixed(2)}`,
    };
  }
}

/**
 * Analyze EMA Crossover strategy
 */
function analyzeEmaCrossover(
  indicators: TechnicalIndicators,
  marketData: MarketData
): AnalysisResult {
  if (!indicators.ema) {
    return {
      recommendation: "HOLD",
      confidence: 40,
      reasoning: "Insufficient EMA data for analysis.",
    };
  }

  const { ema12, ema26 } = indicators.ema;
  const price = marketData.price;

  // Golden cross (bullish)
  if (ema12 > ema26 && price > ema12) {
    const spread = ((ema12 - ema26) / ema26) * 100;
    const confidence = Math.min(92, 65 + spread * 20);
    return {
      recommendation: "BUY",
      confidence,
      reasoning: `Golden cross detected! EMA12 (${ema12.toFixed(2)}) above EMA26 (${ema26.toFixed(2)}). Price trending up at $${price.toFixed(2)}.`,
    };
  }
  // Death cross (bearish)
  else if (ema12 < ema26 && price < ema12) {
    const spread = ((ema26 - ema12) / ema26) * 100;
    const confidence = Math.min(92, 65 + spread * 20);
    return {
      recommendation: "SELL",
      confidence,
      reasoning: `Death cross detected. EMA12 (${ema12.toFixed(2)}) below EMA26 (${ema26.toFixed(2)}). Bearish trend confirmed.`,
    };
  } else {
    return {
      recommendation: "HOLD",
      confidence: 55,
      reasoning: `EMAs are converging. EMA12: ${ema12.toFixed(2)}, EMA26: ${ema26.toFixed(2)}. Wait for clear crossover.`,
    };
  }
}

/**
 * Analyze Moving Average strategy
 */
function analyzeMovingAverage(
  indicators: TechnicalIndicators,
  marketData: MarketData
): AnalysisResult {
  if (!indicators.sma) {
    return {
      recommendation: "HOLD",
      confidence: 40,
      reasoning: "Insufficient SMA data for analysis.",
    };
  }

  const { sma20, sma50 } = indicators.sma;
  const price = marketData.price;

  // Price above both MAs (bullish)
  if (price > sma20 && sma20 > sma50) {
    const momentum = ((price - sma20) / sma20) * 100;
    const confidence = Math.min(88, 62 + momentum * 15);
    return {
      recommendation: "BUY",
      confidence,
      reasoning: `Strong uptrend: Price ($${price.toFixed(2)}) > SMA20 ($${sma20.toFixed(2)}) > SMA50 ($${sma50.toFixed(2)}). Bullish alignment.`,
    };
  }
  // Price below both MAs (bearish)
  else if (price < sma20 && sma20 < sma50) {
    const momentum = ((sma20 - price) / sma20) * 100;
    const confidence = Math.min(88, 62 + momentum * 15);
    return {
      recommendation: "SELL",
      confidence,
      reasoning: `Strong downtrend: Price ($${price.toFixed(2)}) < SMA20 ($${sma20.toFixed(2)}) < SMA50 ($${sma50.toFixed(2)}). Bearish alignment.`,
    };
  }
  // Mixed signals
  else if (price > sma20 && price > sma50) {
    return {
      recommendation: "HOLD",
      confidence: 58,
      reasoning: `Price above moving averages but trend unclear. SMA20: $${sma20.toFixed(2)}, SMA50: $${sma50.toFixed(2)}.`,
    };
  } else {
    return {
      recommendation: "HOLD",
      confidence: 52,
      reasoning: `Mixed moving average signals. No clear trend. Wait for confirmation.`,
    };
  }
}

/**
 * Analyze Bollinger Bands strategy
 */
function analyzeBollingerBands(
  indicators: TechnicalIndicators,
  marketData: MarketData,
  riskLevel: string
): AnalysisResult {
  if (!indicators.bollingerBands) {
    return {
      recommendation: "HOLD",
      confidence: 40,
      reasoning: "Insufficient Bollinger Bands data for analysis.",
    };
  }

  const { upper, middle, lower } = indicators.bollingerBands;
  const price = marketData.price;

  // Price touching or below lower band (oversold)
  if (price <= lower * 1.01) {
    const distance = ((lower - price) / lower) * 100;
    const confidence = Math.min(87, 63 + distance * 25);
    return {
      recommendation: "BUY",
      confidence,
      reasoning: `Price ($${price.toFixed(2)}) at/below lower Bollinger Band ($${lower.toFixed(2)}). Potential bounce opportunity. Oversold condition.`,
    };
  }
  // Price touching or above upper band (overbought)
  else if (price >= upper * 0.99) {
    const distance = ((price - upper) / upper) * 100;
    const confidence = Math.min(87, 63 + distance * 25);
    return {
      recommendation: "SELL",
      confidence,
      reasoning: `Price ($${price.toFixed(2)}) at/above upper Bollinger Band ($${upper.toFixed(2)}). Overbought. Consider taking profits.`,
    };
  }
  // Price near middle band
  else if (Math.abs(price - middle) < (upper - lower) * 0.2) {
    return {
      recommendation: "HOLD",
      confidence: 55,
      reasoning: `Price near middle Bollinger Band ($${middle.toFixed(2)}). Neutral zone. Wait for breakout.`,
    };
  } else {
    return {
      recommendation: "HOLD",
      confidence: 60,
      reasoning: `Price within Bollinger Bands. Upper: $${upper.toFixed(2)}, Lower: $${lower.toFixed(2)}. No extreme detected.`,
    };
  }
}

/**
 * Main strategy analyzer
 */
export function analyzeStrategy(
  config: BotStrategyConfig,
  marketData: MarketData,
  indicators: TechnicalIndicators
): AnalysisResult {
  let result: AnalysisResult;

  switch (config.strategyType) {
    case "RSI":
      result = analyzeRSI(indicators, config.riskLevel, marketData);
      break;
    case "MACD":
      result = analyzeMacd(indicators, config.riskLevel, marketData);
      break;
    case "EMA_CROSSOVER":
      result = analyzeEmaCrossover(indicators, marketData);
      break;
    case "MOVING_AVERAGE":
      result = analyzeMovingAverage(indicators, marketData);
      break;
    case "BOLLINGER_BANDS":
      result = analyzeBollingerBands(indicators, marketData, config.riskLevel);
      break;
    default:
      result = {
        recommendation: "HOLD",
        confidence: 40,
        reasoning: "Unknown strategy type.",
      };
  }

  // Adjust confidence based on risk level
  if (config.riskLevel === "LOW" && result.recommendation !== "HOLD") {
    result.confidence *= 0.85; // More conservative
  } else if (config.riskLevel === "HIGH") {
    result.confidence = Math.min(95, result.confidence * 1.1); // More aggressive
  }

  // Add market volatility adjustment
  if (Math.abs(marketData.priceChangePercent24h) > 10) {
    result.reasoning += ` ⚠️ High volatility detected (${marketData.priceChangePercent24h.toFixed(2)}% 24h change).`;
  }

  return result;
}

/**
 * Calculate technical indicators from price history
 */
export function calculateIndicators(
  prices: number[],
  currentPrice: number
): TechnicalIndicators {
  const indicators: TechnicalIndicators = {};

  if (prices.length >= 14) {
    indicators.rsi = calculateRSI(prices);
  }

  if (prices.length >= 26) {
    // Calculate EMA
    const ema12 = calculateEMA(prices, 12);
    const ema26 = calculateEMA(prices, 26);
    indicators.ema = { ema12, ema26 };

    // Calculate MACD
    const macd = ema12 - ema26;
    const signalPrices = prices.slice(-9);
    const signal = calculateEMA(signalPrices, 9);
    indicators.macd = {
      macd,
      signal,
      histogram: macd - signal,
    };
  }

  if (prices.length >= 50) {
    indicators.sma = {
      sma20: calculateSMA(prices.slice(-20)),
      sma50: calculateSMA(prices.slice(-50)),
    };
  }

  if (prices.length >= 20) {
    const sma20 = calculateSMA(prices.slice(-20));
    const stdDev = calculateStdDev(prices.slice(-20), sma20);
    indicators.bollingerBands = {
      upper: sma20 + 2 * stdDev,
      middle: sma20,
      lower: sma20 - 2 * stdDev,
    };
  }

  return indicators;
}

function calculateEMA(prices: number[], period: number): number {
  const k = 2 / (period + 1);
  let ema = prices[0];
  for (let i = 1; i < prices.length; i++) {
    ema = prices[i] * k + ema * (1 - k);
  }
  return ema;
}

function calculateSMA(prices: number[]): number {
  return prices.reduce((a, b) => a + b, 0) / prices.length;
}

function calculateStdDev(prices: number[], mean: number): number {
  const squaredDiffs = prices.map((price) => Math.pow(price - mean, 2));
  const variance = squaredDiffs.reduce((a, b) => a + b, 0) / prices.length;
  return Math.sqrt(variance);
}
