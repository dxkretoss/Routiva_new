import React, { useState, useEffect, useRef } from 'react';
import { MapPin, Plus, Loader2 } from 'lucide-react';
import { registerCustomLocationCoords } from '../lib/geoUtils';
import { getLocalLocationSuggestions, searchAhmedabadGandhinagarPlaces } from '../lib/locationSearch';

export default function RoutePointSuggestInput({
  placeholder = 'Add stop (e.g. Bapunagar, Sadguru Park, Memco)...',
  onAdd,
  buttonLabel = 'Add',
  buttonIcon: ButtonIcon = Plus,
  className = ''
}) {
  const [query, setQuery] = useState('');
  const [suggestions, setSuggestions] = useState([]);
  const [isOpen, setIsOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const containerRef = useRef(null);
  const debounceTimerRef = useRef(null);
  const abortRef = useRef(null);

  useEffect(() => {
    const trimmed = query.trim();
    if (trimmed.length < 2) {
      setSuggestions([]);
      setIsOpen(false);
      setLoading(false);
      return;
    }

    // 1. Instant local matches
    const instant = getLocalLocationSuggestions(trimmed, 5);
    setSuggestions(instant);
    setIsOpen(true);

    // 2. Debounced bounded street/society/landmark search (Nominatim + Photon)
    if (debounceTimerRef.current) clearTimeout(debounceTimerRef.current);
    if (abortRef.current) abortRef.current.abort();

    debounceTimerRef.current = setTimeout(async () => {
      const controller = new AbortController();
      abortRef.current = controller;
      try {
        setLoading(true);
        const results = await searchAhmedabadGandhinagarPlaces(trimmed, controller.signal);
        setSuggestions(results);
      } catch (err) {
        if (err.name !== 'AbortError') {
          console.warn('Location search error:', err);
        }
      } finally {
        setLoading(false);
      }
    }, 280);

    return () => {
      if (debounceTimerRef.current) clearTimeout(debounceTimerRef.current);
      if (abortRef.current) abortRef.current.abort();
    };
  }, [query]);

  useEffect(() => {
    const handleOutside = (e) => {
      if (containerRef.current && !containerRef.current.contains(e.target)) {
        setIsOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, []);

  const handleSelect = (item) => {
    if (item.coords) {
      registerCustomLocationCoords(item.name, { ...item.coords, label: item.description });
    }
    onAdd(item.name, item.coords || null);
    setQuery('');
    setIsOpen(false);
  };

  const handleFormSubmit = (e) => {
    e?.preventDefault();
    if (!query.trim()) return;
    if (suggestions.length > 0 && suggestions[0].name.toLowerCase() === query.trim().toLowerCase()) {
      handleSelect(suggestions[0]);
      return;
    }
    onAdd(query.trim(), null);
    setQuery('');
    setIsOpen(false);
  };

  return (
    <div className={`relative ${className}`} ref={containerRef}>
      <form onSubmit={handleFormSubmit} className="flex gap-2">
        <div className="relative flex-1">
          <input
            type="text"
            placeholder={placeholder}
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onFocus={() => {
              if (suggestions.length > 0) setIsOpen(true);
            }}
            className="w-full bg-secondary/50 border border-border rounded-xl px-3.5 py-2 text-xs font-semibold text-foreground placeholder-muted-foreground focus:outline-none focus:border-primary"
          />
          {loading && (
            <Loader2 className="w-3.5 h-3.5 text-primary absolute right-3 top-1/2 -translate-y-1/2 animate-spin" />
          )}
        </div>

        <button
          type="submit"
          className="px-4 py-2 bg-primary hover:bg-primary-hover text-primary-foreground font-bold text-xs rounded-xl shadow-glow flex items-center gap-1 shrink-0 transition-all"
        >
          {ButtonIcon && <ButtonIcon className="w-3.5 h-3.5" />} {buttonLabel}
        </button>
      </form>

      {/* Auto-suggest Dropdown */}
      {isOpen && (suggestions.length > 0 || query.trim().length >= 2) && (
        <div className="absolute z-50 left-0 right-0 mt-1 bg-card border border-border rounded-2xl shadow-xl overflow-hidden animate-fadeIn">
          <div className="p-1.5 space-y-0.5 max-h-60 overflow-y-auto custom-scrollbar">
            {query.trim().length >= 2 &&
              !suggestions.some((s) => s.name.toLowerCase() === query.trim().toLowerCase()) && (
                <button
                  type="button"
                  onClick={() => handleSelect({ name: query.trim(), coords: null })}
                  className="w-full text-left px-3 py-2 rounded-xl text-xs font-bold bg-primary/10 text-primary border border-primary/20 hover:bg-primary hover:text-primary-foreground flex items-center justify-between transition-all mb-1"
                >
                  <span className="truncate">Use "{query.trim()}"</span>
                  <span className="text-[10px] px-1.5 py-0.5 rounded bg-primary-foreground/20 font-bold shrink-0 ml-2">Custom</span>
                </button>
              )}
            {suggestions.map((item, idx) => (
              <button
                key={`${item.name}_${idx}`}
                type="button"
                onClick={() => handleSelect(item)}
                className="w-full text-left px-3 py-2 rounded-xl text-xs flex items-center justify-between hover:bg-secondary transition-colors"
              >
                <div className="flex items-center gap-2 min-w-0">
                  <MapPin className="w-3.5 h-3.5 text-primary shrink-0" />
                  <div className="min-w-0">
                    <span className="font-bold text-foreground block truncate">
                      {item.name}
                    </span>
                    <span className="text-[10px] text-muted-foreground block truncate">
                      {item.description}
                    </span>
                  </div>
                </div>
                <span className="text-[9px] px-1.5 py-0.5 rounded bg-secondary border border-border text-muted-foreground shrink-0 ml-2 font-semibold">
                  {item.source === 'local' ? 'Area' : 'Map'}
                </span>
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
