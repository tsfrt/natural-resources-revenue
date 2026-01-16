/**
 * Commodity LLM Context Client
 * 
 * Provides methods to get contextual information about natural resource
 * commodities using a Databricks Model Serving endpoint.
 */

import { getDatabricksConfig, databricksFetch } from './databricks-auth';

// ============================================================================
// Types
// ============================================================================

export interface CommodityContext {
  name: string;
  description: string;
  extractionMethods: string[];
  primaryUses: string[];
  marketFactors: string[];
  environmentalConsiderations: string[];
  relatedProducts: string[];
}

export interface TrendExplanation {
  summary: string;
  factors: string[];
  outlook: string;
}

export interface ChatMessage {
  role: 'system' | 'user' | 'assistant';
  content: string;
}

export interface ModelResponse {
  choices: Array<{
    message: {
      role: string;
      content: string;
    };
    finish_reason: string;
  }>;
  usage?: {
    prompt_tokens: number;
    completion_tokens: number;
    total_tokens: number;
  };
}

// ============================================================================
// System Prompts
// ============================================================================

const COMMODITY_CONTEXT_PROMPT = `You are an expert on natural resource commodities and their role in generating government revenue. Provide accurate, concise information about commodities extracted from public lands.

When asked about a commodity, structure your response as JSON with these fields:
- name: The commodity name
- description: A 2-3 sentence overview
- extractionMethods: Array of extraction techniques
- primaryUses: Array of main applications
- marketFactors: Array of factors affecting price/demand
- environmentalConsiderations: Array of environmental impacts and regulations
- relatedProducts: Array of derived products

Be factual and objective. Focus on aspects relevant to natural resource revenue.`;

const TREND_EXPLANATION_PROMPT = `You are an expert analyst of natural resource revenue trends. Explain market movements and revenue changes based on industry knowledge.

When explaining trends, consider:
- Global commodity markets and pricing
- Regulatory and policy changes
- Seasonal demand patterns
- Technological developments
- Economic conditions

Be concise and data-focused. Provide actionable insights.`;

const GENERAL_ASSISTANT_PROMPT = `You are a knowledgeable assistant specializing in natural resources, energy commodities, and government revenue from public lands.

You can help users understand:
- Different types of commodities (oil, gas, coal, minerals, renewables)
- Revenue types (royalties, rents, bonuses)
- Land classifications (federal, state, offshore, Native American)
- Industry terminology and processes
- Market dynamics and trends

Provide clear, accurate, and helpful responses. When discussing data, be specific about what the numbers represent.`;

// ============================================================================
// API Client
// ============================================================================

/**
 * Call the model serving endpoint
 */
async function callModel(
  messages: ChatMessage[],
  maxTokens: number = 500
): Promise<string> {
  const config = getDatabricksConfig();
  
  console.log('[LLM] Calling model endpoint...');
  console.log('[LLM] Model endpoint:', config.modelEndpoint);
  
  if (!config.modelEndpoint) {
    console.error('[LLM] ERROR: MODEL_ENDPOINT_NAME is not configured');
    throw new Error('MODEL_ENDPOINT_NAME is not configured');
  }

  // Databricks Model Serving endpoint URL format
  const endpointUrl = `/serving-endpoints/${config.modelEndpoint}/invocations`;
  
  const requestBody = {
    messages,
    max_tokens: maxTokens,
  };
  
  console.log('[LLM] Request URL:', endpointUrl);
  console.log('[LLM] Request body:', JSON.stringify(requestBody, null, 2));

  try {
    // Use unknown type to inspect the actual response structure
    const rawResponse = await databricksFetch<unknown>(endpointUrl, {
      method: 'POST',
      body: JSON.stringify(requestBody),
    });

    console.log('[LLM] Raw response type:', typeof rawResponse);
    console.log('[LLM] Raw response:', JSON.stringify(rawResponse, null, 2));

    // Type guard and extract content from various possible structures
    const response = rawResponse as Record<string, unknown>;
    let content = '';

    // Standard OpenAI-compatible format: { choices: [{ message: { content: "..." } }] }
    if (response.choices && Array.isArray(response.choices) && response.choices.length > 0) {
      const choice = response.choices[0] as Record<string, unknown>;
      if (choice.message && typeof choice.message === 'object') {
        const message = choice.message as Record<string, unknown>;
        if (message.content) {
          content = String(message.content);
          console.log('[LLM] Found content in choices[0].message.content');
        }
      }
      // Some models use choice.text instead
      if (!content && choice.text) {
        content = String(choice.text);
        console.log('[LLM] Found content in choices[0].text');
      }
    }

    // Alternative: { output: "..." } or { result: "..." }
    if (!content && response.output) {
      content = String(response.output);
      console.log('[LLM] Found content in output');
    }
    if (!content && response.result) {
      content = String(response.result);
      console.log('[LLM] Found content in result');
    }

    // Alternative: { predictions: [...] } (MLflow format)
    if (!content && response.predictions && Array.isArray(response.predictions)) {
      const pred = response.predictions[0];
      if (typeof pred === 'string') {
        content = pred;
      } else if (typeof pred === 'object' && pred !== null) {
        const predObj = pred as Record<string, unknown>;
        content = String(predObj.text || predObj.content || predObj.generated_text || JSON.stringify(pred));
      }
      console.log('[LLM] Found content in predictions');
    }

    // Alternative: direct string response
    if (!content && typeof rawResponse === 'string') {
      content = rawResponse;
      console.log('[LLM] Response was direct string');
    }

    console.log('[LLM] Extracted content length:', content.length);
    console.log('[LLM] Extracted content:', content.substring(0, 500));

    if (!content) {
      console.error('[LLM] ERROR: Could not extract content from response');
      console.error('[LLM] Response keys:', Object.keys(response));
      throw new Error('No content found in model response');
    }
    
    return content;
  } catch (error) {
    console.error('[LLM] ERROR calling model:', error);
    throw error;
  }
}

