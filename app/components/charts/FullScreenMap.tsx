'use client';

import { useState, useMemo, useCallback, useEffect } from 'react';
import {
  ComposableMap,
  Geographies,
  Geography,
  ZoomableGroup,
} from 'react-simple-maps';
import { scaleQuantile, scaleLog } from 'd3-scale';
import { MapPin, ZoomIn, ZoomOut, RotateCcw, Loader2, ChevronRight, X } from 'lucide-react';

const STATES_GEO_URL = 'https://cdn.jsdelivr.net/npm/us-atlas@3/states-10m.json';
const COUNTIES_GEO_URL = 'https://cdn.jsdelivr.net/npm/us-atlas@3/counties-10m.json';

interface StateRevenue {
  State: string;
  TotalRevenue: number;
}

interface CountyRevenue {
  State: string;
  County: string;
  FIPSCode: number;
  TotalRevenue: number;
}

interface FullScreenMapProps {
  stateData: StateRevenue[];
}

// State name to abbreviation mapping
const STATE_ABBR: Record<string, string> = {
  'Alabama': 'AL', 'Alaska': 'AK', 'Arizona': 'AZ', 'Arkansas': 'AR',
  'California': 'CA', 'Colorado': 'CO', 'Connecticut': 'CT', 'Delaware': 'DE',
  'Florida': 'FL', 'Georgia': 'GA', 'Hawaii': 'HI', 'Idaho': 'ID',
  'Illinois': 'IL', 'Indiana': 'IN', 'Iowa': 'IA', 'Kansas': 'KS',
  'Kentucky': 'KY', 'Louisiana': 'LA', 'Maine': 'ME', 'Maryland': 'MD',
  'Massachusetts': 'MA', 'Michigan': 'MI', 'Minnesota': 'MN', 'Mississippi': 'MS',
  'Missouri': 'MO', 'Montana': 'MT', 'Nebraska': 'NE', 'Nevada': 'NV',
  'New Hampshire': 'NH', 'New Jersey': 'NJ', 'New Mexico': 'NM', 'New York': 'NY',
  'North Carolina': 'NC', 'North Dakota': 'ND', 'Ohio': 'OH', 'Oklahoma': 'OK',
  'Oregon': 'OR', 'Pennsylvania': 'PA', 'Rhode Island': 'RI', 'South Carolina': 'SC',
  'South Dakota': 'SD', 'Tennessee': 'TN', 'Texas': 'TX', 'Utah': 'UT',
  'Vermont': 'VT', 'Virginia': 'VA', 'Washington': 'WA', 'West Virginia': 'WV',
  'Wisconsin': 'WI', 'Wyoming': 'WY',
};

const ABBR_TO_STATE = Object.fromEntries(
  Object.entries(STATE_ABBR).map(([k, v]) => [v, k])
);

// State FIPS codes
const STATE_FIPS: Record<string, string> = {
  'Alabama': '01', 'Alaska': '02', 'Arizona': '04', 'Arkansas': '05',
  'California': '06', 'Colorado': '08', 'Connecticut': '09', 'Delaware': '10',
  'Florida': '12', 'Georgia': '13', 'Hawaii': '15', 'Idaho': '16',
  'Illinois': '17', 'Indiana': '18', 'Iowa': '19', 'Kansas': '20',
  'Kentucky': '21', 'Louisiana': '22', 'Maine': '23', 'Maryland': '24',
  'Massachusetts': '25', 'Michigan': '26', 'Minnesota': '27', 'Mississippi': '28',
  'Missouri': '29', 'Montana': '30', 'Nebraska': '31', 'Nevada': '32',
  'New Hampshire': '33', 'New Jersey': '34', 'New Mexico': '35', 'New York': '36',
  'North Carolina': '37', 'North Dakota': '38', 'Ohio': '39', 'Oklahoma': '40',
  'Oregon': '41', 'Pennsylvania': '42', 'Rhode Island': '44', 'South Carolina': '45',
  'South Dakota': '46', 'Tennessee': '47', 'Texas': '48', 'Utah': '49',
  'Vermont': '50', 'Virginia': '51', 'Washington': '53', 'West Virginia': '54',
  'Wisconsin': '55', 'Wyoming': '56',
};

