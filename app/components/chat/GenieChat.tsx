'use client';

import { useState, useRef, useEffect, useCallback } from 'react';
import { Send, Database, Loader2, AlertCircle, BarChart3, Sparkles, RefreshCw } from 'lucide-react';
import clsx from 'clsx';

interface QueryResult {
  columns: string[];
  data: Record<string, unknown>[];
  row_count: number;
  truncated: boolean;
}

interface Message {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  sql?: string;
  queryResults?: QueryResult;
  error?: string;
  timestamp: Date;
  status?: 'pending' | 'complete' | 'error';
  rawResponse?: Record<string, unknown>; // For debugging
}

interface GenieChatProps {
  onVisualize?: (data: QueryResult) => void;
}

function formatValue(value: unknown): string {
  if (value === null || value === undefined) return '-';
  
  // Try to parse as number if it's a string that looks like a number
  let num: number | null = null;
  if (typeof value === 'number') {
    num = value;
  } else if (typeof value === 'string' && !isNaN(parseFloat(value))) {
    num = parseFloat(value);
  }
  
  if (num !== null && !isNaN(num)) {
    if (Math.abs(num) >= 1e9) return `$${(num / 1e9).toFixed(2)}B`;
    if (Math.abs(num) >= 1e6) return `$${(num / 1e6).toFixed(2)}M`;
    if (Math.abs(num) >= 1e3) return `$${(num / 1e3).toFixed(0)}K`;
    if (Number.isInteger(num)) return num.toString();
    return num.toFixed(2);
  }
  return String(value);
}

