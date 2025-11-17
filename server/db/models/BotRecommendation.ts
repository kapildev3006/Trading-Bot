import mongoose, { Schema, Document } from "mongoose";
import { BotRecommendation as IBotRecommendation } from "../../../shared/bot";

export interface IBotRecommendationDoc extends Omit<IBotRecommendation, '_id'>, Document {}

const BotRecommendationSchema = new Schema<IBotRecommendationDoc>(
  {
    userId: {
      type: String,
      default: "default_user",
      index: true,
    },
    strategyConfig: {
      coinPair: {
        type: String,
        required: true,
        uppercase: true,
      },
      strategyType: {
        type: String,
        enum: ["RSI", "MACD", "EMA_CROSSOVER", "MOVING_AVERAGE", "BOLLINGER_BANDS"],
        required: true,
      },
      riskLevel: {
        type: String,
        enum: ["LOW", "MEDIUM", "HIGH"],
        required: true,
      },
      investmentAmount: {
        type: Number,
        required: true,
        min: 0,
      },
      mode: {
        type: String,
        enum: ["PAPER", "LIVE"],
        required: true,
      },
    },
    marketData: {
      symbol: String,
      price: Number,
      volume: Number,
      priceChange24h: Number,
      priceChangePercent24h: Number,
      high24h: Number,
      low24h: Number,
    },
    indicators: {
      rsi: Number,
      macd: {
        macd: Number,
        signal: Number,
        histogram: Number,
      },
      ema: {
        ema12: Number,
        ema26: Number,
      },
      sma: {
        sma20: Number,
        sma50: Number,
      },
      bollingerBands: {
        upper: Number,
        middle: Number,
        lower: Number,
      },
    },
    recommendation: {
      type: String,
      enum: ["BUY", "SELL", "HOLD"],
      required: true,
    },
    confidence: {
      type: Number,
      required: true,
      min: 0,
      max: 100,
    },
    reasoning: {
      type: String,
      required: true,
    },
    timestamp: {
      type: Date,
      default: Date.now,
      index: true,
    },
    executed: {
      type: Boolean,
      default: false,
    },
    executionPrice: Number,
    executionTime: Date,
    outcome: {
      profit: Number,
      profitPercent: Number,
      exitPrice: Number,
      exitTime: Date,
    },
  },
  {
    timestamps: true,
  }
);

// Indexes for better query performance
BotRecommendationSchema.index({ userId: 1, timestamp: -1 });
BotRecommendationSchema.index({ "strategyConfig.coinPair": 1 });
BotRecommendationSchema.index({ recommendation: 1 });

export const BotRecommendation = mongoose.model<IBotRecommendationDoc>(
  "BotRecommendation",
  BotRecommendationSchema
);
