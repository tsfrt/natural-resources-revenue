'use client';

import { useRef, useEffect, useState, useMemo } from 'react';
import * as d3 from 'd3';

interface RevenueData {
  Commodity: string;
  Product?: string;
  TotalRevenue: number;
}

interface CommoditySunburstProps {
  data: RevenueData[];
  height?: number;
  onSelect?: (commodity: string) => void;
}

interface HierarchyNode {
  name: string;
  value?: number;
  children?: HierarchyNode[];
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

export function CommoditySunburst({
  data,
  height = 400,
  onSelect,
}: CommoditySunburstProps) {
  const svgRef = useRef<SVGSVGElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const [dimensions, setDimensions] = useState({ width: 400, height });
  const [selectedPath, setSelectedPath] = useState<string[]>([]);
  const [tooltip, setTooltip] = useState<{
    x: number;
    y: number;
    name: string;
    value: number;
  } | null>(null);

  // Build hierarchy
  const hierarchyData = useMemo(() => {
    const commodityMap = new Map<string, Map<string, number>>();
    
    data.forEach(d => {
      if (!d.Commodity) return;
      if (!commodityMap.has(d.Commodity)) {
        commodityMap.set(d.Commodity, new Map());
      }
      const productMap = commodityMap.get(d.Commodity)!;
      const product = d.Product || 'Other';
      productMap.set(product, (productMap.get(product) || 0) + d.TotalRevenue);
    });

    const children: HierarchyNode[] = [];
    commodityMap.forEach((products, commodity) => {
      const commodityChildren: HierarchyNode[] = [];
      products.forEach((value, product) => {
        if (value > 0) {
          commodityChildren.push({ name: product, value });
        }
      });
      
      if (commodityChildren.length > 0) {
        children.push({
          name: commodity,
          children: commodityChildren,
        });
      }
    });

    return { name: 'Revenue', children };
  }, [data]);

  // Resize observer
  useEffect(() => {
    if (!containerRef.current) return;

    const resizeObserver = new ResizeObserver(entries => {
      for (const entry of entries) {
        const size = Math.min(entry.contentRect.width, height);
        setDimensions({ width: size, height: size });
      }
    });

    resizeObserver.observe(containerRef.current);
    return () => resizeObserver.disconnect();
  }, [height]);

  // Draw sunburst
  useEffect(() => {
    if (!svgRef.current || !hierarchyData.children?.length) return;

    const svg = d3.select(svgRef.current);
    svg.selectAll('*').remove();

    const size = Math.min(dimensions.width, dimensions.height);
    const radius = size / 2;

    const g = svg
      .append('g')
      .attr('transform', `translate(${size / 2},${size / 2})`);

    // Create hierarchy and partition
    const root = d3.hierarchy<HierarchyNode>(hierarchyData)
      .sum(d => d.value || 0)
      .sort((a, b) => (b.value || 0) - (a.value || 0));

    const partition = d3.partition<HierarchyNode>()
      .size([2 * Math.PI, radius]);

    partition(root);

    // Arc generator
    const arc = d3.arc<d3.HierarchyRectangularNode<HierarchyNode>>()
      .startAngle(d => d.x0)
      .endAngle(d => d.x1)
      .padAngle(0.01)
      .padRadius(radius / 2)
      .innerRadius(d => d.y0 * 0.8)
      .outerRadius(d => d.y1 * 0.8 - 1);

    // Color function
    const getColor = (d: d3.HierarchyRectangularNode<HierarchyNode>) => {
      if (d.depth === 0) return '#1a1a2e';
      
      // Find ancestor commodity
      let current: d3.HierarchyNode<HierarchyNode> | null = d;
      while (current && current.depth > 1) {
        current = current.parent;
      }
      const commodityName = current?.data.name || d.data.name;
      const baseColor = COMMODITY_COLORS[commodityName] || COMMODITY_COLORS.default;
      
      // Lighten for deeper levels
      if (d.depth > 1) {
        return d3.color(baseColor)?.brighter(0.5)?.toString() || baseColor;
      }
      return baseColor;
    };

    // Get partitioned nodes with rectangular properties
    type PartitionedNode = d3.HierarchyRectangularNode<HierarchyNode>;
    const partitionedRoot = root as unknown as PartitionedNode;
    const allNodes = partitionedRoot.descendants();
    const nodes = allNodes.filter(d => d.depth > 0);

    // Draw arcs
    g.selectAll<SVGPathElement, PartitionedNode>('path')
      .data(nodes)
      .join('path')
      .attr('d', arc)
      .attr('fill', d => getColor(d))
      .attr('fill-opacity', d => {
        if (selectedPath.length === 0) return 1;
        const path = getNodePath(d);
        const isSelected = selectedPath.every((p, i) => path[i] === p);
        return isSelected ? 1 : 0.3;
      })
      .attr('stroke', '#0a0a1a')
      .attr('stroke-width', 0.5)
      .style('cursor', 'pointer')
      .on('mouseenter', function(event, d) {
        d3.select(this).attr('fill-opacity', 0.8);
        setTooltip({
          x: event.clientX,
          y: event.clientY,
          name: d.data.name,
          value: d.value || 0,
        });
      })
      .on('mouseleave', function(event, d) {
        const path = getNodePath(d);
        const isSelected = selectedPath.length === 0 || selectedPath.every((p, i) => path[i] === p);
        d3.select(this).attr('fill-opacity', isSelected ? 1 : 0.3);
        setTooltip(null);
      })
      .on('click', (event, d) => {
        if (d.depth === 1) {
          onSelect?.(d.data.name);
          setSelectedPath([d.data.name]);
        } else if (d.depth === 2 && d.parent) {
          onSelect?.(d.parent.data.name);
          setSelectedPath([d.parent.data.name, d.data.name]);
        }
      });

    // Add labels for large segments
    const labelNodes = allNodes.filter(d => d.depth === 1 && (d.x1 - d.x0) > 0.2);
    g.selectAll<SVGTextElement, PartitionedNode>('text')
      .data(labelNodes)
      .join('text')
      .attr('transform', d => {
        const x = (d.x0 + d.x1) / 2 * 180 / Math.PI;
        const y = (d.y0 + d.y1) / 2 * 0.8;
        return `rotate(${x - 90}) translate(${y},0) rotate(${x < 180 ? 0 : 180})`;
      })
      .attr('dy', '0.35em')
      .attr('text-anchor', 'middle')
      .attr('fill', '#fff')
      .attr('font-size', 10)
      .attr('font-family', 'JetBrains Mono, monospace')
      .attr('pointer-events', 'none')
      .text(d => d.data.name.length > 8 ? d.data.name.slice(0, 6) + '…' : d.data.name);

    // Center label
    const totalValue = root.value || 0;
    g.append('text')
      .attr('text-anchor', 'middle')
      .attr('dy', '-0.5em')
      .attr('fill', '#9CA3AF')
      .attr('font-size', 12)
      .text('Total Revenue');
    
    g.append('text')
      .attr('text-anchor', 'middle')
      .attr('dy', '1em')
      .attr('fill', '#fff')
      .attr('font-size', 18)
      .attr('font-family', 'JetBrains Mono, monospace')
      .text(formatCurrency(totalValue));

  }, [hierarchyData, dimensions, selectedPath, onSelect]);

  function getNodePath(d: d3.HierarchyNode<HierarchyNode>): string[] {
    const path: string[] = [];
    let current: d3.HierarchyNode<HierarchyNode> | null = d;
    while (current && current.depth > 0) {
      path.unshift(current.data.name);
      current = current.parent;
    }
    return path;
  }

  return (
    <div ref={containerRef} className="relative flex items-center justify-center" style={{ height }}>
      <svg
        ref={svgRef}
        width={dimensions.width}
        height={dimensions.height}
        className="overflow-visible"
      />

      {/* Reset selection */}
      {selectedPath.length > 0 && (
        <button
          onClick={() => setSelectedPath([])}
          className="absolute bottom-4 right-4 px-3 py-1.5 text-xs rounded-md bg-surface-100 hover:bg-surface-50 text-gray-300 transition-colors"
        >
          Reset Selection
        </button>
      )}

      {/* Tooltip */}
      {tooltip && (
        <div
          className="fixed z-50 pointer-events-none glass-card p-3"
          style={{
            left: tooltip.x + 10,
            top: tooltip.y - 40,
          }}
        >
          <p className="font-medium text-white">{tooltip.name}</p>
          <p className="font-mono text-sm text-gray-300">
            {formatCurrency(tooltip.value)}
          </p>
        </div>
      )}
    </div>
  );
}
