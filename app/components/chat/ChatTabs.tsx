'use client';

import { useState } from 'react';
import { Database, Sparkles } from 'lucide-react';
import clsx from 'clsx';
import { GenieChat } from './GenieChat';
import { CommodityExplorer } from './CommodityExplorer';

interface ChatTabsProps {
  selectedCommodity?: string;
  onCommoditySelect?: (commodity: string) => void;
}

type Tab = 'genie' | 'explore';

export function ChatTabs({ selectedCommodity, onCommoditySelect }: ChatTabsProps) {
  const [activeTab, setActiveTab] = useState<Tab>('genie');

  return (
    <div className="glass-card h-full flex flex-col overflow-hidden">
      {/* Tab Headers */}
      <div className="flex border-b border-white/5">
        <button
          onClick={() => setActiveTab('genie')}
          className={clsx(
            'flex-1 flex items-center justify-center gap-2 px-4 py-3 text-sm font-medium transition-colors',
            activeTab === 'genie'
              ? 'text-blue-400 border-b-2 border-blue-400 bg-blue-500/5'
              : 'text-gray-400 hover:text-white hover:bg-white/5'
          )}
        >
          <Database size={16} />
          Ask Data
        </button>
        <button
          onClick={() => setActiveTab('explore')}
          className={clsx(
            'flex-1 flex items-center justify-center gap-2 px-4 py-3 text-sm font-medium transition-colors',
            activeTab === 'explore'
              ? 'text-purple-400 border-b-2 border-purple-400 bg-purple-500/5'
              : 'text-gray-400 hover:text-white hover:bg-white/5'
          )}
        >
          <Sparkles size={16} />
          Learn More
        </button>
      </div>

      {/* Tab Content */}
      <div className="flex-1 overflow-hidden">
        {activeTab === 'genie' ? (
          <GenieChat />
        ) : (
          <CommodityExplorer
            selectedCommodity={selectedCommodity}
            onCommoditySelect={onCommoditySelect}
          />
        )}
      </div>
    </div>
  );
}
