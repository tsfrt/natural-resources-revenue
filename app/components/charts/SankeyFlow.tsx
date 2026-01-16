'use client';

import { useRef, useEffect, useMemo, useState } from 'react';
import * as d3 from 'd3';
import { sankey, sankeyLinkHorizontal, SankeyNode, SankeyLink } from 'd3-sankey';

interface FlowData {
  LandClass: string;
  Commodity: string;
  RevenueType: string;
  Revenue: number;
}

interface SankeyFlowProps {
  data: FlowData[];
  height?: number;
  onNodeClick?: (node: string, type: 'landClass' | 'commodity' | 'revenueType') => void;
}

interface Node {
  name: string;
  type: 'landClass' | 'commodity' | 'revenueType';
}

interface Link {
  source: number;
  target: number;
  value: number;
}

const NODE_COLORS: Record<string, Record<string, string>> = {
  landClass: {
    'Federal': '#3B82F6',
    'Native American': '#10B981',
    'default': '#6B7280',
  },
  commodity: {
    'Oil': '#F59E0B',
    'Gas': '#3B82F6',
    'Coal': '#6B7280',
    'Oil & Gas': '#EF4444',
    'NGL': '#8B5CF6',
    'default': '#94A3B8',
  },
  revenueType: {
    'Royalties': '#F59E0B',
    'Rents': '#10B981',
    'Bonus': '#8B5CF6',
    'Other Revenues': '#EC4899',
    'default': '#94A3B8',
  },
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
  return `$${(num / 1e3).toFixed(0)}K`;
}

