import { NextRequest, NextResponse } from 'next/server';
import { getCommodityTimeSeries } from '@/lib/databricks-sql';

interface TimeSeriesPoint {
  date: string;
  value: number;
}

interface ForecastPoint extends TimeSeriesPoint {
  isForecast: boolean;
  lowerBound?: number;
  upperBound?: number;
}

/**
 * Parse a date string and return a valid Date object
 * Handles various formats: MM/DD/YYYY, YYYY-MM, YYYY-MM-DD, YYYY, etc.
 */
function parseDate(dateStr: string): Date | null {
  if (!dateStr) return null;
  
  // Handle MM/DD/YYYY format (e.g., "01/01/2003")
  if (dateStr.includes('/')) {
    const parts = dateStr.split('/');
    if (parts.length >= 3) {
      const month = parseInt(parts[0], 10) - 1; // JS months are 0-indexed
      const day = parseInt(parts[1], 10);
      const year = parseInt(parts[2], 10);
      const date = new Date(year, month, day);
      if (!isNaN(date.getTime())) return date;
    }
  }
  
  // Try parsing as-is first (handles ISO format)
  let date = new Date(dateStr);
  if (!isNaN(date.getTime())) return date;
  
  // Try YYYY-MM format
  if (/^\d{4}-\d{2}$/.test(dateStr)) {
    date = new Date(dateStr + '-01');
    if (!isNaN(date.getTime())) return date;
  }
  
  // Try YYYY format (assume January)
  if (/^\d{4}$/.test(dateStr)) {
    date = new Date(dateStr + '-01-01');
    if (!isNaN(date.getTime())) return date;
  }
  
  return null;
}

/**
 * Format a date to YYYY-MM string
 */
function formatDateToMonth(date: Date): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  return `${year}-${month}`;
}

/**
 * Simple exponential smoothing forecast
 */
function exponentialSmoothing(
  data: TimeSeriesPoint[],
  periods: number,
  alpha: number = 0.3
): ForecastPoint[] {
  if (data.length === 0) return [];

  // Calculate smoothed values
  const smoothed: number[] = [data[0].value];
  for (let i = 1; i < data.length; i++) {
    smoothed.push(alpha * data[i].value + (1 - alpha) * smoothed[i - 1]);
  }

  // Calculate error for confidence intervals
  const errors = data.map((d, i) => Math.abs(d.value - smoothed[i]));
  const avgError = errors.reduce((a, b) => a + b, 0) / errors.length;
  const stdError = Math.sqrt(
    errors.reduce((sum, e) => sum + Math.pow(e - avgError, 2), 0) / errors.length
  );

  // Generate forecast
  const result: ForecastPoint[] = data.map((d, i) => ({
    date: d.date,
    value: d.value,
    isForecast: false,
  }));

  // Add forecast points
  const lastSmoothed = smoothed[smoothed.length - 1];
  const lastDate = parseDate(data[data.length - 1].date);
  
  if (!lastDate) {
    return result; // Can't generate forecast without valid last date
  }

  for (let i = 1; i <= periods; i++) {
    const forecastDate = new Date(lastDate);
    forecastDate.setMonth(forecastDate.getMonth() + i);
    const dateStr = formatDateToMonth(forecastDate);

    // Confidence interval widens over time
    const intervalMultiplier = 1.96 * Math.sqrt(i);
    
    result.push({
      date: dateStr,
      value: lastSmoothed,
      isForecast: true,
      lowerBound: Math.max(0, lastSmoothed - stdError * intervalMultiplier),
      upperBound: lastSmoothed + stdError * intervalMultiplier,
    });
  }

  return result;
}

/**
 * Simple moving average forecast
 */
