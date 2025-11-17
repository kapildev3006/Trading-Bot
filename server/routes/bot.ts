import { RequestHandler } from "express";
import { BotRecommendation } from "../db/models/BotRecommendation";
import { connectToDatabase } from "../db/connection";
import { analyzeStrategy, calculateIndicators } from "../utils/strategyAnalyzer";
import {
  BotStrategyConfig,
  BotScreeningRequest,
  BotScreeningResponse,
  BotSuggestion,
} from "../../shared/bot";
import { Watchlist } from "../db/models/Watchlist";

/**
 * Get market data from Binance
 */
async function fetchMarketData(symbol: string) {
  try {
    const response = await fetch(
      `https://api.binance.com/api/v3/ticker/24hr?symbol=${symbol}`
    );
    
    if (!response.ok) {
      throw new Error(`Binance API error: ${response.statusText}`);
    }
    
    const data = await response.json();
    
    return {
      symbol: data.symbol,
      price: parseFloat(data.lastPrice),
      volume: parseFloat(data.volume),
      priceChange24h: parseFloat(data.priceChange),
      priceChangePercent24h: parseFloat(data.priceChangePercent),
      high24h: parseFloat(data.highPrice),
      low24h: parseFloat(data.lowPrice),
    };
  } catch (error) {
    console.error("Error fetching market data:", error);
    throw error;
  }
}

async function getUniverseSymbols(userId: string, fallbackLimit: number = 10): Promise<string[]> {
  await connectToDatabase();

  const watchlist = await Watchlist.findOne({ userId });

  if (watchlist && watchlist.symbols.length > 0) {
    return watchlist.symbols.map((item) => item.symbol.toUpperCase());
  }

  const defaultSymbols = [
    "BTCUSDT",
    "ETHUSDT",
    "BNBUSDT",
    "SOLUSDT",
    "XRPUSDT",
    "ADAUSDT",
    "DOGEUSDT",
    "AVAXUSDT",
    "LINKUSDT",
    "MATICUSDT",
  ];

  return defaultSymbols.slice(0, fallbackLimit);
}

/**
 * Get historical klines data for indicator calculation
 */
async function fetchHistoricalPrices(symbol: string, limit: number = 50) {
  try {
    const response = await fetch(
      `https://api.binance.com/api/v3/klines?symbol=${symbol}&interval=1h&limit=${limit}`
    );
    
    if (!response.ok) {
      throw new Error(`Binance API error: ${response.statusText}`);
    }
    
    const data = await response.json();
    // Extract closing prices
    return data.map((kline: any[]) => parseFloat(kline[4]));
  } catch (error) {
    console.error("Error fetching historical prices:", error);
    throw error;
  }
}

/**
 * Generate bot recommendation
 */
export const generateRecommendation: RequestHandler = async (req, res) => {
  try {
    await connectToDatabase();
    
    const config: BotStrategyConfig = req.body;
    const userId = req.body.userId || "default_user";
    
    // Validate required fields
    if (!config.coinPair || !config.strategyType || !config.riskLevel || !config.investmentAmount) {
      return res.status(400).json({
        success: false,
        error: "Missing required fields",
      });
    }
    
    // Fetch market data
    const marketData = await fetchMarketData(config.coinPair);
    
    // Fetch historical prices for indicators
    const historicalPrices = await fetchHistoricalPrices(config.coinPair);
    
    // Calculate technical indicators
    const indicators = calculateIndicators(historicalPrices, marketData.price);
    
    // Analyze strategy
    const analysis = analyzeStrategy(config, marketData, indicators);
    
    // Create recommendation document
    const recommendation = new BotRecommendation({
      userId,
      strategyConfig: config,
      marketData,
      indicators,
      recommendation: analysis.recommendation,
      confidence: Math.round(analysis.confidence),
      reasoning: analysis.reasoning,
      timestamp: new Date(),
      executed: false,
    });
    
    await recommendation.save();
    
    res.json({
      success: true,
      recommendation: recommendation.toObject(),
    });
  } catch (error) {
    console.error("Error generating recommendation:", error);
    res.status(500).json({
      success: false,
      error: "Failed to generate recommendation",
      message: error instanceof Error ? error.message : "Unknown error",
    });
  }
};