function formatCurrency(value: number | string | null | undefined): string {
  if (value === null || value === undefined) return '$0';
  const num = typeof value === 'string' ? parseFloat(value) : value;
  if (isNaN(num)) return '$0';
  if (Math.abs(num) >= 1e9) {
    return `$${(num / 1e9).toFixed(2)}B`;
  }
  if (Math.abs(num) >= 1e6) {
    return `$${(num / 1e6).toFixed(2)}M`;
  }
  if (Math.abs(num) >= 1e3) {
    return `$${(num / 1e3).toFixed(0)}K`;
  }
  return `$${num.toFixed(0)}`;
}

export function FullScreenMap({ stateData }: FullScreenMapProps) {
  const [hoveredState, setHoveredState] = useState<string | null>(null);
  const [hoveredCounty, setHoveredCounty] = useState<{ name: string; state: string; revenue: number } | null>(null);
  const [tooltipPos, setTooltipPos] = useState({ x: 0, y: 0 });
  const [selectedState, setSelectedState] = useState<string | null>(null);
  const [countyData, setCountyData] = useState<CountyRevenue[]>([]);
  const [loadingCounties, setLoadingCounties] = useState(false);
  const [zoom, setZoom] = useState(1);
  const [center, setCenter] = useState<[number, number]>([-96, 38]);

  // Fetch county data on mount
  useEffect(() => {
    async function fetchCountyData() {
      setLoadingCounties(true);
      try {
        const response = await fetch('/api/revenue/county');
        const json = await response.json();
        setCountyData(json.data || []);
      } catch (error) {
        console.error('Failed to fetch county data:', error);
      } finally {
        setLoadingCounties(false);
      }
    }
    fetchCountyData();
  }, []);

  // Create lookup by state name
  const revenueByState = useMemo(() => {
    const map = new Map<string, number>();
    stateData.forEach(d => {
      const fullName = ABBR_TO_STATE[d.State] || d.State;
      map.set(fullName, typeof d.TotalRevenue === 'string' ? parseFloat(d.TotalRevenue) : d.TotalRevenue);
    });
    return map;
  }, [stateData]);

  // Create lookup by county FIPS code
  const revenueByCounty = useMemo(() => {
    const map = new Map<string, { revenue: number; name: string; state: string }>();
    countyData.forEach(d => {
      if (d.FIPSCode) {
        const fips = String(d.FIPSCode).padStart(5, '0');
        const revenue = typeof d.TotalRevenue === 'string' ? parseFloat(d.TotalRevenue) : d.TotalRevenue;
        map.set(fips, { revenue, name: d.County, state: d.State });
      }
    });
    return map;
  }, [countyData]);

  // Get top counties for selected state
  const topCountiesForState = useMemo(() => {
    if (!selectedState) return [];
    return countyData
      .filter(c => c.State === selectedState || ABBR_TO_STATE[c.State] === selectedState)
      .sort((a, b) => {
        const aRev = typeof a.TotalRevenue === 'string' ? parseFloat(a.TotalRevenue) : a.TotalRevenue;
        const bRev = typeof b.TotalRevenue === 'string' ? parseFloat(b.TotalRevenue) : b.TotalRevenue;
        return bRev - aRev;
      })
      .slice(0, 10);
  }, [countyData, selectedState]);

  // Create color scales
  const stateColorScale = useMemo(() => {
    const values = stateData
      .map(d => typeof d.TotalRevenue === 'string' ? parseFloat(d.TotalRevenue) : d.TotalRevenue)
      .filter(v => v > 0);
    if (values.length === 0) return () => '#1a1a2e';
    
    return scaleQuantile<string>()
      .domain(values)
      .range([
        '#0c1929',
        '#162d4a',
        '#1e4166',
        '#2a5c8f',
        '#3778b2',
        '#4a96cf',
        '#66b5e5',
        '#F59E0B',
      ]);
  }, [stateData]);

  const countyColorScale = useMemo(() => {
    const values = countyData
      .map(d => typeof d.TotalRevenue === 'string' ? parseFloat(d.TotalRevenue) : d.TotalRevenue)
      .filter(v => v > 0);
    if (values.length === 0) return () => '#1a1a2e';
    
    return scaleQuantile<string>()
      .domain(values)
      .range([
        '#0f1c2d',
        '#1a3350',
        '#264a73',
        '#336196',
        '#4078b9',
        '#528fdc',
        '#6ca6ef',
        '#F59E0B',
      ]);
  }, [countyData]);

  const handleMouseMove = useCallback((event: React.MouseEvent) => {
    setTooltipPos({ x: event.clientX, y: event.clientY });
  }, []);

  const handleZoomIn = () => setZoom(z => Math.min(z * 1.5, 8));
  const handleZoomOut = () => setZoom(z => Math.max(z / 1.5, 1));
  const handleReset = () => {
    setZoom(1);
    setCenter([-96, 38]);
    setSelectedState(null);
  };

  const handleStateClick = (stateName: string) => {
    setSelectedState(stateName);
    // Get state center for zooming
    const stateFips = STATE_FIPS[stateName];
    if (stateFips) {
      // Approximate state centers (you could use a more precise lookup)
      setZoom(4);
      // Center would depend on state, using default for now
    }
  };

  const getStateRevenue = (stateName: string) => {
    return revenueByState.get(stateName) || 0;
  };

  const selectedStateRevenue = selectedState ? getStateRevenue(selectedState) : 0;
  const totalCountyRevenue = topCountiesForState.reduce((sum, c) => {
    const rev = typeof c.TotalRevenue === 'string' ? parseFloat(c.TotalRevenue) : c.TotalRevenue;
    return sum + rev;
  }, 0);

  return (
    <div className="relative w-full h-full bg-gradient-to-b from-surface-100 to-surface-200" onMouseMove={handleMouseMove}>
      {/* Map */}
      <ComposableMap
        projection="geoAlbersUsa"
        projectionConfig={{ scale: 1200 }}
        style={{ width: '100%', height: '100%' }}
      >
        <ZoomableGroup
          center={center}
          zoom={zoom}
        >
          {/* Counties layer (show when zoomed in) */}
          {zoom > 2 && (
            <Geographies geography={COUNTIES_GEO_URL}>
              {({ geographies }) =>
                geographies.map(geo => {
                  const fips = (geo as { id?: string }).id || '';
                  const countyInfo = revenueByCounty.get(fips);
                  const revenue = countyInfo?.revenue || 0;
                  const isHovered = hoveredCounty?.name === countyInfo?.name && hoveredCounty?.state === countyInfo?.state;

                  return (
                    <Geography
                      key={geo.rsmKey}
                      geography={geo}
                      fill={revenue > 0 ? countyColorScale(revenue) : '#0d1520'}
                      stroke="#1a2a3d"
                      strokeWidth={0.2}
                      style={{
                        default: {
                          outline: 'none',
                          transition: 'fill 0.2s ease',
                        },
                        hover: {
                          fill: '#F59E0B',
                          outline: 'none',
                          cursor: 'pointer',
                        },
                        pressed: {
                          outline: 'none',
                        },
                      }}
                      onMouseEnter={() => {
                        if (countyInfo) {
                          setHoveredCounty({
                            name: countyInfo.name,
                            state: countyInfo.state,
                            revenue: countyInfo.revenue,
                          });
                        }
                      }}
                      onMouseLeave={() => setHoveredCounty(null)}
                    />
                  );
                })
              }
            </Geographies>
          )}

          {/* States layer */}
          <Geographies geography={STATES_GEO_URL}>
            {({ geographies }) =>
              geographies.map(geo => {
                const stateName = geo.properties.name;
                const revenue = getStateRevenue(stateName);
                const isHovered = hoveredState === stateName;
                const isSelected = selectedState === stateName;

                return (
                  <Geography
                    key={geo.rsmKey}
                    geography={geo}
                    fill={zoom > 2 ? 'transparent' : (revenue > 0 ? stateColorScale(revenue) : '#0d1520')}
                    stroke={isSelected ? '#F59E0B' : '#1a2a3d'}
                    strokeWidth={isSelected ? 2 : zoom > 2 ? 1 : 0.5}
                    style={{
                      default: {
                        outline: 'none',
                        transition: 'all 0.2s ease',
                      },
                      hover: {
                        fill: zoom > 2 ? 'transparent' : '#F59E0B',
                        stroke: '#F59E0B',
                        strokeWidth: 2,
                        outline: 'none',
                        cursor: 'pointer',
                      },
                      pressed: {
                        outline: 'none',
                      },
                    }}
                    onMouseEnter={() => setHoveredState(stateName)}
                    onMouseLeave={() => setHoveredState(null)}
                    onClick={() => handleStateClick(stateName)}
                  />
                );
              })
            }
          </Geographies>
        </ZoomableGroup>
      </ComposableMap>

      {/* State/County Tooltip */}
      {(hoveredState || hoveredCounty) && (
        <div
          className="fixed z-50 pointer-events-none"
          style={{
            left: tooltipPos.x + 15,
            top: tooltipPos.y - 10,
          }}
        >
          <div className="glass-card p-4 min-w-[200px] backdrop-blur-xl">
            {hoveredCounty ? (
              <>
                <div className="flex items-center gap-2 mb-2">
                  <MapPin size={14} className="text-amber-400" />
                  <span className="text-xs text-gray-400 uppercase tracking-wide">County</span>
                </div>
                <p className="font-semibold text-white text-lg">{hoveredCounty.name}</p>
                <p className="text-sm text-gray-400 mb-2">{hoveredCounty.state}</p>
                <div className="pt-2 border-t border-white/10">
                  <p className="text-xs text-gray-400">Total Revenue</p>
                  <p className="font-mono text-xl text-amber-400">
                    {formatCurrency(hoveredCounty.revenue)}
                  </p>
                </div>
              </>
            ) : hoveredState ? (
              <>
                <div className="flex items-center gap-2 mb-2">
                  <MapPin size={14} className="text-amber-400" />
                  <span className="text-xs text-gray-400 uppercase tracking-wide">State</span>
                </div>
                <p className="font-semibold text-white text-lg">{hoveredState}</p>
                <p className="text-sm text-gray-400 mb-2">{STATE_ABBR[hoveredState] || ''}</p>
                <div className="pt-2 border-t border-white/10">
                  <p className="text-xs text-gray-400">Total Revenue</p>
                  <p className="font-mono text-xl text-amber-400">
                    {formatCurrency(getStateRevenue(hoveredState))}
                  </p>
                </div>
                <p className="text-xs text-gray-500 mt-2">Click to explore counties</p>
              </>
            ) : null}
          </div>
        </div>
      )}

      {/* Zoom Controls */}
      <div className="absolute top-4 right-4 flex flex-col gap-2">
        <button
          onClick={handleZoomIn}
          className="p-2 rounded-lg glass-card hover:bg-white/10 transition-colors"
          title="Zoom In"
        >
          <ZoomIn size={20} className="text-white" />
        </button>
        <button
          onClick={handleZoomOut}
          className="p-2 rounded-lg glass-card hover:bg-white/10 transition-colors"
          title="Zoom Out"
        >
          <ZoomOut size={20} className="text-white" />
        </button>
        <button
          onClick={handleReset}
          className="p-2 rounded-lg glass-card hover:bg-white/10 transition-colors"
          title="Reset View"
        >
          <RotateCcw size={20} className="text-white" />
        </button>
      </div>

      {/* Legend */}
      <div className="absolute bottom-4 left-4 glass-card p-4 backdrop-blur-xl">
        <p className="text-xs text-gray-400 mb-3 uppercase tracking-wide">Revenue Intensity</p>
        <div className="flex items-center gap-2">
          <span className="text-xs text-gray-500">Low</span>
          <div className="flex h-4 rounded overflow-hidden">
            {['#0c1929', '#1e4166', '#3778b2', '#66b5e5', '#F59E0B'].map((color, i) => (
              <div
                key={i}
                className="w-8 h-full"
                style={{ backgroundColor: color }}
              />
            ))}
          </div>
          <span className="text-xs text-gray-500">High</span>
        </div>
        <p className="text-xs text-gray-500 mt-3">Zoom in to see county details</p>
      </div>

      {/* Selected State Panel */}
      {selectedState && (
        <div className="absolute top-4 left-4 w-80 glass-card p-5 backdrop-blur-xl">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h3 className="text-lg font-semibold text-white">{selectedState}</h3>
              <p className="text-sm text-gray-400">Top Revenue Counties</p>
            </div>
            <button
              onClick={() => setSelectedState(null)}
              className="p-1 rounded hover:bg-white/10 transition-colors"
            >
              <X size={18} className="text-gray-400" />
            </button>
          </div>

          <div className="mb-4 pb-4 border-b border-white/10">
            <p className="text-xs text-gray-400">State Total Revenue</p>
            <p className="text-2xl font-mono text-amber-400">{formatCurrency(selectedStateRevenue)}</p>
          </div>

          {loadingCounties ? (
            <div className="flex items-center justify-center py-8">
              <Loader2 size={24} className="animate-spin text-gray-400" />
            </div>
          ) : topCountiesForState.length > 0 ? (
            <div className="space-y-2 max-h-[300px] overflow-y-auto">
              {topCountiesForState.map((county, index) => {
                const revenue = typeof county.TotalRevenue === 'string' 
                  ? parseFloat(county.TotalRevenue) 
                  : county.TotalRevenue;
                const percentage = selectedStateRevenue > 0 
                  ? (revenue / selectedStateRevenue * 100).toFixed(1) 
                  : '0';
                
                return (
                  <div
                    key={`${county.State}-${county.County}`}
                    className="flex items-center justify-between py-2 px-3 rounded-lg hover:bg-white/5 transition-colors"
                  >
                    <div className="flex items-center gap-3">
                      <span className="text-xs font-medium text-gray-500 w-5">{index + 1}</span>
                      <div>
                        <p className="text-sm text-white">{county.County}</p>
                        <div className="flex items-center gap-2 mt-1">
                          <div className="h-1 bg-surface-200 rounded-full w-20">
                            <div
                              className="h-full bg-amber-400 rounded-full"
                              style={{ width: `${Math.min(parseFloat(percentage), 100)}%` }}
                            />
                          </div>
                          <span className="text-xs text-gray-500">{percentage}%</span>
                        </div>
                      </div>
                    </div>
                    <p className="font-mono text-sm text-amber-400">{formatCurrency(revenue)}</p>
                  </div>
                );
              })}
            </div>
          ) : (
            <p className="text-sm text-gray-400 text-center py-4">No county data available</p>
          )}
        </div>
      )}

      {/* Instructions */}
      <div className="absolute bottom-4 right-4 glass-card px-4 py-2 backdrop-blur-xl">
        <p className="text-xs text-gray-400">
          <span className="text-amber-400">Drag</span> to pan • <span className="text-amber-400">Scroll</span> to zoom • <span className="text-amber-400">Click</span> state for details
        </p>
      </div>
    </div>
  );
}
