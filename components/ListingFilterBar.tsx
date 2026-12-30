"use client";

import { useState } from "react";
import { EMPTY_FILTERS, hasFilters, LISTING_TYPES, ListingFilters } from "@/lib/listingFilters";

const PRICES = [800, 1000, 1200, 1400, 1600, 2000, 2500];
const WALKS = [5, 10, 15, 20, 30];

const field = "w-full h-10 px-3 rounded-xl border border-black/[0.08] bg-white text-sm text-gray-900 outline-none focus:ring-2 focus:ring-black/10";
const label = "text-xs font-medium text-gray-500 block mb-1";

export default function ListingFilterBar({
  filters,
  onChange,
}: {
  filters: ListingFilters;
  onChange: (filters: ListingFilters) => void;
}) {
  const [showMore, setShowMore] = useState(false);
  const set = (key: keyof ListingFilters) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) =>
    onChange({ ...filters, [key]: e.target.value });
  const badDates = !!filters.from && !!filters.to && filters.to <= filters.from;
  const extraCount = [filters.type, filters.maxWalk].filter(Boolean).length;
  // Phones show dates and price; the rest sits behind "More filters"
  const extra = showMore ? "" : "hidden sm:block";

  return (
    <div>
      <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5">
        <div className="min-w-0">
          <label htmlFor="f-from" className={label}>Move in</label>
          <input id="f-from" type="date" value={filters.from} onChange={set("from")} className={field} />
        </div>
        <div className="min-w-0">
          <label htmlFor="f-to" className={label}>Move out</label>
          <input id="f-to" type="date" min={filters.from || undefined} value={filters.to} onChange={set("to")} className={field} />
        </div>
        <div className="min-w-0">
          <label htmlFor="f-price" className={label}>Max price</label>
          <select id="f-price" value={filters.maxPrice} onChange={set("maxPrice")} className={field}>
            <option value="">Any</option>
            {[...new Set([...PRICES, ...(filters.maxPrice ? [Number(filters.maxPrice)] : [])])].sort((a, b) => a - b).map((p) => (
              <option key={p} value={p}>${p.toLocaleString()}</option>
            ))}
          </select>
        </div>
        <div className="min-w-0 sm:hidden self-end">
          <button
            type="button"
            aria-expanded={showMore}
            onClick={() => setShowMore((v) => !v)}
            className="w-full h-10 rounded-xl border border-black/[0.08] text-sm font-medium text-gray-700 cursor-pointer"
          >
            {showMore ? "Fewer filters" : `More filters${extraCount ? ` (${extraCount})` : ""}`}
          </button>
        </div>
        <div className={`min-w-0 ${extra}`}>
          <label htmlFor="f-type" className={label}>Room type</label>
          <select id="f-type" value={filters.type} onChange={set("type")} className={field}>
            <option value="">Any</option>
            {LISTING_TYPES.map((t) => <option key={t} value={t}>{t}</option>)}
          </select>
        </div>
        <div className={`min-w-0 ${extra}`}>
          <label htmlFor="f-walk" className={label}>Walk to campus</label>
          <select id="f-walk" value={filters.maxWalk} onChange={set("maxWalk")} className={field}>
            <option value="">Any</option>
            {[...new Set([...WALKS, ...(filters.maxWalk ? [Number(filters.maxWalk)] : [])])].sort((a, b) => a - b).map((w) => (
              <option key={w} value={w}>{w} min or less</option>
            ))}
          </select>
        </div>
      </div>
      {(badDates || hasFilters(filters)) && (
        <div className="flex items-center justify-between gap-3 mt-2 min-h-5">
          <p role="alert" className="text-xs text-red-500">{badDates ? "Move-out needs to be after move-in." : ""}</p>
          <button type="button" onClick={() => onChange(EMPTY_FILTERS)} className="text-xs text-gray-500 hover:text-gray-900 underline underline-offset-2 cursor-pointer flex-shrink-0">
            Clear filters
          </button>
        </div>
      )}
    </div>
  );
}
