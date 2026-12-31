// Browse filters, and rules about listings shared by pages and API routes.

export const LISTING_TYPES = ["Private Room", "Shared Room", "Entire Studio", "Entire 1BR", "Entire 2BR"] as const;

/** "Female only" and "male only" are for shared homes. Fair housing law doesn't allow them for whole units. */
export const allowsGenderPreference = (type: string | null) => type === "Private Room" || type === "Shared Room";

export type ListingFilters = {
  from: string; // move-in, YYYY-MM-DD
  to: string; // move-out, YYYY-MM-DD
  maxPrice: string;
  type: string;
  maxWalk: string;
};

export const EMPTY_FILTERS: ListingFilters = { from: "", to: "", maxPrice: "", type: "", maxWalk: "" };

export type FilterableListing = {
  type: string;
  price: number;
  available_from: string;
  available_to: string | null;
  dwinelle_distance: number | null;
};

const isDate = (value: string | null): value is string =>
  !!value && /^\d{4}-\d{2}-\d{2}$/.test(value) && !isNaN(Date.parse(value));
const isPositiveInt = (value: string | null): value is string => !!value && /^[1-9]\d{0,5}$/.test(value);

/** Reads filters from a query string, dropping anything malformed. */
export function parseFilters(params: { get(name: string): string | null }): ListingFilters {
  const from = params.get("from");
  const to = params.get("to");
  const max = params.get("max");
  const type = params.get("type");
  const walk = params.get("walk");
  return {
    from: isDate(from) ? from : "",
    to: isDate(to) ? to : "",
    maxPrice: isPositiveInt(max) ? max : "",
    type: type && (LISTING_TYPES as readonly string[]).includes(type) ? type : "",
    maxWalk: isPositiveInt(walk) ? walk : "",
  };
}

export function filtersToParams(filters: ListingFilters): URLSearchParams {
  const params = new URLSearchParams();
  if (filters.from) params.set("from", filters.from);
  if (filters.to) params.set("to", filters.to);
  if (filters.maxPrice) params.set("max", filters.maxPrice);
  if (filters.type) params.set("type", filters.type);
  if (filters.maxWalk) params.set("walk", filters.maxWalk);
  return params;
}

export const hasFilters = (filters: ListingFilters) => Object.values(filters).some(Boolean);

/** Listings with no end date count as available for any move-out date. */
export function matchesFilters(listing: FilterableListing, filters: ListingFilters): boolean {
  if (filters.from && listing.available_from > filters.from) return false;
  // Without a move-in date, the place still has to open up before the move-out date
  if (!filters.from && filters.to && listing.available_from >= filters.to) return false;
  if (filters.from && listing.available_to && listing.available_to <= filters.from) return false;
  if (filters.to && listing.available_to && listing.available_to < filters.to) return false;
  if (filters.maxPrice && listing.price > Number(filters.maxPrice)) return false;
  if (filters.type && listing.type !== filters.type) return false;
  if (filters.maxWalk && (listing.dwinelle_distance == null || listing.dwinelle_distance > Number(filters.maxWalk))) return false;
  return true;
}

/** Today's date in Berkeley, as YYYY-MM-DD. */
export const berkeleyToday = () => new Intl.DateTimeFormat("en-CA", { timeZone: "America/Los_Angeles" }).format(new Date());

/** Formats a YYYY-MM-DD date without shifting it a day in US time zones. */
export function formatDay(date: string, options: Intl.DateTimeFormatOptions = { month: "short", day: "numeric" }): string {
  return new Date(`${date}T00:00:00`).toLocaleDateString("en-US", options);
}
