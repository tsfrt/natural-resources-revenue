import { NextRequest, NextResponse } from 'next/server';
import { chat, explainTrend, compareCommodities } from '@/lib/commodity-llm';

interface ChatMessage {
  role: 'system' | 'user' | 'assistant';
  content: string;
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { message, conversationHistory, action, params } = body;

    console.log('[Commodity Chat API] Request:', { action, message, params });

    // Handle specific actions
    if (action === 'explain-trend' && params) {
      const { commodity, trend, timeframe, percentChange } = params;
      console.log('[Commodity Chat API] Explaining trend for:', commodity);
      const explanation = await explainTrend(commodity, trend, timeframe, percentChange);
      console.log('[Commodity Chat API] Trend explanation:', JSON.stringify(explanation, null, 2));
      return NextResponse.json({ explanation });
    }

    if (action === 'compare' && params) {
      const { commodity1, commodity2 } = params;
      console.log('[Commodity Chat API] Comparing:', commodity1, 'vs', commodity2);
      const comparison = await compareCommodities(commodity1, commodity2);
      console.log('[Commodity Chat API] Comparison result:', comparison);
      return NextResponse.json({ comparison });
    }

    // Default: general chat
    if (!message || typeof message !== 'string') {
      console.log('[Commodity Chat API] ERROR: No message provided');
      return NextResponse.json(
        { error: 'Message is required' },
        { status: 400 }
      );
    }

    const history: ChatMessage[] = conversationHistory || [];
    console.log('[Commodity Chat API] Chat message:', message);
    console.log('[Commodity Chat API] History length:', history.length);
    
    const response = await chat(message, history);
    console.log('[Commodity Chat API] Chat response:', response);

    return NextResponse.json({ response });
  } catch (error) {
    console.error('[Commodity Chat API] ERROR:', error);
    return NextResponse.json(
      { error: error instanceof Error ? error.message : 'Unknown error' },
      { status: 500 }
    );
  }
}