export function SankeyFlow({
  data,
  height = 500,
  onNodeClick,
}: SankeyFlowProps) {
  const svgRef = useRef<SVGSVGElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const [dimensions, setDimensions] = useState({ width: 800, height });
  const [tooltip, setTooltip] = useState<{
    x: number;
    y: number;
    content: string;
    value: number;
  } | null>(null);

  // Process data into sankey format
  const { nodes, links } = useMemo(() => {
    const nodeMap = new Map<string, number>();
    const nodeList: Node[] = [];
    const linkList: Link[] = [];

    // Get unique values for each level
    const landClasses = Array.from(new Set(data.map(d => d.LandClass).filter(Boolean)));
    const commodities = Array.from(new Set(data.map(d => d.Commodity).filter(Boolean)));
    const revenueTypes = Array.from(new Set(data.map(d => d.RevenueType).filter(Boolean)));

    // Create nodes
    landClasses.forEach(lc => {
      nodeMap.set(`lc_${lc}`, nodeList.length);
      nodeList.push({ name: lc, type: 'landClass' });
    });
    commodities.forEach(c => {
      nodeMap.set(`c_${c}`, nodeList.length);
      nodeList.push({ name: c, type: 'commodity' });
    });
    revenueTypes.forEach(rt => {
      nodeMap.set(`rt_${rt}`, nodeList.length);
      nodeList.push({ name: rt, type: 'revenueType' });
    });

    // Aggregate links: LandClass -> Commodity
    const lcToC = new Map<string, number>();
    data.forEach(d => {
      if (d.LandClass && d.Commodity) {
        const key = `${d.LandClass}|${d.Commodity}`;
        lcToC.set(key, (lcToC.get(key) || 0) + d.Revenue);
      }
    });
    lcToC.forEach((value, key) => {
      const [lc, c] = key.split('|');
      const sourceIdx = nodeMap.get(`lc_${lc}`);
      const targetIdx = nodeMap.get(`c_${c}`);
      if (sourceIdx !== undefined && targetIdx !== undefined && value > 0) {
        linkList.push({ source: sourceIdx, target: targetIdx, value });
      }
    });

    // Aggregate links: Commodity -> RevenueType
    const cToRt = new Map<string, number>();
    data.forEach(d => {
      if (d.Commodity && d.RevenueType) {
        const key = `${d.Commodity}|${d.RevenueType}`;
        cToRt.set(key, (cToRt.get(key) || 0) + d.Revenue);
      }
    });
    cToRt.forEach((value, key) => {
      const [c, rt] = key.split('|');
      const sourceIdx = nodeMap.get(`c_${c}`);
      const targetIdx = nodeMap.get(`rt_${rt}`);
      if (sourceIdx !== undefined && targetIdx !== undefined && value > 0) {
        linkList.push({ source: sourceIdx, target: targetIdx, value });
      }
    });

    return { nodes: nodeList, links: linkList };
  }, [data]);

  // Resize observer
  useEffect(() => {
    if (!containerRef.current) return;

    const resizeObserver = new ResizeObserver(entries => {
      for (const entry of entries) {
        setDimensions({
          width: entry.contentRect.width,
          height,
        });
      }
    });

    resizeObserver.observe(containerRef.current);
    return () => resizeObserver.disconnect();
  }, [height]);

  // Draw sankey
  useEffect(() => {
    if (!svgRef.current || nodes.length === 0) return;

    const svg = d3.select(svgRef.current);
    svg.selectAll('*').remove();

    const margin = { top: 20, right: 20, bottom: 20, left: 20 };
    const width = dimensions.width - margin.left - margin.right;
    const innerHeight = dimensions.height - margin.top - margin.bottom;

    const g = svg
      .append('g')
      .attr('transform', `translate(${margin.left},${margin.top})`);

    // Create sankey generator
    const sankeyGenerator = sankey<Node, Link>()
      .nodeId((d: any) => d.index)
      .nodeWidth(20)
      .nodePadding(12)
      .extent([[0, 0], [width, innerHeight]]);

    // Generate layout
    const { nodes: layoutNodes, links: layoutLinks } = sankeyGenerator({
      nodes: nodes.map(d => ({ ...d })),
      links: links.map(d => ({ ...d })),
    });

    // Get node color
    const getNodeColor = (node: SankeyNode<Node, Link>) => {
      const n = node as unknown as Node & SankeyNode<Node, Link>;
      const typeColors = NODE_COLORS[n.type] || NODE_COLORS.commodity;
      return typeColors[n.name] || typeColors.default;
    };

    // Draw links
    g.append('g')
      .attr('fill', 'none')
      .selectAll('path')
      .data(layoutLinks)
      .join('path')
      .attr('d', sankeyLinkHorizontal())
      .attr('stroke', d => {
        const sourceNode = d.source as unknown as Node;
        const typeColors = NODE_COLORS[sourceNode.type] || NODE_COLORS.commodity;
        return typeColors[sourceNode.name] || typeColors.default;
      })
      .attr('stroke-opacity', 0.3)
      .attr('stroke-width', d => Math.max(1, d.width || 0))
      .style('cursor', 'pointer')
      .on('mouseenter', function(event, d) {
        d3.select(this).attr('stroke-opacity', 0.6);
        const sourceNode = d.source as unknown as Node;
        const targetNode = d.target as unknown as Node;
        setTooltip({
          x: event.clientX,
          y: event.clientY,
          content: `${sourceNode.name} → ${targetNode.name}`,
          value: d.value,
        });
      })
      .on('mouseleave', function() {
        d3.select(this).attr('stroke-opacity', 0.3);
        setTooltip(null);
      });

    // Draw nodes
    const nodeGroup = g.append('g')
      .selectAll('g')
      .data(layoutNodes)
      .join('g')
      .attr('transform', d => `translate(${d.x0},${d.y0})`)
      .style('cursor', 'pointer')
      .on('click', (event, d) => {
        const n = d as unknown as Node;
        onNodeClick?.(n.name, n.type);
      });

    nodeGroup
      .append('rect')
      .attr('height', d => (d.y1 || 0) - (d.y0 || 0))
      .attr('width', d => (d.x1 || 0) - (d.x0 || 0))
      .attr('fill', d => getNodeColor(d))
      .attr('rx', 3)
      .attr('ry', 3)
      .on('mouseenter', function(event, d) {
        d3.select(this).attr('fill-opacity', 0.8);
        const n = d as unknown as Node;
        const value = (d as any).value || 0;
        setTooltip({
          x: event.clientX,
          y: event.clientY,
          content: n.name,
          value,
        });
      })
      .on('mouseleave', function() {
        d3.select(this).attr('fill-opacity', 1);
        setTooltip(null);
      });

    // Add labels
    nodeGroup
      .append('text')
      .attr('x', d => ((d.x1 || 0) - (d.x0 || 0)) / 2)
      .attr('y', d => ((d.y1 || 0) - (d.y0 || 0)) / 2)
      .attr('dy', '0.35em')
      .attr('text-anchor', 'middle')
      .attr('fill', '#fff')
      .attr('font-size', 10)
      .attr('font-family', 'JetBrains Mono, monospace')
      .text(d => {
        const n = d as unknown as Node;
        const nodeHeight = (d.y1 || 0) - (d.y0 || 0);
        if (nodeHeight < 20) return '';
        return n.name.length > 12 ? n.name.slice(0, 10) + '…' : n.name;
      });

  }, [nodes, links, dimensions, onNodeClick]);

  return (
    <div ref={containerRef} className="relative w-full" style={{ height }}>
      <svg
        ref={svgRef}
        width={dimensions.width}
        height={dimensions.height}
        className="overflow-visible"
      />
      
      {/* Column labels */}
      <div className="absolute top-0 left-0 right-0 flex justify-between px-4 text-xs text-gray-400">
        <span>Land Class</span>
        <span>Commodity</span>
        <span>Revenue Type</span>
      </div>

      {/* Tooltip */}
      {tooltip && (
        <div
          className="fixed z-50 pointer-events-none glass-card p-3"
          style={{
            left: tooltip.x + 10,
            top: tooltip.y - 40,
          }}
        >
          <p className="font-medium text-white">{tooltip.content}</p>
          <p className="font-mono text-sm text-gray-300">
            {formatCurrency(tooltip.value)}
          </p>
        </div>
      )}
    </div>
  );
}
