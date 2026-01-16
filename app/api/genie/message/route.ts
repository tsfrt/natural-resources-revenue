import { NextRequest, NextResponse } from 'next/server';
import { askGenie } from '@/lib/genie';

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { conversationId, question } = body;

    if (!conversationId || typeof conversationId !== 'string') {
      return NextResponse.json(
        { error: 'Conversation ID is required' },
        { status: 400 }
      );
    }

    if (!question || typeof question !== 'string') {
      return NextResponse.json(
        { error: 'Question is required' },
        { status: 400 }
      );
    }

    // Use askGenie with existing conversation ID for follow-up
    const response = await askGenie(question, conversationId);

    // Log the full response for debugging
    console.log('[Genie API] Follow-up response:', JSON.stringify(response, null, 2));

    // Return response with both 'text' and 'textContent' for compatibility
    return NextResponse.json({
      conversationId: response.conversationId,
      messageId: response.messageId,
      message: response.message,
      queryResults: response.queryResults,
      sql: response.sql,
      text: response.textContent, // For compatibility with tsfrt/customer-360 pattern
      textContent: response.textContent,
      status: response.message.status,
    });
  } catch (error) {
    console.error('Genie message error:', error);
    return NextResponse.json(
      { error: error instanceof Error ? error.message : 'Unknown error' },
      { status: 500 }
    );
  }
}
