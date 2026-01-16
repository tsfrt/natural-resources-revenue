'use client';

import { useMemo } from 'react';
import {
  ComposedChart,
  Area,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  Legend,
  ReferenceLine,
} from 'recharts';

interface ForecastPoint {
  date: string;
  value: number;
  isForecast: boolean;
  lowerBound?: number;
  upperBound?: number;
}

interface ForecastChartProps {
  data: ForecastPoint[];
  height?: number;
  showConfidenceBands?: boolean;
  accentColor?: string;
}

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

  const data = payload[0]?.payload;
  const isForecast = data?.isForecast;

  return (
    <div className="glass-card p-3 min-w-[200px]">
      <div className="flex items-center gap-2 mb-2">
        <p className="text-sm text-gray-400">{label}</p>
        {isForecast && (
          <span className="px-1.5 py-0.5 text-xs rounded bg-purple-500/20 text-purple-300">
            Forecast
          </span>
        )}
      </div>
      <p className="font-mono text-lg text-white">
        {formatCurrency(data?.value || 0)}
      </p>
      {isForecast && data?.lowerBound !== undefined && data?.upperBound !== undefined && (
        <p className="text-xs text-gray-400 mt-1">
          Range: {formatCurrency(data.lowerBound)} - {formatCurrency(data.upperBound)}
        </p>
      )}
    </div>
  );
}

export function ForecastChart({
  data,
  height = 350,
  showConfidenceBands = true,
  accentColor = '#F59E0B',
}: ForecastChartProps) {
  // Debug logging
  console.log('[ForecastChart] Input data length:', data.length);
  if (data.length > 0) {
    console.log('[ForecastChart] First item:', data[0]);
    console.log('[ForecastChart] Last item:', data[data.length - 1]);
  }

  // Split data into historical and forecast
  const { historicalData, forecastData, splitPoint } = useMemo(() => {
    const historical = data.filter(d => !d.isForecast);
    const forecast = data.filter(d => d.isForecast);
    const split = historical.length > 0 ? historical[historical.length - 1].date : '';
    console.log('[ForecastChart] Historical count:', historical.length, 'Forecast count:', forecast.length);
    return { historicalData: historical, forecastData: forecast, splitPoint: split };
  }, [data]);

  // Prepare chart data with confidence bands
  const chartData = useMemo(() => {
    const transformed = data.map(d => {
      // Parse value - might come as string from API
      let rawValue = d.value;
      if (typeof rawValue === 'string') {
        rawValue = parseFloat(rawValue);
      }
      const safeValue = (typeof rawValue === 'number' && !isNaN(rawValue) && isFinite(rawValue)) ? rawValue : 0;
      
      // Parse bounds too
      let safeLower = d.lowerBound;
      let safeUpper = d.upperBound;
      if (typeof safeLower === 'string') safeLower = parseFloat(safeLower);
      if (typeof safeUpper === 'string') safeUpper = parseFloat(safeUpper);
      
      return {
        ...d,
        value: safeValue,
        lowerBound: safeLower,
        upperBound: safeUpper,
        // For confidence band area
        confidenceRange: d.isForecast && safeLower !== undefined && safeUpper !== undefined
          ? [safeLower, safeUpper]
          : undefined,
        // Keep value for continuous line, add separate fields for styling
        historicalValue: !d.isForecast ? safeValue : null,
        forecastValue: d.isForecast ? safeValue : null,
      };
    });
    if (transformed.length > 0) {
      const validValues = transformed.map(d => d.value).filter(v => typeof v === 'number' && !isNaN(v) && v > 0);
      console.log('[ForecastChart] Transformed first:', transformed[0]);
      console.log('[ForecastChart] Max value:', validValues.length > 0 ? Math.max(...validValues) : 0);
      console.log('[ForecastChart] Values > 0:', validValues.length);
      console.log('[ForecastChart] Historical count:', transformed.filter(t => t.historicalValue !== null && t.historicalValue > 0).length);
      console.log('[ForecastChart] Forecast count:', transformed.filter(t => t.forecastValue !== null).length);
    }
    return transformed;
  }, [data]);

  // Calculate Y-axis domain (use chartData which has parsed values)
  const yDomain = useMemo((): [number, number] => {
    if (chartData.length === 0) return [0, 100];
    
    const values = chartData
      .map(d => d.value)
      .filter((v): v is number => v != null && typeof v === 'number' && !isNaN(v) && isFinite(v) && v > 0);
    
    const upperBounds = chartData
      .filter(d => d.upperBound != null)
      .map(d => d.upperBound as number)
      .filter((v): v is number => typeof v === 'number' && !isNaN(v) && isFinite(v));
    
    const allValues = [...values, ...upperBounds];
    
    if (allValues.length === 0) return [0, 100];
    
    const max = Math.max(...allValues);
    
    if (!isFinite(max) || isNaN(max) || max === 0) return [0, 100];
    
    return [0, max * 1.1]; // Add 10% padding
  }, [chartData]);

  return (
    <ResponsiveContainer width="100%" height={height}>
      <ComposedChart data={chartData} margin={{ top: 20, right: 20, left: 0, bottom: 10 }}>
        <defs>
          <linearGradient id="historicalGradient" x1="0" y1="0" x2="0" y2="1">
            <stop offset="5%" stopColor={accentColor} stopOpacity={0.3} />
            <stop offset="95%" stopColor={accentColor} stopOpacity={0} />
          </linearGradient>
          <linearGradient id="forecastGradient" x1="0" y1="0" x2="0" y2="1">
            <stop offset="5%" stopColor="#8B5CF6" stopOpacity={0.2} />
            <stop offset="95%" stopColor="#8B5CF6" stopOpacity={0} />
          </linearGradient>
        </defs>

        <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.05)" />

        <XAxis
          dataKey="date"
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
          domain={yDomain}
        />

        <Tooltip content={<CustomTooltip />} />

        <Legend
          wrapperStyle={{ paddingTop: 20 }}
          formatter={(value) => (
            <span className="text-sm text-gray-300">{value}</span>
          )}
        />

        {/* Forecast/Historical split line */}
        {splitPoint && (
          <ReferenceLine
            x={splitPoint}
            stroke="rgba(255,255,255,0.2)"
            strokeDasharray="5 5"
            label={{
              value: 'Forecast →',
              position: 'top',
              fill: '#9CA3AF',
              fontSize: 11,
            }}
          />
        )}

        {/* Confidence band for forecast */}
        {showConfidenceBands && (
          <Area
            dataKey="confidenceRange"
            stroke="none"
            fill="#8B5CF6"
            fillOpacity={0.1}
            name="95% Confidence"
          />
        )}

        {/* Main line showing all values */}
        <Area
          type="monotone"
          dataKey="value"
          stroke={accentColor}
          fill="url(#historicalGradient)"
          strokeWidth={2}
          name="Historical"
          connectNulls={true}
        />

        {/* Forecast overlay (dashed line for forecast portion) */}
        <Line
          type="monotone"
          dataKey="forecastValue"
          stroke="#8B5CF6"
          strokeWidth={3}
          strokeDasharray="5 5"
          dot={{ fill: '#8B5CF6', strokeWidth: 0, r: 4 }}
          name="Forecast"
          connectNulls={true}
        />
      </ComposedChart>
    </ResponsiveContainer>
  );
}
