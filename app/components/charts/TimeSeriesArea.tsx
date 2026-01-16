'use client';

import { useMemo } from 'react';
import {
  AreaChart,
  Area,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  Legend,
} from 'recharts';

interface DataPoint {
  Date: string;
  [key: string]: string | number;
}

interface TimeSeriesAreaProps {
  data: DataPoint[];
  dataKey?: string;
  groupBy?: string;
  height?: number;
  showLegend?: boolean;
  commodityColors?: Record<string, string>;
}

const DEFAULT_COLORS: Record<string, string> = {
  'Oil': '#F59E0B',
  'Gas': '#3B82F6',
  'Coal': '#6B7280',
  'Oil & Gas': '#EF4444',
  'NGL': '#8B5CF6',
  'Geothermal': '#10B981',
  'Wind': '#06B6D4',
  'Solar': '#FBBF24',
  'Other': '#EC4899',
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

function formatDate(dateStr: string): string {
  if (!dateStr) return '';
  
  const monthNames = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  
  // Handle MM/DD/YYYY format (e.g., "01/01/2003")
  if (dateStr.includes('/')) {
    const parts = dateStr.split('/');
    if (parts.length >= 3) {
      const month = parseInt(parts[0], 10);
      const year = parts[2];
      const monthName = monthNames[month - 1] || '';
      return `${monthName} '${year.slice(-2)}`;
    }
  }
  
  // Handle YYYY-MM-DD or YYYY-MM format
  if (dateStr.includes('-')) {
    const parts = dateStr.split('-');
    if (parts.length >= 2) {
      const year = parts[0];
      const month = parseInt(parts[1], 10);
      const monthName = monthNames[month - 1] || '';
      return `${monthName} '${year.slice(-2)}`;
    }
    // If just a year with dash separator
    if (parts.length === 1 && parts[0].length === 4) {
      return parts[0];
    }
  }
  
  // If just a 4-digit year
  if (dateStr.length === 4 && !isNaN(parseInt(dateStr, 10))) {
    return dateStr;
  }
  
  return dateStr;
}

function CustomTooltip({ active, payload, label }: any) {
  if (!active || !payload || payload.length === 0) return null;

  return (
    <div className="glass-card p-3 min-w-[180px]">
      <p className="text-sm text-gray-400 mb-2">{label}</p>
      {payload.map((entry: any, index: number) => (
        <div key={index} className="flex items-center justify-between gap-4">
          <div className="flex items-center gap-2">
            <div
              className="w-2 h-2 rounded-full"
              style={{ backgroundColor: entry.color }}
            />
            <span className="text-sm">{entry.name}</span>
          </div>
          <span className="font-mono text-sm text-white">
            {formatCurrency(entry.value)}
          </span>
        </div>
      ))}
    </div>
  );
}

export function TimeSeriesArea({
  data,
  dataKey = 'TotalRevenue',
  groupBy,
  height = 300,
  showLegend = true,
  commodityColors = DEFAULT_COLORS,
}: TimeSeriesAreaProps) {
  // Debug: log sample dates
  if (data.length > 0) {
    console.log('[TimeSeriesArea] Sample dates:', data.slice(0, 3).map(d => d.Date));
  }

  // Transform data if grouping is needed
  const chartData = useMemo(() => {
    if (!groupBy) {
      return data;
    }

    // Pivot data by groupBy field
    const grouped = new Map<string, Record<string, number>>();
    const categories = new Set<string>();

    data.forEach(row => {
      const date = row.Date as string;
      const category = row[groupBy] as string;
      const value = row[dataKey] as number;

      if (!grouped.has(date)) {
        grouped.set(date, {});
      }
      grouped.get(date)![category] = (grouped.get(date)![category] || 0) + value;
      categories.add(category);
    });

    return Array.from(grouped.entries())
      .map(([date, values]) => ({
        Date: date,
        ...values,
      }))
      .sort((a, b) => a.Date.localeCompare(b.Date));
  }, [data, groupBy, dataKey]);

  const categories = useMemo(() => {
    if (!groupBy) return [dataKey];
    const cats = new Set<string>();
    data.forEach(row => {
      if (row[groupBy]) cats.add(row[groupBy] as string);
    });
    return Array.from(cats).sort();
  }, [data, groupBy, dataKey]);

  const getColor = (category: string) => {
    return commodityColors[category] || DEFAULT_COLORS[category] || DEFAULT_COLORS.default;
  };

  return (
    <ResponsiveContainer width="100%" height={height}>
      <AreaChart data={chartData} margin={{ top: 10, right: 10, left: 0, bottom: 0 }}>
        <defs>
          {categories.map(cat => (
            <linearGradient key={cat} id={`gradient-${cat}`} x1="0" y1="0" x2="0" y2="1">
              <stop offset="5%" stopColor={getColor(cat)} stopOpacity={0.3} />
              <stop offset="95%" stopColor={getColor(cat)} stopOpacity={0} />
            </linearGradient>
          ))}
        </defs>
        <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.05)" />
        <XAxis
          dataKey="Date"
          tick={{ fill: '#9CA3AF', fontSize: 11 }}
          tickLine={false}
          axisLine={{ stroke: 'rgba(255,255,255,0.1)' }}
          tickFormatter={formatDate}
          interval="preserveStartEnd"
          minTickGap={50}
        />
        <YAxis
          tickFormatter={formatCurrency}
          tick={{ fill: '#9CA3AF', fontSize: 11 }}
          tickLine={false}
          axisLine={{ stroke: 'rgba(255,255,255,0.1)' }}
          width={70}
        />
        <Tooltip content={<CustomTooltip />} />
        {showLegend && (
          <Legend
            wrapperStyle={{ paddingTop: 20 }}
            formatter={(value) => <span className="text-sm text-gray-300">{value}</span>}
          />
        )}
        {categories.map((cat, idx) => (
          <Area
            key={cat}
            type="monotone"
            dataKey={groupBy ? cat : dataKey}
            name={cat}
            stroke={getColor(cat)}
            fill={`url(#gradient-${cat})`}
            strokeWidth={2}
            stackId={groupBy ? '1' : undefined}
          />
        ))}
      </AreaChart>
    </ResponsiveContainer>
  );
}
