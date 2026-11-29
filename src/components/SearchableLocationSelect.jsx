import React, { useState, useRef, useEffect } from 'react';
import { ChevronDown, Search, Check, X, MapPin, Loader2 } from 'lucide-react';
import { AHMEDABAD_LOCATIONS, registerCustomLocationCoords } from '../lib/geoUtils';
import { getLocalLocationSuggestions, searchAhmedabadGandhinagarPlaces } from '../lib/locationSearch';

export default function SearchableLocationSelect({
  value,
  onChange,
  label,
  icon: Icon = MapPin,
  iconColorClass = 'text-primary',
  placeholder = 'Select location...'
}) {
  const [isOpen, setIsOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [liveResults, setLiveResults] = useState(() => getLocalLocationSuggestions('', 80));
  const [searching, setSearching] = useState(false);
  const containerRef = useRef(null);
  const searchInputRef = useRef(null);
  const debounceRef = useRef(null);
  const abortRef = useRef(null);

  useEffect(() => {
    const trimmed = searchQuery.trim();
    if (trimmed.length < 2) {
      setLiveResults(getLocalLocationSuggestions(trimmed, 100));
      setSearching(false);
      return;
    }

    setLiveResults(getLocalLocationSuggestions(trimmed, 8));

    if (debounceRef.current) clearTimeout(debounceRef.current);
    if (abortRef.current) abortRef.current.abort();

    debounceRef.current = setTimeout(async () => {
      const controller = new AbortController();
      abortRef.current = controller;
      try {
        setSearching(true);
        const results = await searchAhmedabadGandhinagarPlaces(trimmed, controller.signal);
        setLiveResults(results);
      } catch (err) {
        if (err.name !== 'AbortError') {
          console.warn('Location search error:', err);
        }
      } finally {
        setSearching(false);
      }
    }, 280);

    return () => {
      if (debounceRef.current) clearTimeout(debounceRef.current);
      if (abortRef.current) abortRef.current.abort();
    };
  }, [searchQuery]);

  const isExactMatch = liveResults.some(
    (l) => l.name.toLowerCase() === searchQuery.trim().toLowerCase()
  );

  useEffect(() => {
    const handleClickOutside = (e) => {
      if (containerRef.current && !containerRef.current.contains(e.target)) {
        setIsOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const handleSelect = (locOrName) => {
    if (typeof locOrName === 'string') {
      onChange(locOrName);
    } else {
      if (locOrName.coords) {
        registerCustomLocationCoords(locOrName.name, {
          ...locOrName.coords,
          label: locOrName.description
        });
      }
      onChange(locOrName.name);
    }
    setIsOpen(false);
    setSearchQuery('');
  };

  const handleKeyDown = (e) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      if (liveResults.length > 0) {
        handleSelect(liveResults[0]);
      } else if (searchQuery.trim()) {
        handleSelect(searchQuery.trim());
      }
    }
  };

  const staticLoc = AHMEDABAD_LOCATIONS[value];

  return (
    <div className="relative" ref={containerRef}>
      {label && (
        <label className="block text-xs font-semibold text-foreground mb-1.5">
          {label}
        </label>
      )}

      {/* Trigger Button */}
      <button
        type="button"
        onClick={() => {
          setIsOpen(!isOpen);
          if (!isOpen) {
            setTimeout(() => searchInputRef.current?.focus(), 50);
          }
        }}
        className={`w-full bg-secondary/50 border rounded-xl px-3.5 py-2.5 text-xs font-bold text-left flex items-center justify-between transition-all shadow-sm ${
          isOpen ? 'border-primary ring-2 ring-primary/10' : 'border-border hover:border-primary/50'
        }`}
      >
        <div className="flex items-center gap-2 truncate">
          {Icon && <Icon className={`w-4 h-4 shrink-0 ${iconColorClass}`} />}
          <span className={value ? 'text-foreground truncate' : 'text-muted-foreground font-medium'}>
            {staticLoc ? `${value} — ${staticLoc.label}` : (value || placeholder)}
          </span>
        </div>
        <ChevronDown className={`w-4 h-4 text-muted-foreground transition-transform duration-200 shrink-0 ml-2 ${isOpen ? 'rotate-180' : ''}`} />
      </button>

      {/* Dropdown Menu */}
      {isOpen && (
        <div className="absolute z-50 mt-1.5 w-full bg-card border border-border rounded-2xl shadow-xl overflow-hidden animate-fadeIn">
          {/* Search Box */}
          <div className="p-2.5 border-b border-border bg-secondary/30">
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-muted-foreground absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                ref={searchInputRef}
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                onKeyDown={handleKeyDown}
                placeholder="Search any area, society, street or landmark..."
                className="w-full bg-card border border-border rounded-xl pl-8 pr-8 py-2 text-xs font-semibold text-foreground placeholder-muted-foreground focus:outline-none focus:border-primary"
                autoFocus
              />
              {searching ? (
                <Loader2 className="w-3.5 h-3.5 text-primary absolute right-2.5 top-1/2 -translate-y-1/2 animate-spin" />
              ) : searchQuery ? (
                <button
                  type="button"
                  onClick={() => setSearchQuery('')}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 p-0.5 text-muted-foreground hover:text-foreground"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              ) : null}
            </div>
          </div>

          {/* Location Items List */}
          <div className="max-h-[260px] overflow-y-auto p-1.5 space-y-1 custom-scrollbar">
            {searchQuery.trim() && !isExactMatch && (
              <button
                type="button"
                onClick={() => handleSelect(searchQuery.trim())}
                className="w-full text-left px-3 py-2.5 rounded-xl text-xs font-bold bg-primary/10 text-primary border border-primary/20 hover:bg-primary hover:text-primary-foreground flex items-center justify-between transition-all mb-1"
              >
                <span>Use custom location: "<strong>{searchQuery.trim()}</strong>"</span>
                <span className="text-[10px] px-1.5 py-0.5 rounded bg-primary-foreground/20 font-bold">Custom</span>
              </button>
            )}

            {liveResults.length === 0 && !searchQuery.trim() ? (
              <div className="p-4 text-center text-xs text-muted-foreground font-medium">
                No matching location found
              </div>
            ) : (
              liveResults.map((loc, idx) => {
                const isSelected = loc.name === value;
                return (
                  <button
                    key={`${loc.name}_${idx}`}
                    type="button"
                    onClick={() => handleSelect(loc)}
                    className={`w-full text-left px-3.5 py-2.5 rounded-xl text-xs flex items-center justify-between transition-colors ${
                      isSelected
                        ? 'bg-primary text-primary-foreground font-bold shadow-sm'
                        : 'hover:bg-secondary text-foreground font-semibold'
                    }`}
                  >
                    <div className="min-w-0 pr-2">
                      <span className="block truncate">{loc.name}</span>
                      <span className={`text-[10px] block font-medium truncate ${isSelected ? 'text-primary-foreground/80' : 'text-muted-foreground'}`}>
                        {loc.description}
                      </span>
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0">
                      {loc.source && loc.source !== 'local' && (
                        <span className={`text-[9px] px-1.5 py-0.5 rounded border font-semibold ${
                          isSelected ? 'border-primary-foreground/30 text-primary-foreground' : 'bg-secondary border-border text-muted-foreground'
                        }`}>
                          Map
                        </span>
                      )}
                      {isSelected && <Check className="w-4 h-4 shrink-0" />}
                    </div>
                  </button>
                );
              })
            )}
          </div>
        </div>
      )}
    </div>
  );
}
