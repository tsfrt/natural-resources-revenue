'use client';

import { useState, useRef, useEffect } from 'react';
import { Send, Sparkles, Loader2, AlertCircle, BookOpen, ArrowRight } from 'lucide-react';
import clsx from 'clsx';

interface Message {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  timestamp: Date;
}

interface CommodityContext {
  name: string;
  description: string;
  extractionMethods: string[];
  primaryUses: string[];
  marketFactors: string[];
  environmentalConsiderations: string[];
  relatedProducts: string[];
}

interface CommodityExplorerProps {
  selectedCommodity?: string;
  onCommoditySelect?: (commodity: string) => void;
}

function CommodityInfoCard({ context }: { context: CommodityContext }) {
  return (
    <div className="space-y-4">
      <div>
        <h4 className="text-sm font-medium text-white mb-2">Overview</h4>
        <p className="text-sm text-gray-300">{context.description}</p>
      </div>

      {context.extractionMethods.length > 0 && (
        <div>
          <h4 className="text-sm font-medium text-white mb-2">Extraction Methods</h4>
          <ul className="space-y-1">
            {context.extractionMethods.map((method, idx) => (
              <li key={idx} className="flex items-start gap-2 text-sm text-gray-300">
                <ArrowRight size={12} className="mt-1.5 text-oil shrink-0" />
                {method}
              </li>
            ))}
          </ul>
        </div>
      )}

      {context.primaryUses.length > 0 && (
        <div>
          <h4 className="text-sm font-medium text-white mb-2">Primary Uses</h4>
          <div className="flex flex-wrap gap-2">
            {context.primaryUses.map((use, idx) => (
              <span
                key={idx}
                className="px-2 py-1 text-xs rounded-full bg-surface-200 text-gray-300"
              >
                {use}
              </span>
            ))}
          </div>
        </div>
      )}

      {context.marketFactors.length > 0 && (
        <div>
          <h4 className="text-sm font-medium text-white mb-2">Market Factors</h4>
          <ul className="space-y-1">
            {context.marketFactors.map((factor, idx) => (
              <li key={idx} className="flex items-start gap-2 text-sm text-gray-300">
                <ArrowRight size={12} className="mt-1.5 text-gas shrink-0" />
                {factor}
              </li>
            ))}
          </ul>
        </div>
      )}

      {context.environmentalConsiderations.length > 0 && (
        <div>
          <h4 className="text-sm font-medium text-white mb-2">Environmental Considerations</h4>
          <ul className="space-y-1">
            {context.environmentalConsiderations.map((consideration, idx) => (
              <li key={idx} className="flex items-start gap-2 text-sm text-gray-300">
                <ArrowRight size={12} className="mt-1.5 text-renewable shrink-0" />
                {consideration}
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}

export function CommodityExplorer({ selectedCommodity, onCommoditySelect }: CommodityExplorerProps) {
  const [messages, setMessages] = useState<Message[]>([]);
  const [input, setInput] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [commodityContext, setCommodityContext] = useState<CommodityContext | null>(null);
  const [isLoadingContext, setIsLoadingContext] = useState(false);
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const conversationHistory = useRef<Array<{ role: 'user' | 'assistant'; content: string }>>([]);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  // Load commodity context when selected
  useEffect(() => {
    if (selectedCommodity) {
      loadCommodityContext(selectedCommodity);
    }
  }, [selectedCommodity]);

  const loadCommodityContext = async (commodity: string) => {
    setIsLoadingContext(true);
    try {
      const response = await fetch(`/api/commodity/context?commodity=${encodeURIComponent(commodity)}`);
      const data = await response.json();
      if (data.context) {
        setCommodityContext(data.context);
      }
    } catch (error) {
      console.error('Failed to load commodity context:', error);
    } finally {
      setIsLoadingContext(false);
    }
  };

  const sendMessage = async () => {
    if (!input.trim() || isLoading) return;

    const userMessage: Message = {
      id: Date.now().toString(),
      role: 'user',
      content: input.trim(),
      timestamp: new Date(),
    };

    setMessages(prev => [...prev, userMessage]);
    setInput('');
    setIsLoading(true);

    // Add to conversation history
    conversationHistory.current.push({
      role: 'user',
      content: userMessage.content,
    });

    try {
      const response = await fetch('/api/commodity/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          message: userMessage.content,
          conversationHistory: conversationHistory.current.slice(-10), // Keep last 10 messages
        }),
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || 'Failed to get response');
      }

      const assistantMessage: Message = {
        id: `${Date.now()}-assistant`,
        role: 'assistant',
        content: data.response,
        timestamp: new Date(),
      };

      // Add to conversation history
      conversationHistory.current.push({
        role: 'assistant',
        content: data.response,
      });

      setMessages(prev => [...prev, assistantMessage]);
    } catch (error) {
      const errorMessage: Message = {
        id: `${Date.now()}-error`,
        role: 'assistant',
        content: `Sorry, I encountered an error: ${error instanceof Error ? error.message : 'Unknown error'}`,
        timestamp: new Date(),
      };
      setMessages(prev => [...prev, errorMessage]);
    } finally {
      setIsLoading(false);
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      sendMessage();
    }
  };

  const quickTopics = [
    'Tell me about natural gas extraction',
    'What factors affect oil prices?',
    'Explain royalties vs rents',
    'Compare offshore and onshore drilling',
  ];

  return (
    <div className="flex flex-col h-full">
      {/* Header */}
      <div className="flex items-center gap-3 px-4 py-3 border-b border-white/5">
        <div className="flex items-center justify-center w-8 h-8 rounded-lg bg-purple-500/20">
          <Sparkles size={16} className="text-purple-400" />
        </div>
        <div>
          <h3 className="font-medium text-white">Learn More</h3>
          <p className="text-xs text-gray-400">AI-powered commodity insights</p>
        </div>
      </div>

      {/* Content */}
      <div className="flex-1 overflow-y-auto">
        {/* Commodity Context Card */}
        {selectedCommodity && (
          <div className="p-4 border-b border-white/5">
            <div className="flex items-center gap-2 mb-3">
              <BookOpen size={16} className="text-oil" />
              <h3 className="font-medium text-white">{selectedCommodity}</h3>
              {isLoadingContext && <Loader2 size={14} className="animate-spin text-gray-400" />}
            </div>
            {commodityContext && <CommodityInfoCard context={commodityContext} />}
          </div>
        )}

        {/* Messages */}
        <div className="px-4 py-4 space-y-4">
          {messages.length === 0 && !selectedCommodity && (
            <div className="text-center py-8">
              <Sparkles size={40} className="mx-auto text-gray-600 mb-4" />
              <p className="text-gray-400 mb-4">
                Learn about natural resource commodities and revenue
              </p>
              <div className="flex flex-wrap gap-2 justify-center">
                {quickTopics.map((topic, idx) => (
                  <button
                    key={idx}
                    onClick={() => setInput(topic)}
                    className="px-3 py-1.5 text-sm rounded-full bg-surface-100 hover:bg-surface-50 text-gray-300 transition-colors"
                  >
                    {topic}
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
                    ? 'bg-purple-600 text-white'
                    : 'bg-surface-100'
                )}
              >
                <p className={clsx(
                  'whitespace-pre-wrap',
                  message.role === 'user' ? 'text-white' : 'text-gray-200'
                )}>
                  {message.content}
                </p>
              </div>
            </div>
          ))}

          {isLoading && (
            <div className="flex items-center gap-2 text-gray-400">
              <Loader2 size={16} className="animate-spin" />
              <span className="text-sm">Thinking...</span>
            </div>
          )}

          <div ref={messagesEndRef} />
        </div>
      </div>

      {/* Input */}
      <div className="p-4 border-t border-white/5">
        <div className="flex gap-2">
          <textarea
            value={input}
            onChange={e => setInput(e.target.value)}
            onKeyDown={handleKeyDown}
            placeholder="Ask about commodities, revenue, or industry topics..."
            rows={1}
            className="flex-1 px-4 py-3 rounded-xl bg-surface-100 border border-white/5 text-white placeholder-gray-500 resize-none focus:outline-none focus:border-purple-500/50 transition-colors"
          />
          <button
            onClick={sendMessage}
            disabled={!input.trim() || isLoading}
            className={clsx(
              'px-4 rounded-xl transition-colors',
              input.trim() && !isLoading
                ? 'bg-purple-600 hover:bg-purple-500 text-white'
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