function ResultsTable({ results }: { results: QueryResult }) {
  const maxRows = 10;
  const displayData = results.data.slice(0, maxRows);

  return (
    <div className="mt-3 overflow-x-auto">
      <table className="w-full text-sm">
        <thead>
          <tr className="border-b border-white/10">
            {results.columns.map(col => (
              <th
                key={col}
                className="px-3 py-2 text-left text-xs font-medium text-gray-400 uppercase tracking-wider"
              >
                {col}
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-y divide-white/5">
          {displayData.map((row, idx) => (
            <tr key={idx} className="hover:bg-white/5">
              {results.columns.map(col => (
                <td key={col} className="px-3 py-2 font-mono text-gray-300 whitespace-nowrap">
                  {formatValue(row[col])}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
      {results.data.length > maxRows && (
        <p className="mt-2 text-xs text-gray-500 text-center">
          Showing {maxRows} of {results.row_count} rows
          {results.truncated && ' (results truncated)'}
        </p>
      )}
    </div>
  );
}

export function GenieChat({ onVisualize }: GenieChatProps) {
  const [messages, setMessages] = useState<Message[]>([]);
  const [input, setInput] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [conversationId, setConversationId] = useState<string | null>(null);
  const [loadingStatus, setLoadingStatus] = useState<string>('');
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const abortControllerRef = useRef<AbortController | null>(null);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      if (abortControllerRef.current) {
        abortControllerRef.current.abort();
      }
    };
  }, []);

  const resetConversation = useCallback(() => {
    setConversationId(null);
    setMessages([]);
  }, []);

  const sendMessage = async () => {
    if (!input.trim() || isLoading) return;

    const userMessage: Message = {
      id: Date.now().toString(),
      role: 'user',
      content: input.trim(),
      timestamp: new Date(),
      status: 'complete',
    };

    // Add pending assistant message placeholder
    const pendingId = `${Date.now()}-assistant`;
    const pendingMessage: Message = {
      id: pendingId,
      role: 'assistant',
      content: '',
      timestamp: new Date(),
      status: 'pending',
    };

    setMessages(prev => [...prev, userMessage, pendingMessage]);
    setInput('');
    setIsLoading(true);
    setLoadingStatus('Connecting to Genie...');

    // Create abort controller for this request
    abortControllerRef.current = new AbortController();

    try {
      const endpoint = conversationId ? '/api/genie/message' : '/api/genie/start';
      const body = conversationId
        ? { conversationId, question: userMessage.content }
        : { question: userMessage.content };

      setLoadingStatus('Analyzing your question...');

      const response = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
        signal: abortControllerRef.current.signal,
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || 'Failed to get response');
      }

      // Save conversation ID for follow-ups
      if (data.conversationId) {
        setConversationId(data.conversationId);
      }

      // Debug: Log the full response to console
      console.log('[GenieChat] API response:', data);
      
      // Use text or textContent from API (both are supported)
      // Based on tsfrt/customer-360 implementation pattern
      let textContent = data.text || data.textContent || '';
      
      // If still no text, try extracting from attachments
      if (!textContent && data.message?.attachments) {
        const textParts: string[] = [];
        for (const attachment of data.message.attachments) {
          if (attachment.text?.content) {
            textParts.push(attachment.text.content);
          }
          if (attachment.query?.description) {
            textParts.push(attachment.query.description);
          }
        }
        if (textParts.length > 0) {
          textContent = textParts.join('\n').trim();
        }
      }

      // Build response content
      let content = textContent;
      if (!content) {
        if (data.queryResults && data.queryResults.data.length > 0) {
          content = `Found ${data.queryResults.row_count.toLocaleString()} results.`;
        } else if (data.sql) {
          content = 'Query executed successfully.';
        } else {
          content = 'I processed your request but have no specific response.';
        }
      }

      const assistantMessage: Message = {
        id: pendingId,
        role: 'assistant',
        content,
        sql: data.sql,
        queryResults: data.queryResults,
        timestamp: new Date(),
        status: 'complete',
        rawResponse: data, // Store for debugging
      };

      setMessages(prev => prev.map(m => m.id === pendingId ? assistantMessage : m));
    } catch (error) {
      if (error instanceof Error && error.name === 'AbortError') {
        // Request was cancelled, remove pending message
        setMessages(prev => prev.filter(m => m.id !== pendingId));
        return;
      }

      const errorMessage: Message = {
        id: pendingId,
        role: 'assistant',
        content: 'Sorry, I encountered an error processing your request.',
        error: error instanceof Error ? error.message : 'Unknown error',
        timestamp: new Date(),
        status: 'error',
      };
      setMessages(prev => prev.map(m => m.id === pendingId ? errorMessage : m));
    } finally {
      setIsLoading(false);
      setLoadingStatus('');
      abortControllerRef.current = null;
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      sendMessage();
    }
  };

  const suggestedQuestions = [
    'What is the total revenue by commodity?',
    'Show me the top 5 states by revenue',
    'What was the revenue trend over the last 5 years?',
    'Compare oil vs gas revenue',
  ];

  return (
    <div className="flex flex-col h-full">
      {/* Header */}
      <div className="flex items-center justify-between px-4 py-3 border-b border-white/5">
        <div className="flex items-center gap-3">
          <div className="flex items-center justify-center w-8 h-8 rounded-lg bg-blue-500/20">
            <Sparkles size={16} className="text-blue-400" />
          </div>
          <div>
            <h3 className="font-medium text-white">Ask Data</h3>
            <p className="text-xs text-gray-400">
              {conversationId ? 'Conversation active' : 'Natural language queries powered by Genie'}
            </p>
          </div>
        </div>
        {conversationId && (
          <button
            onClick={resetConversation}
            className="p-2 rounded-lg hover:bg-white/5 text-gray-400 hover:text-white transition-colors"
            title="Start new conversation"
          >
            <RefreshCw size={16} />
          </button>
        )}
      </div>

      {/* Messages */}
      <div className="flex-1 overflow-y-auto px-4 py-4 space-y-4">
        {messages.length === 0 && (
          <div className="text-center py-8">
            <Database size={40} className="mx-auto text-gray-600 mb-4" />
            <p className="text-gray-400 mb-4">Ask questions about your revenue data</p>
            <div className="flex flex-wrap gap-2 justify-center">
              {suggestedQuestions.map((q, idx) => (
                <button
                  key={idx}
                  onClick={() => setInput(q)}
                  className="px-3 py-1.5 text-sm rounded-full bg-surface-100 hover:bg-surface-50 text-gray-300 transition-colors"
                >
                  {q}
                </button>
              ))}
            </div>
          </div>
        )}

        {messages.map(message => (
          <div
            key={message.id}
            className={clsx(
              'chat-bubble-enter',
              message.role === 'user' ? 'flex justify-end' : ''
            )}
          >
            <div
              className={clsx(
                'max-w-[90%] rounded-xl p-4',
                message.role === 'user'
                  ? 'bg-blue-600 text-white'
                  : message.status === 'error'
                    ? 'bg-red-900/20 border border-red-500/20'
                    : 'bg-surface-100'
              )}
            >
              {/* Pending state */}
              {message.status === 'pending' && (
                <div className="flex items-center gap-3">
                  <div className="flex gap-1">
                    <div className="w-2 h-2 bg-blue-400 rounded-full animate-bounce" style={{ animationDelay: '0ms' }} />
                    <div className="w-2 h-2 bg-blue-400 rounded-full animate-bounce" style={{ animationDelay: '150ms' }} />
                    <div className="w-2 h-2 bg-blue-400 rounded-full animate-bounce" style={{ animationDelay: '300ms' }} />
                  </div>
                  <span className="text-sm text-gray-400">{loadingStatus || 'Processing...'}</span>
                </div>
              )}

              {/* Regular content */}
              {message.status !== 'pending' && (
                <p className={message.role === 'user' ? 'text-white' : 'text-gray-200'}>
                  {message.content}
                </p>
              )}

              {message.error && (
                <div className="flex items-center gap-2 mt-2 text-red-400 text-sm">
                  <AlertCircle size={14} />
                  <span>{message.error}</span>
                </div>
              )}

              {message.sql && message.status === 'complete' && (
                <details className="mt-3">
                  <summary className="text-xs text-gray-400 cursor-pointer hover:text-gray-300">
                    View SQL Query
                  </summary>
                  <pre className="mt-2 p-2 rounded bg-surface-200 text-xs text-gray-300 overflow-x-auto whitespace-pre-wrap">
                    {message.sql}
                  </pre>
                </details>
              )}

              {message.rawResponse && message.status === 'complete' && (
                <details className="mt-3">
                  <summary className="text-xs text-gray-500 cursor-pointer hover:text-gray-400">
                    Debug: View Raw Response
                  </summary>
                  <pre className="mt-2 p-2 rounded bg-surface-200 text-xs text-gray-400 overflow-x-auto whitespace-pre-wrap max-h-48 overflow-y-auto">
                    {JSON.stringify(message.rawResponse, null, 2)}
                  </pre>
                </details>
              )}

              {message.queryResults && message.status === 'complete' && (
                <>
                  <ResultsTable results={message.queryResults} />
                  {onVisualize && message.queryResults.data.length > 0 && (
                    <button
                      onClick={() => onVisualize(message.queryResults!)}
                      className="mt-3 flex items-center gap-2 px-3 py-1.5 text-sm rounded-md bg-oil/20 text-oil hover:bg-oil/30 transition-colors"
                    >
                      <BarChart3 size={14} />
                      Visualize
                    </button>
                  )}
                </>
              )}
            </div>
          </div>
        ))}

        <div ref={messagesEndRef} />
      </div>

      {/* Input */}
      <div className="p-4 border-t border-white/5">
        <div className="flex gap-2">
          <textarea
            ref={inputRef}
            value={input}
            onChange={e => setInput(e.target.value)}
            onKeyDown={handleKeyDown}
            placeholder="Ask a question about your data..."
            rows={1}
            className="flex-1 px-4 py-3 rounded-xl bg-surface-100 border border-white/5 text-white placeholder-gray-500 resize-none focus:outline-none focus:border-blue-500/50 transition-colors"
          />
          <button
            onClick={sendMessage}
            disabled={!input.trim() || isLoading}
            className={clsx(
              'px-4 rounded-xl transition-colors',
              input.trim() && !isLoading
                ? 'bg-blue-600 hover:bg-blue-500 text-white'
                : 'bg-surface-100 text-gray-500 cursor-not-allowed'
            )}
          >
            <Send size={18} />
          </button>
        </div>
      </div>
    </div>
  );
}
