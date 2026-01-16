/**
 * Databricks Genie Conversation API Client
 * 
 * Provides methods to interact with Genie Spaces for natural language
 * data queries.
 */

import { getDatabricksConfig, databricksFetch } from './databricks-auth';

// ============================================================================
// Types
// ============================================================================

export interface GenieMessage {
  id: string;
  conversation_id: string;
  content?: string;
  status: 'SUBMITTED' | 'FILTERING_CONTEXT' | 'ASKING_AI' | 'EXECUTING_QUERY' | 'COMPLETED' | 'FAILED';
  created_at: string;
  query_result?: {
    statement_id: string;
    row_count: number;
  };
  attachments?: GenieAttachment[];
  error?: {
    message: string;
  };
  // Additional fields that might contain text response
  reply?: string;
  response?: string;
  result?: string;
}

export interface GenieAttachment {
  id: string;
  type: 'QUERY' | 'TEXT' | string; // Allow other types
  query?: {
    query: string;
    description?: string;
  };
  text?: {
    content: string;
  };
  // Some responses might have content directly on attachment
  content?: string;
}

export interface GenieConversation {
  id: string;
  space_id: string;
  title: string;
  created_at: string;
}

export interface StartConversationResponse {
  conversation_id: string;
  message_id: string;
  message: GenieMessage;
}

export interface SendMessageResponse {
  message_id: string;
  message: GenieMessage;
}

export interface QueryResultRow {
  [key: string]: unknown;
}

export interface QueryResult {
  columns: string[];
  data: QueryResultRow[];
  row_count: number;
  truncated: boolean;
}

export interface GenieResponse {
  conversationId: string;
  messageId: string;
  message: GenieMessage;
  queryResults?: QueryResult;
  sql?: string;
  textContent?: string;
}

// ============================================================================
// API Client
// ============================================================================

/**
 * Start a new conversation with a question
 */
export async function startConversation(question: string): Promise<StartConversationResponse> {
  const config = getDatabricksConfig();
  
  if (!config.genieSpaceId) {
    throw new Error('GENIE_SPACE_ID is not configured');
  }

  const response = await databricksFetch<StartConversationResponse>(
    `/api/2.0/genie/spaces/${config.genieSpaceId}/start-conversation`,
    {
      method: 'POST',
      body: JSON.stringify({ content: question }),
    }
  );

  return response;
}

/**
 * Send a follow-up message in an existing conversation
 */
export async function sendMessage(
  conversationId: string,
  question: string
): Promise<SendMessageResponse> {
  const config = getDatabricksConfig();

  const response = await databricksFetch<SendMessageResponse>(
    `/api/2.0/genie/spaces/${config.genieSpaceId}/conversations/${conversationId}/messages`,
    {
      method: 'POST',
      body: JSON.stringify({ content: question }),
    }
  );

  return response;
}

/**
 * Get the status and details of a message
 */
export async function getMessage(
  conversationId: string,
  messageId: string
): Promise<GenieMessage> {
  const config = getDatabricksConfig();

  return databricksFetch<GenieMessage>(
    `/api/2.0/genie/spaces/${config.genieSpaceId}/conversations/${conversationId}/messages/${messageId}`
  );
}

/**
 * Get query results from a message attachment
 */
export async function getQueryResult(
  conversationId: string,
  messageId: string,
  attachmentId: string
): Promise<QueryResult> {
  const config = getDatabricksConfig();

  const response = await databricksFetch<{
    statement_response: {
      manifest: {
        schema: {
          columns: Array<{ name: string; type_name: string }>;
        };
        total_row_count: number;
        truncated: boolean;
      };
      result: {
        data_array: unknown[][];
      };
    };
  }>(
    `/api/2.0/genie/spaces/${config.genieSpaceId}/conversations/${conversationId}/messages/${messageId}/attachments/${attachmentId}/query-result`
  );

  const columns = response.statement_response.manifest.schema.columns.map(c => c.name);
  const data = response.statement_response.result.data_array.map(row => {
    const obj: QueryResultRow = {};
    columns.forEach((col, idx) => {
      obj[col] = row[idx];
    });
    return obj;
  });

  return {
    columns,
    data,
    row_count: response.statement_response.manifest.total_row_count,
    truncated: response.statement_response.manifest.truncated,
  };
}

/**
 * Poll a message until it completes or fails
 */
