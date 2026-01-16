'use client';

import { useState, useEffect, useCallback } from 'react';
import { DollarSign, Mountain, MapPin, Layers, Sparkles, AlertCircle } from 'lucide-react';
import { Header } from './components/ui/Header';
import { MetricCard, MetricCardGrid } from './components/ui/MetricCard';
import { FilterPanel } from './components/ui/FilterPanel';
import { ChartContainer, ChartGrid } from './components/ui/ChartContainer';
import { TimeSeriesArea } from './components/charts/TimeSeriesArea';
import { RevenueBarChart } from './components/charts/RevenueBarChart';
import { RevenueMap } from './components/charts/RevenueMap';
import { ForecastChart } from './components/charts/ForecastChart';
import { SankeyFlow } from './components/charts/SankeyFlow';
import { CommoditySunburst } from './components/charts/CommoditySunburst';
import { FullScreenMap } from './components/charts/FullScreenMap';
import { ChatTabs } from './components/chat/ChatTabs';

// Types for API responses
interface Summary {
  totalRevenue: number;
  commodityCount: number;
  stateCount: number;
  latestDate: string;
}

interface TimeSeriesData {
  Date: string;
  Commodity: string;
  TotalRevenue: number;
  [key: string]: string | number;
}

interface CommodityData {
  name: string;
  value: number;
}

interface StateData {
  State: string;
  TotalRevenue: number;
}

interface FlowData {
  LandClass: string;
  Commodity: string;
  RevenueType: string;
  Revenue: number;
}

interface ForecastData {
  date: string;
  value: number;
  isForecast: boolean;
  lowerBound?: number;
  upperBound?: number;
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
  return `$${(num / 1e3).toFixed(0)}K`;
}

// API fetch helper
async function fetchData<T>(url: string): Promise<T> {
  const response = await fetch(url);
  if (!response.ok) {
    throw new Error(`API error: ${response.status}`);
  }
  const json = await response.json();
  return json.data;
}

