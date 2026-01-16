'use client';

import { useMemo } from 'react';
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  Cell,
} from 'recharts';

interface DataPoint {
  name: string;
  value: number;
  color?: string;
}

interface RevenueBarChartProps {
  data: DataPoint[];
  height?: number;
  horizontal?: boolean;
  showValues?: boolean;
  onClick?: (item: DataPoint) => void;
}

const COMMODITY_COLORS: Record<string, string> = {
  'Oil': '#F59E0B',
  'Gas': '#3B82F6',
  'Coal': '#6B7280',
  'Oil & Gas': '#EF4444',
  'NGL': '#8B5CF6',
  'Geothermal': '#10B981',
  'Wind': '#06B6D4',
  'Solar': '#FBBF24',
  'Copper': '#F97316',
  'Gold': '#FCD34D',
  'Other Coverage': '#EC4899',
  'default': '#94A3B8',
};

function formatCurrency(value: number | string | null | undefined): string {
  if (value === null || value === undefined) return '$0';
  const num = typeof value === 'string' ? parseFloat(value) : value;
  if (isNaN(num)) return '$0';
  if (Math.abs(num) >= 1e9) {
    return `$${(num / 1e9).toFixed(1)}B`;
  }
  if (Math.abs(num) >= 1e6) {
    return `$${(num / 1e6).toFixed(1)}M`;
  }
  if (Math.abs(num) >= 1e3) {
    return `$${(num / 1e3).toFixed(0)}K`;
  }
  return `$${num.toFixed(0)}`;
}

function CustomTooltip({ active, payload }: any) {
  if (!active || !payload || payload.length === 0) return null;

  const data = payload[0].payload;
  return (
    <div className="glass-card p-3">
      <p className="font-medium text-white mb-1">{data.name}</p>
      <p className="font-mono text-sm text-gray-300">
        {formatCurrency(data.value)}
      </p>
    </div>
  );
}

export function RevenueBarChart({
  data,
  height = 300,
  horizontal = false,
  showValues = false,
  onClick,
}: RevenueBarChartProps) {
  const chartData = useMemo(() => {
    return data.map(item => ({
      ...item,
      color: item.color || COMMODITY_COLORS[item.name] || COMMODITY_COLORS.default,
    }));
  }, [data]);

  const maxValue = Math.max(...data.map(d => d.value));

  if (horizontal) {
    return (
      <ResponsiveContainer width="100%" height={height}>
        <BarChart
          data={chartData}
          layout="vertical"
          margin={{ top: 10, right: 30, left: 80, bottom: 10 }}
        >
          <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.05)" horizontal={true} vertical={false} />
          <XAxis
            type="number"
            tickFormatter={formatCurrency}
            tick={{ fill: '#9CA3AF', fontSize: 11 }}
            tickLine={false}
            axisLine={{ stroke: 'rgba(255,255,255,0.1)' }}
          />
          <YAxis
            type="category"
            dataKey="name"
            tick={{ fill: '#9CA3AF', fontSize: 11 }}
            tickLine={false}
            axisLine={{ stroke: 'rgba(255,255,255,0.1)' }}
            width={75}
          />
          <Tooltip content={<CustomTooltip />} cursor={{ fill: 'rgba(255,255,255,0.05)' }} />
          <Bar
            dataKey="value"
            radius={[0, 4, 4, 0]}
            cursor={onClick ? 'pointer' : undefined}
            onClick={(data) => onClick?.(data as DataPoint)}
          >
            {chartData.map((entry, index) => (
              <Cell key={`cell-${index}`} fill={entry.color} />
            ))}
          </Bar>
        </BarChart>
      </ResponsiveContainer>
    );
  }

  return (
    <ResponsiveContainer width="100%" height={height}>
      <BarChart data={chartData} margin={{ top: 10, right: 10, left: 0, bottom: 40 }}>
        <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.05)" />
        <XAxis
          dataKey="name"
          tick={{ fill: '#9CA3AF', fontSize: 10 }}
          tickLine={false}
          axisLine={{ stroke: 'rgba(255,255,255,0.1)' }}
          angle={-45}
          textAnchor="end"
          height={60}
        />
        <YAxis
          tickFormatter={formatCurrency}
          tick={{ fill: '#9CA3AF', fontSize: 11 }}
          tickLine={false}
          axisLine={{ stroke: 'rgba(255,255,255,0.1)' }}
          width={70}
        />
        <Tooltip content={<CustomTooltip />} cursor={{ fill: 'rgba(255,255,255,0.05)' }} />
        <Bar
          dataKey="value"
          radius={[4, 4, 0, 0]}
          cursor={onClick ? 'pointer' : undefined}
          onClick={(data) => onClick?.(data as DataPoint)}
        >
          {chartData.map((entry, index) => (
            <Cell key={`cell-${index}`} fill={entry.color} />
          ))}
        </Bar>
      </BarChart>
    </ResponsiveContainer>
  );
}