export async function pollMessageUntilComplete(
  conversationId: string,
  messageId: string,
  maxAttempts: number = 120,
  intervalMs: number = 2000,
  onStatusUpdate?: (status: string) => void
): Promise<GenieMessage> {
  const inProgressStates = ['SUBMITTED', 'FILTERING_CONTEXT', 'ASKING_AI', 'EXECUTING_QUERY'];
  
  for (let attempt = 0; attempt < maxAttempts; attempt++) {
    const message = await getMessage(conversationId, messageId);
    
    // Log for debugging
    console.log(`[Genie Poll] Attempt ${attempt + 1}, Status: ${message.status}`);
    if (message.attachments) {
      console.log(`[Genie Poll] Attachments:`, JSON.stringify(message.attachments, null, 2));
    }
    
    // Report status for progress tracking
    if (onStatusUpdate) {
      onStatusUpdate(message.status);
    }
    
    
      // Handle FAILED status
      if (message.status === 'FAILED') {
        const errorMsg = message.error?.message || 'Genie query failed';
        throw new Error(errorMsg);
      }
      if (message.status === 'COMPLETED') {

      console.log(`[Genie Poll] Final message:`, JSON.stringify(message, null, 2));
      return message;
    
      }
    
    // Exponential backoff: start at intervalMs, max at 5s
    const delay = Math.min(intervalMs * Math.pow(1.2, Math.floor(attempt / 5)), 5000);
    await new Promise(resolve => setTimeout(resolve, delay));
  }
  
  throw new Error('Timeout waiting for Genie response (exceeded 4 minutes)');
}

/**
 * Extract text content from message attachments
 * Based on working implementation from tsfrt/customer-360
 */
function extractTextContent(message: GenieMessage): string | undefined {
  const textParts: string[] = [];
  
  // Check attachments - iterate through ALL and collect text
  if (message.attachments && message.attachments.length > 0) {
    for (const attachment of message.attachments) {
      // Check for text attachment content
      if (attachment.text?.content) {
        textParts.push(attachment.text.content);
      }
      // Also check direct content property
      if (attachment.content) {
        textParts.push(attachment.content);
      }
      // If there's a query attachment with description, include it
      if (attachment.query?.description) {
        textParts.push(attachment.query.description);
      }
    }
  }
  
  // Fall back to direct content on message
  if (textParts.length === 0 && message.content && message.content.trim()) {
    return message.content;
  }
  
  return textParts.length > 0 ? textParts.join('\n').trim() : undefined;
}

/**
 * Extract SQL query from message attachments
 */
function extractSqlQuery(message: GenieMessage): string | undefined {
  if (!message.attachments) return undefined;
  
  const queryAttachment = message.attachments.find(a => a.type === 'QUERY');
  return queryAttachment?.query?.query;
}

/**
 * High-level function to ask a question and get complete results
 */
export async function askGenie(
  question: string,
  conversationId?: string,
  onStatusUpdate?: (status: string) => void
): Promise<GenieResponse> {
  // Start new conversation or send message to existing one
  let response: { conversation_id?: string; message_id: string; message: GenieMessage };
  
  if (conversationId) {
    const msgResponse = await sendMessage(conversationId, question);
    response = {
      conversation_id: conversationId,
      message_id: msgResponse.message_id,
      message: msgResponse.message,
    };
  } else {
    const convResponse = await startConversation(question);
    response = {
      conversation_id: convResponse.conversation_id,
      message_id: convResponse.message_id,
      message: convResponse.message,
    };
  }

  const convId = conversationId || response.conversation_id!;

  // Poll until complete
  const completedMessage = await pollMessageUntilComplete(
    convId,
    response.message_id,
    120,
    2000,
    onStatusUpdate
  );

  // Extract text content
  const textContent = extractTextContent(completedMessage);
  
  // Extract SQL query
  const sql = extractSqlQuery(completedMessage);

  // Get query results if available
  let queryResults: QueryResult | undefined;
  if (completedMessage.status === 'COMPLETED' && completedMessage.attachments) {
    const queryAttachment = completedMessage.attachments.find(a => a.type === 'QUERY');
    if (queryAttachment) {
      try {
        queryResults = await getQueryResult(convId, response.message_id, queryAttachment.id);
      } catch (error) {
        console.error('Failed to fetch query results:', error);
        // Continue without results - the SQL is still useful
      }
    }
  }

  return {
    conversationId: convId,
    messageId: response.message_id,
    message: completedMessage,
    queryResults,
    sql,
    textContent,
  };
}
