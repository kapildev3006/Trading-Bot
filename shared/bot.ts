export type StrategyType = "RSI" | "MACD" | "EMA_CROSSOVER" | "MOVING_AVERAGE" | "BOLLINGER_BANDS";
export type RiskLevel = "LOW" | "MEDIUM" | "HIGH";
export type TradingMode = "PAPER" | "LIVE";
export type RecommendationAction = "BUY" | "SELL" | "HOLD";

export interface BotStrategyConfig {
  coinPair: string;
  strategyType: StrategyType;
  riskLevel: RiskLevel;
  investmentAmount: number;
  mode: TradingMode;
}

export interface MarketData {
  symbol: string;
  price: number;
  volume: number;
  priceChange24h: number;
  priceChangePercent24h: number;
  high24h: number;
  low24h: number;
}

export interface TechnicalIndicators {
  rsi?: number;
  macd?: {
    macd: number;
    signal: number;
    histogram: number;
  };
  ema?: {
    ema12: number;
    ema26: number;
  };
  sma?: {
    sma20: number;
    sma50: number;
  };
  bollingerBands?: {
    upper: number;
    middle: number;
    lower: number;
  };
}

export interface BotRecommendation {
  _id?: string;
  userId: string;
  strategyConfig: BotStrategyConfig;
  marketData: MarketData;
  indicators: TechnicalIndicators;
  recommendation: RecommendationAction;
  confidence: number;
  reasoning: string;
  timestamp: Date;
  executed: boolean;
  executionPrice?: number;
  executionTime?: Date;
  outcome?: {
    profit: number;
    profitPercent: number;
    exitPrice?: number;
    exitTime?: Date;
  };
}

export interface BotRecommendationResponse {
  success: boolean;
  recommendation?: BotRecommendation;
  error?: string;
}

export interface BotHistoryResponse {
  success: boolean;
  data: BotRecommendation[];
  count: number;
}

export interface BotScreeningRequest {
  strategyType: StrategyType;
  riskLevel: RiskLevel;
  mode: TradingMode;
  investmentAmount: number;
  symbols?: string[];
  limit?: number;
}

export interface BotSuggestion {
  symbol: string;
  action: RecommendationAction;
  confidence: number;
  reasoning: string;
  marketData: MarketData;
  indicators: TechnicalIndicators;
}

export interface BotScreeningResponse {
  success: boolean;
  suggestions: BotSuggestion[];
}