function movingAverageForecast(
  data: TimeSeriesPoint[],
  periods: number,
  windowSize: number = 3
): ForecastPoint[] {
  if (data.length < windowSize) return data.map(d => ({ ...d, isForecast: false }));

  const result: ForecastPoint[] = data.map(d => ({
    date: d.date,
    value: d.value,
    isForecast: false,
  }));

  // Calculate trend from last window
  const lastWindow = data.slice(-windowSize);
  const movingAvg = lastWindow.reduce((sum, d) => sum + d.value, 0) / windowSize;

  // Calculate variance for confidence intervals
  const variance = lastWindow.reduce(
    (sum, d) => sum + Math.pow(d.value - movingAvg, 2),
    0
  ) / windowSize;
  const stdDev = Math.sqrt(variance);

  // Generate forecast
  const lastDate = parseDate(data[data.length - 1].date);
  
  if (!lastDate) {
    return result; // Can't generate forecast without valid last date
  }

  for (let i = 1; i <= periods; i++) {
    const forecastDate = new Date(lastDate);
    forecastDate.setMonth(forecastDate.getMonth() + i);
    const dateStr = formatDateToMonth(forecastDate);

    const intervalMultiplier = 1.96 * Math.sqrt(i);

    result.push({
      date: dateStr,
      value: movingAvg,
      isForecast: true,
      lowerBound: Math.max(0, movingAvg - stdDev * intervalMultiplier),
      upperBound: movingAvg + stdDev * intervalMultiplier,
    });
  }

  return result;
}

export async function GET(request: NextRequest) {
  const searchParams = request.nextUrl.searchParams;
  const commodity = searchParams.get('commodity');
  const periods = parseInt(searchParams.get('periods') || '12', 10);
  const method = searchParams.get('method') || 'exponential';

  console.log('[Forecast API] Request:', { commodity, periods, method });

  try {
    const timeSeries = await getCommodityTimeSeries();
    console.log('[Forecast API] Time series rows:', timeSeries.length);
    
    if (timeSeries.length > 0) {
      console.log('[Forecast API] Sample date format:', timeSeries[0].Date);
    }

    // Filter by commodity if specified
    const filtered = commodity
      ? timeSeries.filter(d => d.Commodity === commodity)
      : timeSeries;

    console.log('[Forecast API] Filtered rows:', filtered.length);

    // Aggregate by date if no commodity filter
    // Note: TotalRevenue might come as string from database, so parse it
    const aggregated = new Map<string, number>();
    for (const row of filtered) {
      const existing = aggregated.get(row.Date) || 0;
      const revenue = typeof row.TotalRevenue === 'string' 
        ? parseFloat(row.TotalRevenue) 
        : row.TotalRevenue;
      if (!isNaN(revenue)) {
        aggregated.set(row.Date, existing + revenue);
      }
    }

    const data: TimeSeriesPoint[] = Array.from(aggregated.entries())
      .map(([date, value]) => ({ date, value }))
      .filter(d => !isNaN(d.value) && isFinite(d.value))
      .sort((a, b) => {
        const dateA = parseDate(a.date);
        const dateB = parseDate(b.date);
        if (!dateA || !dateB) return 0;
        return dateA.getTime() - dateB.getTime();
      });

    console.log('[Forecast API] Aggregated data points:', data.length);
    if (data.length > 0) {
      console.log('[Forecast API] First data point:', data[0]);
      console.log('[Forecast API] Last data point:', data[data.length - 1]);
      console.log('[Forecast API] Sample TotalRevenue type:', typeof filtered[0]?.TotalRevenue);
    }

    // Generate forecast
    const forecast = method === 'moving-average'
      ? movingAverageForecast(data, periods)
      : exponentialSmoothing(data, periods);

    console.log('[Forecast API] Forecast points:', forecast.length);

    return NextResponse.json({
      commodity: commodity || 'All Commodities',
      method,
      data: forecast,
    });
  } catch (error) {
    console.error('[Forecast API] ERROR:', error);
    return NextResponse.json(
      { error: error instanceof Error ? error.message : 'Unknown error' },
      { status: 500 }
    );
  }
}