export default function Dashboard() {
  const [activeTab, setActiveTab] = useState<'dashboard' | 'chat' | 'map'>('dashboard');
  const [selectedCommodity, setSelectedCommodity] = useState<string | undefined>();
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  
  // Filter state
  const [commodities, setCommodities] = useState<string[]>([]);
  const [states, setStates] = useState<string[]>([]);
  const [selectedCommodities, setSelectedCommodities] = useState<string[]>([]);
  const [selectedStates, setSelectedStates] = useState<string[]>([]);
  const [dateRange, setDateRange] = useState({ start: '2019-01', end: '2024-12' });

  // Data state
  const [summary, setSummary] = useState<Summary>({
    totalRevenue: 0,
    commodityCount: 0,
    stateCount: 0,
    latestDate: '-',
  });
  const [timeSeriesData, setTimeSeriesData] = useState<TimeSeriesData[]>([]);
  const [commodityData, setCommodityData] = useState<CommodityData[]>([]);
  const [stateData, setStateData] = useState<StateData[]>([]);
  const [flowData, setFlowData] = useState<FlowData[]>([]);
  const [forecastData, setForecastData] = useState<ForecastData[]>([]);

  // Fetch all data on mount
  useEffect(() => {
    async function loadData() {
      setLoading(true);
      setError(null);

      try {
        // Fetch all data in parallel
        const [
          summaryData,
          timeSeriesResult,
          commodityResult,
          stateResult,
          flowResult,
          forecastResult,
          commoditiesList,
          statesList,
        ] = await Promise.all([
          fetchData<Summary>('/api/revenue?type=summary'),
          fetchData<TimeSeriesData[]>('/api/revenue?type=time-series'),
          fetchData<Array<{ Commodity: string; TotalRevenue: number }>>('/api/revenue?type=by-commodity'),
          fetchData<StateData[]>('/api/revenue?type=by-state'),
          fetchData<FlowData[]>('/api/revenue?type=flow'),
          fetch('/api/forecast').then(r => r.json()),
          fetchData<string[]>('/api/revenue?type=commodities'),
          fetchData<string[]>('/api/revenue?type=states'),
        ]);

        setSummary(summaryData);
        setTimeSeriesData(timeSeriesResult);
        
        // Transform commodity data for bar chart
        setCommodityData(
          commodityResult.map(c => ({
            name: c.Commodity,
            value: c.TotalRevenue,
          }))
        );
        
        setStateData(stateResult);
        setFlowData(flowResult);
        setForecastData(forecastResult.data || []);
        setCommodities(commoditiesList);
        setStates(statesList);

      } catch (err) {
        console.error('Failed to load data:', err);
        setError(err instanceof Error ? err.message : 'Failed to load data');
      } finally {
        setLoading(false);
      }
    }

    loadData();
  }, []);

  const handleCommoditySelect = useCallback((commodity: string) => {
    setSelectedCommodity(commodity);
  }, []);

  const handleStateClick = useCallback((state: string) => {
    console.log('State clicked:', state);
    // Could open a drill-down view or filter
  }, []);

  const handleResetFilters = useCallback(() => {
    setSelectedCommodities([]);
    setSelectedStates([]);
    setDateRange({ start: '2019-01', end: '2024-12' });
  }, []);

  if (activeTab === 'map') {
    return (
      <div className="h-screen flex flex-col">
        <Header activeTab={activeTab} onTabChange={setActiveTab} />
        <main className="flex-1 relative overflow-hidden">
          {loading ? (
            <div className="absolute inset-0 flex items-center justify-center bg-surface-100">
              <div className="flex flex-col items-center gap-4">
                <div className="animate-spin rounded-full h-12 w-12 border-4 border-amber-400 border-t-transparent" />
                <p className="text-gray-400">Loading map data...</p>
              </div>
            </div>
          ) : (
            <FullScreenMap stateData={stateData} />
          )}
        </main>
      </div>
    );
  }

  if (activeTab === 'chat') {
    return (
      <div className="min-h-screen flex flex-col">
        <Header activeTab={activeTab} onTabChange={setActiveTab} />
        <main className="flex-1 max-w-4xl mx-auto w-full p-4">
          <div className="h-[calc(100vh-120px)]">
            <ChatTabs
              selectedCommodity={selectedCommodity}
              onCommoditySelect={handleCommoditySelect}
            />
          </div>
        </main>
      </div>
    );
  }

  // Show error state
  if (error && !loading) {
    return (
      <div className="min-h-screen flex flex-col">
        <Header activeTab={activeTab} onTabChange={setActiveTab} />
        <main className="flex-1 flex items-center justify-center">
          <div className="glass-card p-8 max-w-md text-center">
            <AlertCircle size={48} className="mx-auto text-red-400 mb-4" />
            <h2 className="text-xl font-semibold text-white mb-2">Failed to Load Data</h2>
            <p className="text-gray-400 mb-4">{error}</p>
            <button
              onClick={() => window.location.reload()}
              className="px-4 py-2 rounded-lg bg-oil hover:bg-oil-light text-white transition-colors"
            >
              Retry
            </button>
          </div>
        </main>
      </div>
    );
  }

  return (
    <div className="min-h-screen flex flex-col">
      <Header activeTab={activeTab} onTabChange={setActiveTab} />
      
      <main className="flex-1">
        <div className="max-w-[1800px] mx-auto px-4 sm:px-6 lg:px-8 py-6 space-y-6">
          {/* Filters */}
          <FilterPanel
            commodities={commodities}
            states={states}
            selectedCommodities={selectedCommodities}
            selectedStates={selectedStates}
            dateRange={dateRange}
            onCommoditiesChange={setSelectedCommodities}
            onStatesChange={setSelectedStates}
            onDateRangeChange={setDateRange}
            onReset={handleResetFilters}
          />

          {/* Key Metrics */}
          <MetricCardGrid>
            <MetricCard
              title="Total Revenue"
              value={formatCurrency(summary.totalRevenue)}
              subtitle="All time"
              icon={<DollarSign size={24} />}
              accentColor="oil"
              loading={loading}
            />
            <MetricCard
              title="Active Commodities"
              value={summary.commodityCount}
              subtitle="Unique types"
              icon={<Mountain size={24} />}
              accentColor="gas"
              loading={loading}
            />
            <MetricCard
              title="States with Revenue"
              value={summary.stateCount}
              subtitle="Across the US"
              icon={<MapPin size={24} />}
              accentColor="renewable"
              loading={loading}
            />
            <MetricCard
              title="Latest Data"
              value={summary.latestDate || '-'}
              subtitle="Most recent period"
              icon={<Layers size={24} />}
              loading={loading}
            />
          </MetricCardGrid>

          {/* Main Charts Row */}
          <div className="grid grid-cols-1 xl:grid-cols-3 gap-4">
            {/* Revenue Trend - Takes 2 columns */}
            <div className="xl:col-span-2">
              <ChartContainer
                title="Revenue Trend by Commodity"
                subtitle="Monthly revenue breakdown"
                hasAIInsights
                onAIClick={() => {
                  setActiveTab('chat');
                  setSelectedCommodity('Oil');
                }}
                loading={loading}
              >
                {timeSeriesData.length > 0 ? (
                  <TimeSeriesArea
                    data={timeSeriesData}
                    dataKey="TotalRevenue"
                    groupBy="Commodity"
                    height={350}
                  />
                ) : (
                  <div className="h-[350px] flex items-center justify-center text-gray-400">
                    No data available
                  </div>
                )}
              </ChartContainer>
            </div>

            {/* Revenue by Commodity */}
            <ChartContainer
              title="Revenue by Commodity"
              subtitle="Total revenue distribution"
              loading={loading}
            >
              {commodityData.length > 0 ? (
                <RevenueBarChart
                  data={commodityData}
                  height={350}
                  horizontal
                  onClick={(item) => handleCommoditySelect(item.name)}
                />
              ) : (
                <div className="h-[350px] flex items-center justify-center text-gray-400">
                  No data available
                </div>
              )}
            </ChartContainer>
          </div>

          {/* Second Row - Forecast and Map */}
          <ChartGrid>
            <ChartContainer
              title="Revenue Forecast"
              subtitle="Projected revenue with 95% confidence interval"
              hasAIInsights
              loading={loading}
            >
              {forecastData.length > 0 ? (
                <ForecastChart
                  data={forecastData}
                  height={350}
                  showConfidenceBands
                />
              ) : (
                <div className="h-[350px] flex items-center justify-center text-gray-400">
                  No forecast data available
                </div>
              )}
            </ChartContainer>

            <ChartContainer
              title="Geographic Distribution"
              subtitle="Revenue by state"
              loading={loading}
            >
              {stateData.length > 0 ? (
                <RevenueMap
                  data={stateData}
                  height={350}
                  onStateClick={handleStateClick}
                />
              ) : (
                <div className="h-[350px] flex items-center justify-center text-gray-400">
                  No state data available
                </div>
              )}
            </ChartContainer>
          </ChartGrid>

          {/* Third Row - Sankey and Sunburst */}
          <ChartGrid>
            <ChartContainer
              title="Revenue Flow Explorer"
              subtitle="Land Class → Commodity → Revenue Type"
              hasAIInsights
              onAIClick={() => setActiveTab('chat')}
              loading={loading}
            >
              {flowData.length > 0 ? (
                <SankeyFlow
                  data={flowData}
                  height={400}
                  onNodeClick={(node, type) => {
                    if (type === 'commodity') {
                      handleCommoditySelect(node);
                    }
                  }}
                />
              ) : (
                <div className="h-[400px] flex items-center justify-center text-gray-400">
                  No flow data available
                </div>
              )}
            </ChartContainer>

            <ChartContainer
              title="Commodity Breakdown"
              subtitle="Hierarchical revenue distribution"
              hasAIInsights
              onAIClick={() => setActiveTab('chat')}
              loading={loading}
            >
              {commodityData.length > 0 ? (
                <CommoditySunburst
                  data={commodityData.map(c => ({
                    Commodity: c.name,
                    TotalRevenue: c.value,
                  }))}
                  height={400}
                  onSelect={handleCommoditySelect}
                />
              ) : (
                <div className="h-[400px] flex items-center justify-center text-gray-400">
                  No commodity data available
                </div>
              )}
            </ChartContainer>
          </ChartGrid>

          {/* AI Context Floating Button */}
          {selectedCommodity && (
            <div className="fixed bottom-6 right-6 z-40">
              <button
                onClick={() => setActiveTab('chat')}
                className="flex items-center gap-2 px-4 py-3 rounded-full bg-purple-600 hover:bg-purple-500 text-white shadow-lg shadow-purple-500/25 transition-all hover:scale-105"
              >
                <Sparkles size={18} />
                <span>Learn about {selectedCommodity}</span>
              </button>
            </div>
          )}
        </div>
      </main>
    </div>
  );
}
