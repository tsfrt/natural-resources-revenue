'use client';

import { Mountain, MessageSquare, BarChart3, Map } from 'lucide-react';
import clsx from 'clsx';

interface HeaderProps {
  activeTab: 'dashboard' | 'chat' | 'map';
  onTabChange: (tab: 'dashboard' | 'chat' | 'map') => void;
}

export function Header({ activeTab, onTabChange }: HeaderProps) {
  return (
    <header className="sticky top-0 z-50 glass-card rounded-none border-t-0 border-x-0">
      <div className="max-w-[1800px] mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex items-center justify-between h-16">
          {/* Logo & Title */}
          <div className="flex items-center gap-3">
            <div className="flex items-center justify-center w-10 h-10 rounded-lg bg-gradient-to-br from-oil to-gas">
              <Mountain size={22} className="text-white" />
            </div>
            <div>
              <h1 className="font-semibold text-lg text-white leading-tight">
                Natural Resources Revenue
              </h1>
              <p className="text-xs text-gray-400">
                BLM Public Lands Data Dashboard
              </p>
            </div>
          </div>

          {/* Navigation Tabs */}
          <nav className="flex items-center gap-1 p-1 rounded-lg bg-surface-200/50">
            <button
              onClick={() => onTabChange('dashboard')}
              className={clsx(
                'flex items-center gap-2 px-4 py-2 rounded-md text-sm font-medium transition-all',
                activeTab === 'dashboard'
                  ? 'bg-white/10 text-white'
                  : 'text-gray-400 hover:text-white hover:bg-white/5'
              )}
            >
              <BarChart3 size={16} />
              Dashboard
            </button>
            <button
              onClick={() => onTabChange('map')}
              className={clsx(
                'flex items-center gap-2 px-4 py-2 rounded-md text-sm font-medium transition-all',
                activeTab === 'map'
                  ? 'bg-white/10 text-white'
                  : 'text-gray-400 hover:text-white hover:bg-white/5'
              )}
            >
              <Map size={16} />
              Map Explorer
            </button>
            <button
              onClick={() => onTabChange('chat')}
              className={clsx(
                'flex items-center gap-2 px-4 py-2 rounded-md text-sm font-medium transition-all',
                activeTab === 'chat'
                  ? 'bg-white/10 text-white'
                  : 'text-gray-400 hover:text-white hover:bg-white/5'
              )}
            >
              <MessageSquare size={16} />
              AI Assistant
            </button>
          </nav>

          {/* Status Indicator */}
          <div className="flex items-center gap-2">
            <div className="pulse-dot w-2 h-2 rounded-full bg-emerald-400" />
            <span className="text-xs text-gray-400">Live Data</span>
          </div>
        </div>
      </div>
    </header>
  );
}
