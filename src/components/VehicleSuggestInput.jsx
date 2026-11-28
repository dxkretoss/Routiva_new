import React, { useState, useRef, useEffect } from 'react';
import { Check } from 'lucide-react';

export default function VehicleSuggestInput({
  value,
  onChange,
  suggestions = [],
  placeholder = '',
  required = false,
  className = '',
  emptyHint = ''
}) {
  const [isOpen, setIsOpen] = useState(false);
  const [activeIndex, setActiveIndex] = useState(-1);
  const containerRef = useRef(null);

  const query = String(value || '').trim().toLowerCase();
  const filtered = query
    ? suggestions.filter((item) => item.toLowerCase().includes(query))
    : suggestions;

  useEffect(() => {
    const handleOutsideClick = (e) => {
      if (containerRef.current && !containerRef.current.contains(e.target)) {
        setIsOpen(false);
        setActiveIndex(-1);
      }
    };
    document.addEventListener('mousedown', handleOutsideClick);
    return () => document.removeEventListener('mousedown', handleOutsideClick);
  }, []);

  const handleSelect = (item) => {
    onChange(item);
    setIsOpen(false);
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
      <input
        type="text"
        required={required}
        placeholder={placeholder}
        value={value}
        onFocus={() => setIsOpen(true)}
        onChange={(e) => {
          onChange(e.target.value);
          setIsOpen(true);
          setActiveIndex(-1);
        }}
        onKeyDown={handleKeyDown}
        autoComplete="off"
        className={
          className ||
          'w-full bg-secondary/50 border border-border rounded-xl px-3.5 py-2.5 text-xs font-bold text-foreground placeholder-muted-foreground focus:outline-none focus:border-primary'
        }
      />

      {isOpen && (filtered.length > 0 || emptyHint) && (
        <div className="absolute z-50 left-0 right-0 top-full mt-1.5 bg-card border border-border rounded-2xl shadow-2xl overflow-hidden animate-fadeIn">
          <div className="max-h-48 overflow-y-auto p-1.5 space-y-0.5">
            {filtered.length > 0 ? (
              filtered.slice(0, 12).map((item, idx) => {
                const isSelected = String(value || '').trim().toLowerCase() === item.toLowerCase();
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
              })
            ) : (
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
