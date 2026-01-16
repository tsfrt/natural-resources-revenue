'use client';

import { useState, useEffect } from 'react';
import { Filter, X, ChevronDown } from 'lucide-react';
import clsx from 'clsx';

interface FilterPanelProps {
  commodities: string[];
  states: string[];
  selectedCommodities: string[];
  selectedStates: string[];
  dateRange: { start: string; end: string };
  onCommoditiesChange: (commodities: string[]) => void;
  onStatesChange: (states: string[]) => void;
  onDateRangeChange: (range: { start: string; end: string }) => void;
  onReset: () => void;
}

interface MultiSelectProps {
  label: string;
  options: string[];
  selected: string[];
  onChange: (selected: string[]) => void;
  placeholder?: string;
}

function MultiSelect({ label, options, selected, onChange, placeholder }: MultiSelectProps) {
  const [isOpen, setIsOpen] = useState(false);

  const toggleOption = (option: string) => {
    if (selected.includes(option)) {
      onChange(selected.filter(s => s !== option));
    } else {
      onChange([...selected, option]);
    }
  };

  return (
    <div className="relative">
      <label className="block text-xs text-gray-400 mb-1.5">{label}</label>
      <button
        onClick={() => setIsOpen(!isOpen)}
        className={clsx(
          'w-full flex items-center justify-between gap-2 px-3 py-2 rounded-lg',
          'bg-surface-200/50 border border-white/5 text-sm text-left',
          'hover:border-white/10 transition-colors',
          isOpen && 'border-white/20'
        )}
      >
        <span className={clsx(selected.length === 0 && 'text-gray-500')}>
          {selected.length === 0
            ? placeholder || 'Select...'
            : `${selected.length} selected`}
        </span>
        <ChevronDown
          size={16}
          className={clsx('text-gray-400 transition-transform', isOpen && 'rotate-180')}
        />
      </button>

      {isOpen && (
        <>
          <div className="fixed inset-0 z-[100]" onClick={() => setIsOpen(false)} />
          <div className="absolute z-[110] mt-1 w-full max-h-60 overflow-auto rounded-lg bg-surface-100 border border-white/10 shadow-xl">
            {options.map(option => (
              <label
                key={option}
                className="flex items-center gap-2 px-3 py-2 hover:bg-white/5 cursor-pointer"
              >
                <input
                  type="checkbox"
                  checked={selected.includes(option)}
                  onChange={() => toggleOption(option)}
                  className="rounded border-white/20 bg-surface-200 text-oil focus:ring-oil/50"
                />
                <span className="text-sm truncate">{option}</span>
              </label>
            ))}
            {options.length === 0 && (
              <p className="px-3 py-2 text-sm text-gray-500">No options available</p>
            )}
          </div>
        </>
      )}
    </div>
  );
}

export function FilterPanel({
  commodities,
  states,
  selectedCommodities,
  selectedStates,
  dateRange,
  onCommoditiesChange,
  onStatesChange,
  onDateRangeChange,
  onReset,
}: FilterPanelProps) {
  const [isExpanded, setIsExpanded] = useState(false);
  const hasFilters = selectedCommodities.length > 0 || selectedStates.length > 0;

  return (
    <div className="glass-card relative z-50">
      {/* Header */}
      <button
        onClick={() => setIsExpanded(!isExpanded)}
        className="w-full flex items-center justify-between px-4 py-3 hover:bg-white/5 transition-colors"
      >
        <div className="flex items-center gap-2">
          <Filter size={18} className="text-gray-400" />
          <span className="font-medium">Filters</span>
          {hasFilters && (
            <span className="px-2 py-0.5 text-xs rounded-full bg-oil/20 text-oil">
              {selectedCommodities.length + selectedStates.length} active
            </span>
          )}
        </div>
        <ChevronDown
          size={18}
          className={clsx('text-gray-400 transition-transform', isExpanded && 'rotate-180')}
        />
      </button>

      {/* Filter Controls */}
      {isExpanded && (
        <div className="px-4 pb-4 pt-2 border-t border-white/5">
          <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
            {/* Commodities */}
            <MultiSelect
              label="Commodities"
              options={commodities}
              selected={selectedCommodities}
              onChange={onCommoditiesChange}
              placeholder="All commodities"
            />

            {/* States */}
            <MultiSelect
              label="States"
              options={states}
              selected={selectedStates}
              onChange={onStatesChange}
              placeholder="All states"
            />

            {/* Date Range */}
            <div>
              <label className="block text-xs text-gray-400 mb-1.5">Start Date</label>
              <input
                type="month"
                value={dateRange.start}
                onChange={e => onDateRangeChange({ ...dateRange, start: e.target.value })}
                className="w-full px-3 py-2 rounded-lg bg-surface-200/50 border border-white/5 text-sm hover:border-white/10 focus:border-white/20 focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-xs text-gray-400 mb-1.5">End Date</label>
              <input
                type="month"
                value={dateRange.end}
                onChange={e => onDateRangeChange({ ...dateRange, end: e.target.value })}
                className="w-full px-3 py-2 rounded-lg bg-surface-200/50 border border-white/5 text-sm hover:border-white/10 focus:border-white/20 focus:outline-none"
              />
            </div>
          </div>

          {/* Reset Button */}
          {hasFilters && (
            <button
              onClick={onReset}
              className="mt-4 flex items-center gap-1 text-sm text-gray-400 hover:text-white transition-colors"
            >
              <X size={14} />
              Reset filters
            </button>
          )}
        </div>
      )}
    </div>
  );
}