export const screenStrategies: RequestHandler = async (req, res) => {
  try {
    await connectToDatabase();

    const body: BotScreeningRequest = req.body;
    const userId = (req.body && req.body.userId) || "default_user";

    if (!body.strategyType || !body.riskLevel || !body.mode || !body.investmentAmount) {
      const response: BotScreeningResponse = {
        success: false,
        suggestions: [],
      };
      return res.status(400).json(response);
    }

    const universeSymbols = body.symbols && body.symbols.length > 0
      ? body.symbols
      : await getUniverseSymbols(userId);

    const limit = body.limit && body.limit > 0 ? body.limit : 10;

    const suggestions: BotSuggestion[] = [];

    for (const symbol of universeSymbols) {
      try {
        const marketData = await fetchMarketData(symbol);
        const historicalPrices = await fetchHistoricalPrices(symbol);
        const indicators = calculateIndicators(historicalPrices, marketData.price);

        const config: BotStrategyConfig = {
          coinPair: symbol,
          strategyType: body.strategyType,
          riskLevel: body.riskLevel,
          investmentAmount: body.investmentAmount,
          mode: body.mode,
        };

        const analysis = analyzeStrategy(config, marketData, indicators);

        if (analysis.recommendation === "BUY") {
          suggestions.push({
            symbol,
            action: analysis.recommendation,
            confidence: Math.round(analysis.confidence),
            reasoning: analysis.reasoning,
            marketData,
            indicators,
          });
        }
      } catch (error) {
        console.error("Error screening symbol", symbol, error);
      }
    }

    suggestions.sort((a, b) => b.confidence - a.confidence);

    const response: BotScreeningResponse = {
      success: true,
      suggestions: suggestions.slice(0, limit),
    };

    res.json(response);
  } catch (error) {
    console.error("Error screening strategies:", error);
    const response: BotScreeningResponse = {
      success: false,
      suggestions: [],
    };
    res.status(500).json(response);
  }
};

/**
 * Execute recommendation
 */
export const executeRecommendation: RequestHandler = async (req, res) => {
  try {
    await connectToDatabase();
    
    const { recommendationId } = req.params;
    const { executionPrice } = req.body;
    
    const recommendation = await BotRecommendation.findById(recommendationId);
    
    if (!recommendation) {
      return res.status(404).json({
        success: false,
        error: "Recommendation not found",
      });
    }
    
    if (recommendation.executed) {
      return res.status(400).json({
        success: false,
        error: "Recommendation already executed",
      });
    }
    
    // Update recommendation with execution details
    recommendation.executed = true;
    recommendation.executionPrice = executionPrice || recommendation.marketData.price;
    recommendation.executionTime = new Date();
    
    await recommendation.save();
    
    // In a real implementation, this would:
    // 1. Place actual order through Binance API (if LIVE mode)
    // 2. Create a position in the positions collection
    // 3. Set up monitoring for exit conditions
    
    res.json({
      success: true,
      message: `${recommendation.strategyConfig.mode} trade executed successfully`,
      recommendation: recommendation.toObject(),
    });
  } catch (error) {
    console.error("Error executing recommendation:", error);
    res.status(500).json({
      success: false,
      error: "Failed to execute recommendation",
      message: error instanceof Error ? error.message : "Unknown error",
    });
  }
};

/**
 * Get recommendation history
 */
export const getRecommendationHistory: RequestHandler = async (req, res) => {
  try {
    await connectToDatabase();
    
    const userId = req.query.userId as string || "default_user";
    const limit = parseInt(req.query.limit as string) || 20;
    
    const recommendations = await BotRecommendation.find({ userId })
      .sort({ timestamp: -1 })
      .limit(limit);
    
    // Calculate statistics
    const totalRecommendations = recommendations.length;
    const buySignals = recommendations.filter(r => r.recommendation === "BUY").length;
    const sellSignals = recommendations.filter(r => r.recommendation === "SELL").length;
    const holdSignals = recommendations.filter(r => r.recommendation === "HOLD").length;
    const executed = recommendations.filter(r => r.executed).length;
    const avgConfidence = recommendations.reduce((sum, r) => sum + r.confidence, 0) / totalRecommendations || 0;
    
    res.json({
      success: true,
      count: totalRecommendations,
      data: recommendations,
      statistics: {
        total: totalRecommendations,
        buySignals,
        sellSignals,
        holdSignals,
        executed,
        avgConfidence: Math.round(avgConfidence),
      },
    });
  } catch (error) {
    console.error("Error fetching recommendation history:", error);
    res.status(500).json({
      success: false,
      error: "Failed to fetch recommendation history",
      message: error instanceof Error ? error.message : "Unknown error",
    });
  }
};

/**
 * Get single recommendation by ID
 */
export const getRecommendationById: RequestHandler = async (req, res) => {
  try {
    await connectToDatabase();
    
    const { id } = req.params;
    const recommendation = await BotRecommendation.findById(id);
    
    if (!recommendation) {
      return res.status(404).json({
        success: false,
        error: "Recommendation not found",
      });
    }
    
    res.json({
      success: true,
      recommendation: recommendation.toObject(),
    });
  } catch (error) {
    console.error("Error fetching recommendation:", error);
    res.status(500).json({
      success: false,
      error: "Failed to fetch recommendation",
      message: error instanceof Error ? error.message : "Unknown error",
    });
  }
};

/**
 * Delete recommendation
 */
export const deleteRecommendation: RequestHandler = async (req, res) => {
  try {
    await connectToDatabase();
    
    const { id } = req.params;
    const recommendation = await BotRecommendation.findByIdAndDelete(id);
    
    if (!recommendation) {
      return res.status(404).json({
        success: false,
        error: "Recommendation not found",
      });
    }
    
    res.json({
      success: true,
      message: "Recommendation deleted successfully",
    });
  } catch (error) {
    console.error("Error deleting recommendation:", error);
    res.status(500).json({
      success: false,
      error: "Failed to delete recommendation",
      message: error instanceof Error ? error.message : "Unknown error",
    });
  }
};
