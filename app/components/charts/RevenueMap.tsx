'use client';

import { useState, useMemo, useCallback } from 'react';
import {
  ComposableMap,
  Geographies,
  Geography,
  ZoomableGroup,
} from 'react-simple-maps';
import { scaleQuantile } from 'd3-scale';

const GEO_URL = 'https://cdn.jsdelivr.net/npm/us-atlas@3/states-10m.json';

interface StateRevenue {
  State: string;
  TotalRevenue: number;
}

interface RevenueMapProps {
  data: StateRevenue[];
  height?: number;
  onStateClick?: (state: string) => void;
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

export function RevenueMap({
  data,
  height = 400,
  onStateClick,
}: RevenueMapProps) {
  const [hoveredState, setHoveredState] = useState<string | null>(null);
  const [tooltipPos, setTooltipPos] = useState({ x: 0, y: 0 });

  // Create lookup by state name
  const revenueByState = useMemo(() => {
    const map = new Map<string, number>();
    data.forEach(d => {
      // Handle both full names and abbreviations
      const fullName = ABBR_TO_STATE[d.State] || d.State;
      map.set(fullName, d.TotalRevenue);
    });
    return map;
  }, [data]);

  // Create color scale
  const colorScale = useMemo(() => {
    const values = data.map(d => d.TotalRevenue).filter(v => v > 0);
    if (values.length === 0) return () => '#1a1a2e';
    
    return scaleQuantile<string>()
      .domain(values)
      .range([
        '#1a1a2e',
        '#2d2a4a',
        '#4a3f6a',
        '#6b548a',
        '#8c69aa',
        '#ad7eca',
        '#ce93ea',
        '#F59E0B',
      ]);
  }, [data]);

  const handleMouseMove = useCallback((event: React.MouseEvent) => {
    setTooltipPos({ x: event.clientX, y: event.clientY });
  }, []);

  const getStateRevenue = (stateName: string) => {
    return revenueByState.get(stateName) || 0;
  };

  return (
    <div className="relative" style={{ height }} onMouseMove={handleMouseMove}>
      <ComposableMap
        projection="geoAlbersUsa"
        projectionConfig={{ scale: 1000 }}
        style={{ width: '100%', height: '100%' }}
      >
        <ZoomableGroup center={[-96, 38]} zoom={1}>
          <Geographies geography={GEO_URL}>
            {({ geographies }) =>
              geographies.map(geo => {
                const stateName = geo.properties.name;
                const revenue = getStateRevenue(stateName);
                const isHovered = hoveredState === stateName;

                return (
                  <Geography
                    key={geo.rsmKey}
                    geography={geo}
                    fill={revenue > 0 ? colorScale(revenue) : '#1a1a2e'}
                    stroke="#0a0a1a"
                    strokeWidth={0.5}
                    style={{
                      default: {
                        outline: 'none',
                        transition: 'all 0.2s ease',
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
                    onMouseEnter={() => setHoveredState(stateName)}
                    onMouseLeave={() => setHoveredState(null)}
                    onClick={() => onStateClick?.(stateName)}
                  />
                );
              })
            }
          </Geographies>
        </ZoomableGroup>
      </ComposableMap>

      {/* Tooltip */}
      {hoveredState && (
        <div
          className="fixed z-50 pointer-events-none glass-card p-3"
          style={{
            left: tooltipPos.x + 10,
            top: tooltipPos.y - 40,
          }}
        >
          <p className="font-medium text-white">{hoveredState}</p>
          <p className="font-mono text-sm text-gray-300">
            {formatCurrency(getStateRevenue(hoveredState))}
          </p>
        </div>
      )}

      {/* Legend */}
      <div className="absolute bottom-4 left-4 glass-card p-3">
        <p className="text-xs text-gray-400 mb-2">Revenue</p>
        <div className="flex items-center gap-1">
          <span className="text-xs text-gray-500">Low</span>
          <div className="flex h-3">
            {['#1a1a2e', '#4a3f6a', '#8c69aa', '#ce93ea', '#F59E0B'].map((color, i) => (
              <div
                key={i}
                className="w-6 h-full"
                style={{ backgroundColor: color }}
              />
            ))}
          </div>
          <span className="text-xs text-gray-500">High</span>
        </div>
      </div>
    </div>
  );
}
