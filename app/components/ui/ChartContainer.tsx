'use client';

import { ReactNode } from 'react';
import { Sparkles, Maximize2, Download } from 'lucide-react';
import clsx from 'clsx';

interface ChartContainerProps {
  title: string;
  subtitle?: string;
  children: ReactNode;
  loading?: boolean;
  hasAIInsights?: boolean;
  onAIClick?: () => void;
  onExpand?: () => void;
  onDownload?: () => void;
  className?: string;
}

export function ChartContainer({
  title,
  subtitle,
  children,
  loading = false,
  hasAIInsights = false,
  onAIClick,
  onExpand,
  onDownload,
  className,
}: ChartContainerProps) {
  return (
    <div className={clsx('glass-card flex flex-col', className)}>
      {/* Header */}
      <div className="flex items-start justify-between px-5 pt-5 pb-3">
        <div>
          <div className="flex items-center gap-2">
            <h3 className="font-semibold text-white">{title}</h3>
            {hasAIInsights && (
              <button
                onClick={onAIClick}
                className="ai-indicator hover:bg-purple-500/20 transition-colors cursor-pointer"
                title="Get AI insights"
              >
                <Sparkles size={12} />
                <span>AI</span>
              </button>
            )}
          </div>
          {subtitle && (
            <p className="text-sm text-gray-400 mt-0.5">{subtitle}</p>
          )}
        </div>

        <div className="flex items-center gap-1">
          {onDownload && (
            <button
              onClick={onDownload}
              className="p-1.5 rounded-md hover:bg-white/5 text-gray-400 hover:text-white transition-colors"
              title="Download data"
            >
              <Download size={16} />
            </button>
          )}
          {onExpand && (
            <button
              onClick={onExpand}
              className="p-1.5 rounded-md hover:bg-white/5 text-gray-400 hover:text-white transition-colors"
              title="Expand"
            >
              <Maximize2 size={16} />
            </button>
          )}
        </div>
      </div>

      {/* Content */}
      <div className="flex-1 px-5 pb-5">
        {loading ? (
          <div className="h-64 flex items-center justify-center">
            <div className="flex flex-col items-center gap-3">
              <div className="w-8 h-8 border-2 border-oil/30 border-t-oil rounded-full animate-spin" />
              <p className="text-sm text-gray-400">Loading data...</p>
            </div>
          </div>
        ) : (
          children
        )}
      </div>
    </div>
  );
}

export function ChartGrid({ children }: { children: ReactNode }) {
  return (
    <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
      {children}
    </div>
  );
}