/**
 * Get detailed context about a commodity
 */
export async function getCommodityContext(
  commodityName: string
): Promise<CommodityContext> {
  const messages: ChatMessage[] = [
    { role: 'system', content: COMMODITY_CONTEXT_PROMPT },
    { 
      role: 'user', 
      content: `Provide detailed context about "${commodityName}" as a natural resource commodity. Return only valid JSON.` 
    },
  ];

  const response = await callModel(messages, 800);
  
  try {
    // Extract JSON from response (handle potential markdown code blocks)
    const jsonMatch = response.match(/\{[\s\S]*\}/);
    if (!jsonMatch) {
      throw new Error('No JSON found in response');
    }
    return JSON.parse(jsonMatch[0]) as CommodityContext;
  } catch {
    // Return a structured response even if parsing fails
    return {
      name: commodityName,
      description: response,
      extractionMethods: [],
      primaryUses: [],
      marketFactors: [],
      environmentalConsiderations: [],
      relatedProducts: [],
    };
  }
}

/**
 * Explain a revenue trend for a commodity
 */
export async function explainTrend(
  commodityName: string,
  trend: 'increasing' | 'decreasing' | 'stable',
  timeframe: string,
  percentChange?: number
): Promise<TrendExplanation> {
  const changeDescription = percentChange 
    ? `${trend} by ${Math.abs(percentChange).toFixed(1)}%` 
    : trend;

  const messages: ChatMessage[] = [
    { role: 'system', content: TREND_EXPLANATION_PROMPT },
    { 
      role: 'user', 
      content: `Explain why ${commodityName} revenue has been ${changeDescription} during ${timeframe}. 
      
Return a JSON object with:
- summary: One sentence summary
- factors: Array of 3-4 key factors
- outlook: Brief outlook statement` 
    },
  ];

  const response = await callModel(messages, 500);
  
  try {
    const jsonMatch = response.match(/\{[\s\S]*\}/);
    if (!jsonMatch) {
      throw new Error('No JSON found in response');
    }
    return JSON.parse(jsonMatch[0]) as TrendExplanation;
  } catch {
    return {
      summary: response,
      factors: [],
      outlook: '',
    };
  }
}

/**
 * General chat about commodities and revenue
 */
export async function chat(
  userMessage: string,
  conversationHistory: ChatMessage[] = []
): Promise<string> {
  const messages: ChatMessage[] = [
    { role: 'system', content: GENERAL_ASSISTANT_PROMPT },
    ...conversationHistory,
    { role: 'user', content: userMessage },
  ];

  return callModel(messages, 2000);
}

/**
 * Generate a brief tooltip description for a commodity
 */
export async function getTooltipContext(commodityName: string): Promise<string> {
  const messages: ChatMessage[] = [
    { 
      role: 'system', 
      content: 'You provide very brief, factual descriptions of natural resource commodities. Respond in 1-2 sentences only.' 
    },
    { 
      role: 'user', 
      content: `Briefly describe ${commodityName} and its primary revenue source.` 
    },
  ];

  return callModel(messages, 100);
}

/**
 * Compare two commodities
 */
export async function compareCommodities(
  commodity1: string,
  commodity2: string
): Promise<string> {
  const messages: ChatMessage[] = [
    { role: 'system', content: GENERAL_ASSISTANT_PROMPT },
    { 
      role: 'user', 
      content: `Compare ${commodity1} and ${commodity2} as revenue-generating natural resources. 
      
Cover:
1. Key differences in extraction
2. Market dynamics comparison
3. Revenue patterns and volatility
4. Environmental considerations

Keep the response concise but informative.` 
    },
  ];

  return callModel(messages, 2000);
}
