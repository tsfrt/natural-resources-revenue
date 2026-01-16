'use client';

import { ReactNode } from 'react';
import { TrendingUp, TrendingDown, Minus } from 'lucide-react';
import clsx from 'clsx';

interface MetricCardProps {
  title: string;
  value: string | number;
  subtitle?: string;
  trend?: {
    direction: 'up' | 'down' | 'neutral';
    value: string;
  };
  icon?: ReactNode;
  accentColor?: 'oil' | 'gas' | 'coal' | 'renewable' | 'default';
  loading?: boolean;
}

const accentStyles = {
  oil: 'border-l-oil glow-oil',
  gas: 'border-l-gas glow-gas',
  coal: 'border-l-coal glow-coal',
  renewable: 'border-l-renewable glow-renewable',
  default: 'border-l-white/20',
};

const trendColors = {
  up: 'text-emerald-400',
  down: 'text-red-400',
  neutral: 'text-gray-400',
};

export function MetricCard({
  title,
  value,
  subtitle,
  trend,
  icon,
  accentColor = 'default',
  loading = false,
}: MetricCardProps) {
  if (loading) {
    return (
      <div className="glass-card p-5 border-l-4 border-l-white/10">
        <div className="shimmer h-4 w-24 rounded mb-3" />
        <div className="shimmer h-8 w-32 rounded mb-2" />
        <div className="shimmer h-3 w-20 rounded" />
      </div>
    );
  }

  return (
    <div
      className={clsx(
        'glass-card-hover p-5 border-l-4 transition-all duration-300',
        accentStyles[accentColor]
      )}
    >
      <div className="flex items-start justify-between">
        <div className="flex-1">
          <p className="data-label mb-1">{title}</p>
          <p className="data-value">{value}</p>
          {subtitle && (
            <p className="text-xs text-gray-500 mt-1">{subtitle}</p>
          )}
        </div>
        {icon && (
          <div className="text-gray-400 opacity-60">{icon}</div>
        )}
      </div>
      
      {trend && (
        <div className={clsx('flex items-center gap-1 mt-3 text-sm', trendColors[trend.direction])}>
          {trend.direction === 'up' && <TrendingUp size={14} />}
          {trend.direction === 'down' && <TrendingDown size={14} />}
          {trend.direction === 'neutral' && <Minus size={14} />}
          <span className="font-mono">{trend.value}</span>
        </div>
      )}
    </div>
  );
}

export function MetricCardGrid({ children }: { children: ReactNode }) {
  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
      {children}
    </div>
  );
}
