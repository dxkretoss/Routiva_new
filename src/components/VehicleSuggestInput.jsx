import React, { useState, useRef, useEffect } from 'react';
import { Check, ChevronDown, Plus } from 'lucide-react';

export default function VehicleSuggestInput({
  value,
  onChange,
  suggestions = [],
  placeholder = '',
  required = false,
  className = '',
  emptyHint = 'Type custom name if not in list'
}) {
  const [isOpen, setIsOpen] = useState(false);
  const [hasTyped, setHasTyped] = useState(false);
  const [activeIndex, setActiveIndex] = useState(-1);
  const containerRef = useRef(null);

  const rawQuery = String(value || '').trim();
  const query = rawQuery.toLowerCase();
  const filtered =
    hasTyped && query
      ? suggestions.filter((item) => item.toLowerCase().includes(query))
      : suggestions;
  const hasExactMatch =
    rawQuery.length > 0 && suggestions.some((item) => item.toLowerCase() === query);
  const showCustomOption = rawQuery.length >= 2 && !hasExactMatch;

  useEffect(() => {
    const handleOutsideClick = (e) => {
      if (containerRef.current && !containerRef.current.contains(e.target)) {
        setIsOpen(false);
        setHasTyped(false);
        setActiveIndex(-1);
      }
    };
    document.addEventListener('mousedown', handleOutsideClick);
    return () => document.removeEventListener('mousedown', handleOutsideClick);
  }, []);

  const handleSelect = (item) => {
    onChange(item);
    setIsOpen(false);
    setHasTyped(false);
    setActiveIndex(-1);
  };

  const handleKeyDown = (e) => {
    if (!isOpen || filtered.length === 0) return;
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setActiveIndex((prev) => (prev + 1) % filtered.length);
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setActiveIndex((prev) => (prev <= 0 ? filtered.length - 1 : prev - 1));
    } else if (e.key === 'Enter' && activeIndex >= 0) {
      e.preventDefault();
      handleSelect(filtered[activeIndex]);
    } else if (e.key === 'Escape') {
      setIsOpen(false);
      setActiveIndex(-1);
    }
  };

  return (
    <div className="relative" ref={containerRef}>
      <div className="relative">
        <input
          type="text"
          required={required}
          placeholder={placeholder}
          value={value}
          onFocus={() => {
            setIsOpen(true);
            setHasTyped(false);
          }}
          onChange={(e) => {
            onChange(e.target.value);
            setIsOpen(true);
            setHasTyped(true);
            setActiveIndex(-1);
          }}
          onKeyDown={handleKeyDown}
          autoComplete="off"
          className={`${
            className ||
            'w-full bg-secondary/50 border border-border rounded-xl px-3.5 py-2.5 text-xs font-bold text-foreground placeholder-muted-foreground focus:outline-none focus:border-primary'
          } pr-9`}
        />
        <button
          type="button"
          tabIndex={-1}
          onMouseDown={(e) => {
            e.preventDefault();
            setIsOpen((prev) => !prev);
          }}
          aria-label="Toggle suggestions"
          className="absolute inset-y-0 right-0 pr-3 flex items-center text-muted-foreground hover:text-foreground transition-colors"
        >
          <ChevronDown className={`w-3.5 h-3.5 transition-transform ${isOpen ? 'rotate-180 text-primary' : ''}`} />
        </button>
      </div>

      {isOpen && (filtered.length > 0 || showCustomOption || emptyHint) && (
        <div className="absolute z-50 left-0 right-0 top-full mt-1.5 bg-card border border-border rounded-2xl shadow-2xl overflow-hidden animate-fadeIn">
          <div className="max-h-52 overflow-y-auto p-1.5 space-y-0.5">
            {filtered.slice(0, 12).map((item, idx) => {
              const isSelected = rawQuery.toLowerCase() === item.toLowerCase();
              const isActive = idx === activeIndex;
              return (
                <button
                  key={item}
                  type="button"
                  onMouseDown={(e) => {
                    e.preventDefault();
                    handleSelect(item);
                  }}
                  className={`w-full text-left px-3 py-2 rounded-xl text-xs flex items-center justify-between transition-all ${
                    isSelected || isActive
                      ? 'bg-primary text-primary-foreground font-bold shadow-sm'
                      : 'hover:bg-secondary text-foreground font-semibold'
                  }`}
                >
                  <span className="truncate">{item}</span>
                  {isSelected && <Check className="w-3.5 h-3.5 shrink-0" />}
                </button>
              );
            })}

            {showCustomOption && (
              <button
                type="button"
                onMouseDown={(e) => {
                  e.preventDefault();
                  handleSelect(rawQuery);
                }}
                className="w-full text-left px-3 py-2 rounded-xl text-xs bg-orange-50 hover:bg-orange-100 border border-orange-200 text-foreground font-semibold flex items-center gap-2 transition-all mt-1"
              >
                <Plus className="w-3.5 h-3.5 text-primary shrink-0" />
                <span className="truncate">
                  Add custom: <strong className="text-primary">"{rawQuery}"</strong>
                </span>
              </button>
            )}

            {filtered.length === 0 && !showCustomOption && emptyHint && (
              <div className="px-3 py-2 text-[11px] text-muted-foreground font-medium">
                {emptyHint}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
