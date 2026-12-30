"use client";

import { useState, useEffect, Suspense } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import Navbar from "@/components/Navbar";
import OnboardingTooltip from "@/components/OnboardingTooltip";
import ListingFilterBar from "@/components/ListingFilterBar";
import LoginForm from "@/components/LoginForm";
import SafetyActions from "@/components/SafetyActions";
import { supabase } from "@/lib/supabase";
import { useAuth } from "@/contexts/AuthContext";
import { fetchPeople, needsName, saveName, type Person } from "@/lib/people";
import { loginPath } from "@/lib/nextPath";
import {
  berkeleyToday, filtersToParams, formatDay, hasFilters, matchesFilters, parseFilters, type ListingFilters,
} from "@/lib/listingFilters";

type Listing = {
  id: number;
  title: string | null;
  type: string;
  address: string;
  price: number;
  utilities_included: boolean;
  available_from: string;
  available_to: string | null;
  furnished: boolean;
  parking: boolean;
  pets: boolean;
  smokers: boolean;
  dwinelle_distance: number | null;
  gender_preference: string;
  num_roommates: number;
  roommate_genders: string | null;
  roommate_age_min: number | null;
  roommate_age_max: number | null;
  description: string;
  photos: string[];
  created_at: string;
  user_id: string;
};

const GRADIENTS = [
  "from-amber-100 to-orange-200",
  "from-blue-100 to-indigo-200",
  "from-pink-100 to-rose-200",
  "from-green-100 to-emerald-200",
  "from-violet-100 to-purple-200",
  "from-sky-100 to-cyan-200",
];

type Profile = { name: string; age: string; major: string; year_in_school: string; gender: string; bio: string; avatar_url: string };

function ProfileModal({ initialName, onSave, onClose }: { initialName: string; onSave: (p: Profile) => void; onClose: () => void }) {
  const [form, setForm] = useState<Profile>({ name: initialName, age: "", major: "", year_in_school: "", gender: "", bio: "", avatar_url: "" });
  const set = (k: keyof Profile) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) =>
    setForm((p) => ({ ...p, [k]: e.target.value }));
  const { name, age, major, year_in_school, gender } = form;
  const complete = [name, age, major, year_in_school, gender].every((v) => v.trim());
  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center">
      <div className="absolute inset-0 bg-black/20 backdrop-blur-sm" onClick={onClose} />
      <div className="relative bg-white sm:rounded-3xl rounded-t-3xl border border-black/[0.06] shadow-xl p-6 sm:p-7 w-full sm:max-w-sm max-h-[90vh] overflow-y-auto">
        <button onClick={onClose} className="absolute top-4 right-4 text-gray-400 hover:text-gray-700 cursor-pointer text-lg">✕</button>
        <h2 className="text-base font-semibold text-gray-900 mb-1">Complete your profile</h2>
        <p className="text-xs text-gray-400 mb-5">Helps people know who they&apos;re talking to.</p>
        <div className="space-y-3">
          <div>
            <input placeholder="Full name" value={form.name} onChange={set("name")} className="w-full px-3 py-2 rounded-xl border border-gray-200 bg-gray-50 text-sm outline-none focus:ring-2 focus:ring-black/10" />
            <p className="text-[10px] text-gray-400 mt-1 ml-1">People only see your first name</p>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <input placeholder="Age" type="number" value={form.age} onChange={set("age")} className="w-full px-3 py-2 rounded-xl border border-gray-200 bg-gray-50 text-sm outline-none focus:ring-2 focus:ring-black/10" />
            <select value={form.year_in_school} onChange={set("year_in_school")} className="w-full px-3 py-2 rounded-xl border border-gray-200 bg-gray-50 text-sm outline-none focus:ring-2 focus:ring-black/10 text-gray-700">
              <option value="">Year</option>
              <option>1st year</option><option>2nd year</option><option>3rd year</option><option>4th year</option><option>Graduate</option>
            </select>
          </div>
          <input placeholder="Major" value={form.major} onChange={set("major")} className="w-full px-3 py-2 rounded-xl border border-gray-200 bg-gray-50 text-sm outline-none focus:ring-2 focus:ring-black/10" />
          <select value={form.gender} onChange={set("gender")} className="w-full px-3 py-2 rounded-xl border border-gray-200 bg-gray-50 text-sm outline-none focus:ring-2 focus:ring-black/10 text-gray-700">
            <option value="">Gender</option>
            <option>Male</option><option>Female</option><option>Non-binary</option><option>Prefer not to say</option>
          </select>
          <textarea
            placeholder="Brief intro — your vibe, hobbies, living habits..."
            value={form.bio}
            onChange={set("bio")}
            rows={3}
            className="w-full px-3 py-2 rounded-xl border border-gray-200 bg-gray-50 text-sm outline-none focus:ring-2 focus:ring-black/10 resize-none"
          />
        </div>
        <button
          onClick={() => complete && onSave(form)}
          disabled={!complete}
          className="mt-5 w-full py-2.5 bg-black text-white text-sm font-semibold rounded-full hover:bg-gray-800 transition-all cursor-pointer disabled:opacity-40"
        >
          Save profile
        </button>
      </div>
    </div>
  );
}

function formatType(type: string): string {
  const map: Record<string, string> = {
    "1BR": "Entire 1BR", "2BR": "Entire 2BR",
    "Studio": "Entire Studio", "studio": "Entire Studio",
    "Full apartment": "Full Apartment",
  };
  return map[type] ?? type;
}

function formatRange(listing: Listing): string {
  const start = listing.available_from <= berkeleyToday() ? "Now" : formatDay(listing.available_from);
  return listing.available_to ? `${start} – ${formatDay(listing.available_to)}` : `${start}, no end date given`;
}

function Pill({ label }: { label: string }) {
  return (
    <span className="px-3 py-1 bg-gray-100 rounded-full text-xs text-gray-600 font-medium">
      {label}
    </span>
  );
}

function MessageModal({
  listing,
  listerName,
  onClose,
  userId,
}: {
  listing: Listing;
  listerName: string | null;
  onClose: () => void;
  userId: string | null;
}) {
  const [message, setMessage] = useState("");
  const [askName, setAskName] = useState(false);
  const [name, setName] = useState("");
  const [sent, setSent] = useState(false);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (userId) needsName(userId).then(setAskName);
  }, [userId]);

  const handleSend = async () => {
    if (!message.trim() || !userId) return;
    if (askName && !name.trim()) { setError("Add your first name."); return; }
    setSending(true);
    setError("");
    if (askName) {
      if (!(await saveName(userId, name))) {
        setSending(false);
        setError("Your name couldn't be saved. Please try again.");
        return;
      }
      setAskName(false);
    }
    const { error: sendError } = await supabase.from("messages").insert({
      sender_id: userId,
      recipient_id: listing.user_id,
      listing_id: listing.id,
      content: message.trim(),
    });
    setSending(false);
    if (sendError) {
      setError("Your message couldn't be sent. Please try again.");
      return;
    }
    setSent(true);

    // Fire-and-forget email notification to lister
    supabase.auth.getSession().then(({ data: { session } }) => {
      if (!session?.access_token) return;
      fetch("/api/notify/message", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "Authorization": `Bearer ${session.access_token}`,
        },
        body: JSON.stringify({
          recipient_id: listing.user_id,
          listing_id: listing.id,
        }),
      }).catch(() => {});
    });
  };

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center">
      <div
        className="absolute inset-0 bg-black/20 backdrop-blur-sm"
        onClick={onClose}
      />
      <div className="relative bg-white sm:rounded-3xl rounded-t-3xl border border-black/[0.06] shadow-xl p-6 sm:p-7 w-full sm:max-w-md sm:mx-4 max-h-[90vh] overflow-y-auto">
        <button
          onClick={onClose}
          className="absolute top-4 right-4 w-8 h-8 flex items-center justify-center text-gray-400 hover:text-gray-700 transition-colors cursor-pointer text-lg"
        >
          ✕
        </button>

        <div className="flex items-center gap-2 mb-5">
          <div className="w-7 h-7 bg-black rounded-md flex items-center justify-center">
            <span className="text-white text-xs font-bold">N</span>
          </div>
          <span className="text-base font-semibold tracking-tight text-gray-900">nestco</span>
        </div>

        {sent ? (
          <div className="text-center py-4">
            <div className="w-10 h-10 bg-black rounded-full flex items-center justify-center mx-auto mb-4">
              <svg width="16" height="16" viewBox="0 0 16 16" fill="none">
                <path d="M3 8L6.5 11.5L13 5" stroke="white" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
            </div>
            <h3 className="text-base font-bold text-gray-950 mb-1">Message sent!</h3>
            <p className="text-sm text-gray-400">{listerName ?? "The lister"} will be notified.</p>
          </div>
        ) : (
          <>
            <h3 className="text-base font-bold text-gray-950 mb-0.5">Message {listerName ?? "the lister"}</h3>
            <p className="text-xs text-gray-400 mb-4">{listing.address}</p>
            {askName && (
              <input
                value={name}
                onChange={(e) => { setName(e.target.value); setError(""); }}
                aria-label="Your first name"
                placeholder="Your first name"
                autoComplete="given-name"
                maxLength={40}
                className="w-full px-4 py-2.5 rounded-xl border border-gray-200 bg-gray-50 text-sm text-gray-900 placeholder-gray-400 outline-none focus:ring-2 focus:ring-black/10 mb-3"
              />
            )}
            <textarea
              value={message}
              onChange={(e) => setMessage(e.target.value)}
              placeholder={`Hi! I saw your listing for ${listing.address} on Nestco and I'm interested. Is it still available?`}
              rows={5}
              className="w-full px-4 py-3 rounded-xl border border-gray-200 bg-gray-50 text-sm text-gray-900 placeholder-gray-400 outline-none focus:ring-2 focus:ring-black/10 resize-none mb-3"
            />
            {error && <p className="text-red-500 text-xs mb-3">{error}</p>}
            <button
              onClick={handleSend}
              disabled={!message.trim() || sending}
              className="w-full py-2.5 bg-black text-white text-sm font-semibold rounded-full hover:bg-gray-800 transition-all cursor-pointer disabled:opacity-40"
            >
              {sending ? "Sending…" : "Send message"}
            </button>
          </>
        )}
      </div>
    </div>
  );
}

function ListingDetail({
  listing,
  lister,
  isOwn,
  displayedListings,
  savedIds,
  photoIndex,
  setPhotoIndex,
  onBack,
  onNavigate,
  onToggleSave,
  onMessage,
  onBlocked,
}: {
  listing: Listing;
  lister?: Person;
  isOwn: boolean;
  displayedListings: Listing[];
  savedIds: Set<number>;
  photoIndex: number;
  setPhotoIndex: (i: number) => void;
  onBack: () => void;
  onNavigate: (dir: "next" | "prev") => void;
  onToggleSave: (l: Listing) => void;
  onMessage: () => void;
  onBlocked: () => void;
}) {
  const [lightboxOpen, setLightboxOpen] = useState(false);
  useEffect(() => {
    if (!lightboxOpen) return;
    const handler = (e: KeyboardEvent) => { if (e.key === "Escape") setLightboxOpen(false); };
    window.addEventListener("keydown", handler);
    return () => window.removeEventListener("keydown", handler);
  }, [lightboxOpen]);

  const isSaved = savedIds.has(listing.id);

  return (
    <div className="max-w-3xl mx-auto">
      {/* Back */}
      <button
        onClick={onBack}
        className="flex items-center gap-1.5 text-sm text-gray-400 hover:text-gray-700 transition-colors mb-5 cursor-pointer"
      >
        <svg width="14" height="14" viewBox="0 0 14 14" fill="none">
          <path d="M9 11L5 7L9 3" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
        All sublets
      </button>

      {/* Card */}
      <div className="relative bg-white rounded-3xl border border-black/[0.06] overflow-hidden shadow-sm">
        {/* Lightbox */}
        {lightboxOpen && listing.photos?.length > 0 && (
          <div
            className="fixed inset-0 z-[9999] bg-black/95 flex items-center justify-center"
            onClick={() => setLightboxOpen(false)}
          >
            <img
              src={listing.photos[photoIndex]}
              alt={listing.address}
              className="max-h-screen max-w-screen object-contain"
              onClick={(e) => e.stopPropagation()}
            />
            {listing.photos.length > 1 && (
              <>
                <button
                  onClick={(e) => { e.stopPropagation(); setPhotoIndex(photoIndex === 0 ? listing.photos.length - 1 : photoIndex - 1); }}
                  className="absolute left-4 top-1/2 -translate-y-1/2 w-10 h-10 bg-white/10 hover:bg-white/20 rounded-full flex items-center justify-center text-white transition-colors cursor-pointer"
                >
                  <svg width="14" height="14" viewBox="0 0 14 14" fill="none"><path d="M9 11L5 7L9 3" stroke="white" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" /></svg>
                </button>
                <button
                  onClick={(e) => { e.stopPropagation(); setPhotoIndex(photoIndex === listing.photos.length - 1 ? 0 : photoIndex + 1); }}
                  className="absolute right-4 top-1/2 -translate-y-1/2 w-10 h-10 bg-white/10 hover:bg-white/20 rounded-full flex items-center justify-center text-white transition-colors cursor-pointer"
                >
                  <svg width="14" height="14" viewBox="0 0 14 14" fill="none"><path d="M5 3L9 7L5 11" stroke="white" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" /></svg>
                </button>
                <div className="absolute bottom-6 left-1/2 -translate-x-1/2 flex gap-2">
                  {listing.photos.map((_, i) => (
                    <button key={i} onClick={(e) => { e.stopPropagation(); setPhotoIndex(i); }}
                      className={`w-2 h-2 rounded-full transition-all cursor-pointer ${i === photoIndex ? "bg-white" : "bg-white/40"}`}
                    />
                  ))}
                </div>
              </>
            )}
            <button
              onClick={() => setLightboxOpen(false)}
              className="absolute top-4 right-4 w-9 h-9 bg-white/10 hover:bg-white/20 rounded-full flex items-center justify-center text-white transition-colors cursor-pointer"
            >
              <svg width="14" height="14" viewBox="0 0 14 14" fill="none"><path d="M2 2l10 10M12 2L2 12" stroke="white" strokeWidth="1.8" strokeLinecap="round" /></svg>
            </button>
          </div>
        )}

        {/* Photo */}
        <div className={`relative aspect-[16/9] ${listing.photos?.length > 0 ? "" : `bg-gradient-to-br ${GRADIENTS[listing.id % GRADIENTS.length]}`}`}>
          {listing.photos?.length > 0 && (
            <img
              src={listing.photos[photoIndex]}
              alt={listing.address}
              className="w-full h-full object-cover cursor-zoom-in"
              onClick={() => setLightboxOpen(true)}
            />
          )}
          <div className="absolute top-3 left-3 px-2.5 py-1 bg-black/70 backdrop-blur-sm rounded-full text-white text-xs font-medium">
            {formatType(listing.type)}
          </div>
          {listing.photos?.length > 1 && (
            <>
              <button
                onPointerDown={(e) => e.stopPropagation()}
                onClick={(e) => { e.stopPropagation(); setPhotoIndex(photoIndex === 0 ? listing.photos.length - 1 : photoIndex - 1); }}
                className="absolute left-3 top-1/2 -translate-y-1/2 w-8 h-8 bg-black/50 backdrop-blur-sm rounded-full flex items-center justify-center text-white hover:bg-black/70 transition-colors cursor-pointer"
              >
                <svg width="12" height="12" viewBox="0 0 14 14" fill="none"><path d="M9 11L5 7L9 3" stroke="white" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" /></svg>
              </button>
              <button
                onPointerDown={(e) => e.stopPropagation()}
                onClick={(e) => { e.stopPropagation(); setPhotoIndex(photoIndex === listing.photos.length - 1 ? 0 : photoIndex + 1); }}
                className="absolute right-3 top-1/2 -translate-y-1/2 w-8 h-8 bg-black/50 backdrop-blur-sm rounded-full flex items-center justify-center text-white hover:bg-black/70 transition-colors cursor-pointer"
              >
                <svg width="12" height="12" viewBox="0 0 14 14" fill="none"><path d="M5 3L9 7L5 11" stroke="white" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" /></svg>
              </button>
              <div className="absolute bottom-3 left-1/2 -translate-x-1/2 flex gap-1.5">
                {listing.photos.map((_, i) => (
                  <button key={i} onPointerDown={(e) => e.stopPropagation()} onClick={(e) => { e.stopPropagation(); setPhotoIndex(i); }}
                    className={`w-1.5 h-1.5 rounded-full transition-all cursor-pointer ${i === photoIndex ? "bg-white" : "bg-white/50"}`}
                  />
                ))}
              </div>
              <div className="absolute bottom-3 right-3 px-2.5 py-1 bg-black/70 backdrop-blur-sm rounded-full text-white text-xs">
                {photoIndex + 1} / {listing.photos.length}
              </div>
            </>
          )}
        </div>

        {/* Content */}
        <div className="p-6">
          <div className="flex items-start justify-between mb-4">
            <div>
              <h1 className="text-lg font-bold text-gray-950 mb-0.5">{listing.title ?? listing.address}</h1>
              {listing.title && <p className="text-xs text-gray-500 mb-0.5">{listing.address}</p>}
              <p className="text-xs text-gray-400">
                Available {formatDay(listing.available_from, { month: "long", day: "numeric", year: "numeric" })}
                {listing.available_to ? ` – ${formatDay(listing.available_to, { month: "long", day: "numeric", year: "numeric" })}` : ", no end date given"}
              </p>
            </div>
            <div className="text-right flex-shrink-0 ml-4">
              <p className="text-xl font-bold text-gray-950">
                ${listing.price.toLocaleString()}
                <span className="text-sm font-normal text-gray-400">/mo</span>
              </p>
              {listing.utilities_included && <p className="text-[10px] text-gray-400">Utilities included</p>}
            </div>
          </div>

          <div className="flex flex-wrap gap-2 mb-5">
            <Pill label={listing.gender_preference === "female" ? "Female only" : listing.gender_preference === "male" ? "Male only" : "Any gender"} />
            {listing.furnished && <Pill label="Furnished" />}
            {listing.parking && <Pill label="Parking" />}
            {listing.pets && <Pill label="Pets OK" />}
            {listing.smokers && <Pill label="Smokers OK" />}
            {listing.utilities_included && <Pill label="Utils incl." />}
          </div>

          <div className="grid grid-cols-2 gap-x-6 gap-y-3 mb-5 text-sm">
            <div>
              <p className="text-gray-400 text-xs mb-0.5">Roommates</p>
              <p className="text-gray-900 font-medium">{listing.num_roommates}</p>
            </div>
            {listing.num_roommates > 0 && listing.roommate_genders && (
              <div>
                <p className="text-gray-400 text-xs mb-0.5">Roommate genders</p>
                <p className="text-gray-900 font-medium capitalize">{listing.roommate_genders}</p>
              </div>
            )}
            {(listing.roommate_age_min || listing.roommate_age_max) && (
              <div>
                <p className="text-gray-400 text-xs mb-0.5">Existing roommates&apos; ages</p>
                <p className="text-gray-900 font-medium">{listing.roommate_age_min ?? "—"} – {listing.roommate_age_max ?? "—"}</p>
              </div>
            )}
            {listing.dwinelle_distance != null && (
              <div>
                <p className="text-gray-400 text-xs mb-0.5">Distance to Dwinelle</p>
                <p className="text-gray-900 font-medium">{listing.dwinelle_distance} min walk</p>
              </div>
            )}
          </div>

          {listing.description && (
            <div className="mb-5">
              <p className="text-xs text-gray-400 mb-1.5">Description</p>
              <p className="text-sm text-gray-700 leading-relaxed whitespace-pre-line">{listing.description}</p>
            </div>
          )}

          {!isOwn && (
            <p className="text-sm text-gray-700 mb-4">
              Posted by <span className="font-semibold text-gray-900">{lister?.name ?? "a student"}</span>
              {lister?.school && <span className="text-gray-500">, verified {lister.school} student</span>}
            </p>
          )}

          {isOwn ? (
            <Link href="/my-listings" className="block pt-4 border-t border-black/[0.06] text-sm font-semibold text-gray-900 hover:underline">
              This is your listing. Manage it →
            </Link>
          ) : (
          <div className="pt-4 border-t border-black/[0.06] flex gap-3">
            <button
              onPointerDown={(e) => e.stopPropagation()}
              onClick={(e) => { e.stopPropagation(); onMessage(); }}
              className="flex-1 py-2.5 bg-black text-white text-sm font-semibold rounded-full hover:bg-gray-800 transition-colors cursor-pointer"
            >
              Message {lister?.name ?? "the lister"}
            </button>
            <button
              onPointerDown={(e) => e.stopPropagation()}
              onClick={(e) => { e.stopPropagation(); onToggleSave(listing); }}
              className={`w-10 h-10 flex items-center justify-center rounded-full border transition-all cursor-pointer flex-shrink-0 ${
                isSaved ? "bg-black border-black text-white" : "bg-white border-black/[0.08] text-gray-500 hover:border-gray-400"
              }`}
              title={isSaved ? "Unsave" : "Save listing"}
            >
              <svg width="14" height="14" viewBox="0 0 14 14" fill="none">
                <path d="M2 2.5C2 1.95 2.45 1.5 3 1.5H11C11.55 1.5 12 1.95 12 2.5V12.5L7 10L2 12.5V2.5Z"
                  stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round"
                  fill={isSaved ? "currentColor" : "none"} />
              </svg>
            </button>
          </div>
          )}
          {!isOwn && (
            <div className="mt-4 text-center">
              <SafetyActions userId={listing.user_id} name={lister?.name ?? null} kind="listing" targetId={listing.id} onBlocked={onBlocked} />
            </div>
          )}
        </div>
      </div>

      {/* Prev / Next arrows */}
      {displayedListings.length > 1 && displayedListings.some((l) => l.id === listing.id) && (() => {
        const idx = displayedListings.findIndex(l => l.id === listing.id);
        return (
          <div className="flex justify-between mt-4">
            <button
              onClick={() => onNavigate("prev")}
              disabled={idx <= 0}
              className="flex items-center gap-1 text-xs text-gray-400 hover:text-gray-700 disabled:opacity-30 transition-colors cursor-pointer"
            >
              <svg width="12" height="12" viewBox="0 0 14 14" fill="none"><path d="M9 11L5 7L9 3" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round"/></svg>
              Previous
            </button>
            <span className="text-xs text-gray-300">{idx + 1} / {displayedListings.length}</span>
            <button
              onClick={() => onNavigate("next")}
              disabled={idx >= displayedListings.length - 1}
              className="flex items-center gap-1 text-xs text-gray-400 hover:text-gray-700 disabled:opacity-30 transition-colors cursor-pointer"
            >
              Next
              <svg width="12" height="12" viewBox="0 0 14 14" fill="none"><path d="M5 3L9 7L5 11" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round"/></svg>
            </button>
          </div>
        );
      })()}
    </div>
  );
}

/** What logged-out visitors get instead of listings: a count for their filters, and login. */
function LoginGate({ filters, nextPath, forListing }: { filters: ListingFilters; nextPath: string; forListing: boolean }) {
  const [count, setCount] = useState<number | null>(null);
  const query = filtersToParams(filters).toString();

  useEffect(() => {
    const controller = new AbortController();
    const timer = setTimeout(() => {
      fetch(`/api/listings/count?${query}`, { signal: controller.signal })
        .then((r) => (r.ok ? r.json() : null))
        .then((d) => setCount(typeof d?.count === "number" ? d.count : null))
        .catch(() => {});
    }, 250);
    return () => { clearTimeout(timer); controller.abort(); };
  }, [query]);

  const sublets = `${count} sublet${count === 1 ? "" : "s"}`;
  const heading = forListing
    ? "Log in to see this sublet"
    : count === null
    ? "Log in to see sublets"
    : count === 0
    ? "Nothing matches yet"
    : hasFilters(filters)
    ? `${sublets} match${count === 1 ? "es" : ""} your search`
    : `${sublets} available`;

  return (
    <div className="relative">
      {/* Empty shapes only. Never put real listing data here: it would reach the browser. */}
      <div aria-hidden className="grid grid-cols-2 lg:grid-cols-3 gap-3 sm:gap-4 opacity-60 max-h-[520px] overflow-hidden">
        {GRADIENTS.map((gradient) => (
          <div key={gradient} className="bg-white rounded-2xl border border-black/[0.06] overflow-hidden">
            <div className={`h-32 bg-gradient-to-br ${gradient}`} />
            <div className="p-3.5 space-y-2">
              <div className="h-3 w-1/3 rounded bg-gray-200" />
              <div className="h-3 w-3/4 rounded bg-gray-100" />
              <div className="h-3 w-1/2 rounded bg-gray-100" />
            </div>
          </div>
        ))}
      </div>
      <div className="absolute inset-x-0 top-6 sm:top-12 flex justify-center px-2">
        <div className="bg-white rounded-3xl border border-black/[0.06] shadow-xl p-6 sm:p-7 w-full max-w-sm text-center">
          <h2 aria-live="polite" className="text-lg font-bold text-gray-950 mb-1">{heading}</h2>
          <p className="text-sm text-gray-500 mb-5">
            {count === 0 && !forListing
              ? "Try wider dates or a higher price, or join now and check back."
              : "Nestco is only open to students. Use your .edu email, no password needed."}
          </p>
          <LoginForm next={nextPath} buttonLabel={count && !forListing ? "Email me a link to see them" : "Email me a login link"} />
          <p className="text-xs text-gray-400 mt-3">New here? This creates your free account.</p>
        </div>
      </div>
    </div>
  );
}

function BrowseContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { user, loading: authLoading } = useAuth();
  const userId = user?.id;
  const [filters, setFilters] = useState<ListingFilters>(() => parseFilters(searchParams));
  const [listings, setListings] = useState<Listing[] | null>(null);
  const [loadError, setLoadError] = useState(false);
  const [photoIndex, setPhotoIndex] = useState(0);
  const [showMessageModal, setShowMessageModal] = useState(false);
  const [people, setPeople] = useState<Record<string, Person>>({});
  const [userProfile, setUserProfile] = useState<Profile | null>(null);
  const [profileLoaded, setProfileLoaded] = useState(false);
  const [profileBannerDismissed, setProfileBannerDismissed] = useState(false);
  const [showProfileModal, setShowProfileModal] = useState(false);
  const [savedIds, setSavedIds] = useState<Set<number>>(new Set());

  const listingId = searchParams.get("listing");
  const selectedListing = listings?.find((l) => String(l.id) === listingId) ?? null;
  // Set by "Browse matches" after posting a request
  const matchIds = (searchParams.get("listings") ?? "").split(",").filter((id) => /^\d+$/.test(id));
  const visibleListings = (listings ?? []).filter(
    (l) => matchesFilters(l, filters) && (matchIds.length === 0 || matchIds.includes(String(l.id)))
  );

  const browsePath = (listing?: string | number | null) => {
    const params = filtersToParams(filters);
    if (matchIds.length) params.set("listings", matchIds.join(","));
    if (listing) params.set("listing", String(listing));
    const query = params.toString();
    return query ? `/?${query}` : "/";
  };

  // Keep filters in the URL so they survive logging in, refreshing and sharing a link
  const changeFilters = (next: ListingFilters) => {
    setFilters(next);
    const params = filtersToParams(next);
    if (matchIds.length) params.set("listings", matchIds.join(","));
    const query = params.toString();
    window.history.replaceState(null, "", query ? `/?${query}` : "/");
  };

  // Only logged-in users load listing data
  useEffect(() => {
    if (!userId) return;
    supabase
      .from("listings")
      .select("*")
      .or(`available_to.is.null,available_to.gte.${berkeleyToday()}`)
      .order("created_at", { ascending: false })
      .then(({ data, error }) => {
        if (error) setLoadError(true);
        else setListings(data as Listing[]);
      });
    supabase.from("profiles").select("*").eq("user_id", userId).maybeSingle()
      .then(({ data, error }) => {
        if (data) setUserProfile(data as Profile);
        if (!error) setProfileLoaded(true);
      });
    supabase.from("saved_listings").select("listing_id").eq("user_id", userId)
      .then(({ data }) => {
        if (data) setSavedIds(new Set(data.map((r) => r.listing_id)));
      });
  }, [userId]);

  const listerId = selectedListing?.user_id;
  useEffect(() => {
    if (!userId || !listerId) return;
    fetchPeople([listerId]).then((found) => setPeople((prev) => ({ ...prev, ...found })));
  }, [userId, listerId]);

  const toggleSave = async (listing: Listing) => {
    if (!userId) return;
    const isSaved = savedIds.has(listing.id);
    const { error } = isSaved
      ? await supabase.from("saved_listings").delete().eq("user_id", userId).eq("listing_id", listing.id)
      : await supabase.from("saved_listings").insert({ user_id: userId, listing_id: listing.id });
    if (error) return;
    setSavedIds((prev) => {
      const next = new Set(prev);
      if (isSaved) next.delete(listing.id);
      else next.add(listing.id);
      return next;
    });
  };

  const openListing = (listing: Listing) => {
    setPhotoIndex(0);
    router.push(browsePath(listing.id), { scroll: false });
  };

  const navigateToListing = (dir: "next" | "prev") => {
    const idx = visibleListings.findIndex((l) => l.id === selectedListing?.id);
    const target = visibleListings[idx + (dir === "next" ? 1 : -1)];
    if (idx >= 0 && target) openListing(target);
  };

  const profileIncomplete = !userProfile ||
    !userProfile.name?.trim() ||
    !userProfile.age ||
    !userProfile.major?.trim() ||
    !userProfile.year_in_school?.trim() ||
    !userProfile.gender?.trim();

  return (
    <div className="min-h-[100dvh] flex flex-col" style={{ backgroundColor: "#F4F2EC" }}>
      <Navbar />
      {user && <OnboardingTooltip />}

      {showProfileModal && (
        <ProfileModal
          initialName={userProfile?.name ?? ""}
          onClose={() => setShowProfileModal(false)}
          onSave={async (p) => {
            if (!userId) return;
            const { error } = await supabase.from("profiles").upsert({ user_id: userId, ...p, updated_at: new Date().toISOString() });
            if (error) return;
            setUserProfile(p);
            setShowProfileModal(false);
          }}
        />
      )}

      {showMessageModal && selectedListing && (
        <MessageModal
          listing={selectedListing}
          listerName={people[selectedListing.user_id]?.name ?? null}
          onClose={() => setShowMessageModal(false)}
          userId={userId ?? null}
        />
      )}

      <main className="w-full max-w-6xl mx-auto px-4 sm:px-6 py-5 sm:py-8">
        {selectedListing && user ? (
          <ListingDetail
            key={selectedListing.id}
            listing={selectedListing}
            lister={people[selectedListing.user_id]}
            isOwn={selectedListing.user_id === userId}
            displayedListings={visibleListings}
            savedIds={savedIds}
            photoIndex={photoIndex}
            setPhotoIndex={setPhotoIndex}
            onBack={() => router.push(browsePath(), { scroll: false })}
            onNavigate={navigateToListing}
            onToggleSave={toggleSave}
            onMessage={() => setShowMessageModal(true)}
            onBlocked={() => {
              setListings((prev) => prev?.filter((l) => l.user_id !== selectedListing.user_id) ?? null);
              router.replace(browsePath(), { scroll: false });
            }}
          />
        ) : (
          <>
            <div className="flex items-center justify-between gap-4 mb-4 sm:mb-5">
              <h1 className="text-xl sm:text-3xl font-bold tracking-tight text-gray-950">Student sublets near Berkeley</h1>
              <Link
                href={user ? "/create" : loginPath("/create")}
                className="flex-shrink-0 px-4 py-2.5 bg-black text-white text-sm font-semibold rounded-full hover:bg-gray-800 transition-colors"
              >
                Post a sublet
              </Link>
            </div>

            <div className="mb-5 sm:mb-6">
              <ListingFilterBar filters={filters} onChange={changeFilters} />
            </div>

            {authLoading ? null : !user ? (
              <LoginGate filters={filters} nextPath={browsePath(listingId)} forListing={!!listingId} />
            ) : (
              <>
                {profileLoaded && !profileBannerDismissed && profileIncomplete && (
                  <div className="flex items-center justify-between gap-3 mb-4 px-4 py-3 bg-black/[0.04] rounded-2xl">
                    <p className="text-sm text-gray-700">
                      <span className="font-medium">Complete your profile</span>
                      <span className="text-gray-500"> so people know who they&apos;re talking to</span>
                    </p>
                    <div className="flex items-center gap-2 shrink-0">
                      <button onClick={() => setShowProfileModal(true)} className="text-sm font-semibold text-gray-900 hover:underline cursor-pointer">
                        Complete →
                      </button>
                      <button
                        onClick={() => setProfileBannerDismissed(true)}
                        className="w-5 h-5 flex items-center justify-center rounded-full hover:bg-black/10 transition-colors cursor-pointer"
                        aria-label="Dismiss"
                      >
                        <svg width="8" height="8" viewBox="0 0 8 8" fill="none">
                          <path d="M1.5 1.5l5 5M6.5 1.5l-5 5" stroke="#6b7280" strokeWidth="1.5" strokeLinecap="round"/>
                        </svg>
                      </button>
                    </div>
                  </div>
                )}

                {loadError ? (
                  <p className="text-sm text-gray-500 py-16 text-center">Couldn&apos;t load sublets. Refresh the page to try again.</p>
                ) : listings === null ? (
                  <p className="text-sm text-gray-400 py-16 text-center">Loading…</p>
                ) : (
                  <>
                    {listingId && (
                      <p className="text-sm text-gray-700 mb-4 px-4 py-3 bg-black/[0.04] rounded-2xl">That sublet is no longer available. Here are others.</p>
                    )}
                    <p aria-live="polite" className="text-sm text-gray-500 mb-4">
                      <span className="font-semibold text-gray-900">{visibleListings.length} sublet{visibleListings.length !== 1 ? "s" : ""}</span>
                      {matchIds.length || hasFilters(filters) ? ` match${visibleListings.length === 1 ? "es" : ""} your ${matchIds.length ? "request" : "search"}` : " available"}
                      {matchIds.length > 0 && (
                        <Link href={`/?${filtersToParams(filters)}`} className="ml-3 font-semibold text-gray-900 hover:underline">Show all sublets</Link>
                      )}
                    </p>
                    {visibleListings.length === 0 ? (
                      <div className="text-center py-16 text-sm text-gray-500">
                        <p>{hasFilters(filters) ? "Nothing matches. Try wider dates or a higher price." : "No sublets yet. Check back soon."}</p>
                        <Link href="/requests" className="inline-block mt-3 font-semibold text-gray-900 hover:underline">
                          Post what you&apos;re looking for →
                        </Link>
                      </div>
                    ) : (
                      <div className="grid grid-cols-2 lg:grid-cols-3 gap-3 sm:gap-4">
                        {visibleListings.map((listing) => (
                          <ListingCard
                            key={listing.id}
                            listing={listing}
                            href={browsePath(listing.id)}
                            isOwn={listing.user_id === userId}
                            isSaved={savedIds.has(listing.id)}
                            onOpen={() => openListing(listing)}
                            onToggleSave={() => toggleSave(listing)}
                          />
                        ))}
                      </div>
                    )}
                  </>
                )}
              </>
            )}
          </>
        )}
      </main>
    </div>
  );
}

function ListingCard({
  listing,
  href,
  isOwn,
  isSaved,
  onOpen,
  onToggleSave,
}: {
  listing: Listing;
  href: string;
  isOwn: boolean;
  isSaved: boolean;
  onOpen: () => void;
  onToggleSave: () => void;
}) {
  const photo = listing.photos?.[0];
  return (
    <div className="relative bg-white rounded-2xl border border-black/[0.06] overflow-hidden hover:shadow-md transition-shadow">
      <a
        href={href}
        onClick={(e) => {
          if (e.metaKey || e.ctrlKey || e.shiftKey) return; // let the browser open a new tab
          e.preventDefault();
          onOpen();
        }}
        className="block"
      >
        <div className={`h-32 sm:h-40 ${photo ? "" : `bg-gradient-to-br ${GRADIENTS[listing.id % GRADIENTS.length]}`}`}>
          {photo && <img src={photo} alt="" className="w-full h-full object-cover" />}
        </div>
        <div className="p-3.5">
          <p className="text-base font-bold text-gray-900">
            ${listing.price.toLocaleString()}<span className="text-xs font-normal text-gray-500">/mo</span>
          </p>
          <h2 className="font-medium text-gray-900 text-sm leading-tight mt-0.5 line-clamp-1">{listing.title ?? listing.address}</h2>
          <p className="text-xs text-gray-500 mt-1">{formatType(listing.type)}</p>
          <p className="text-xs text-gray-500 mt-0.5">{formatRange(listing)}</p>
          {listing.dwinelle_distance != null && <p className="text-xs text-gray-500 mt-0.5">{listing.dwinelle_distance} min walk</p>}
        </div>
      </a>
      {isOwn ? (
        <div className="absolute top-2 left-2 px-2 py-0.5 bg-white/90 rounded-full text-[11px] font-semibold text-gray-700">Your listing</div>
      ) : (
        <button
          onClick={onToggleSave}
          aria-pressed={isSaved}
          aria-label={isSaved ? "Unsave" : "Save"}
          className={`absolute top-2 right-2 w-9 h-9 rounded-full flex items-center justify-center cursor-pointer ${isSaved ? "bg-black" : "bg-black/40 hover:bg-black/60"}`}
        >
          <svg width="13" height="13" viewBox="0 0 14 14" fill="none">
            <path d="M2 2.5C2 1.95 2.45 1.5 3 1.5H11C11.55 1.5 12 1.95 12 2.5V12.5L7 10L2 12.5V2.5Z"
              fill={isSaved ? "white" : "none"} stroke="white" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round"/>
          </svg>
        </button>
      )}
    </div>
  );
}

export default function Browse() {
  return (
    <Suspense fallback={null}>
      <BrowseContent />
    </Suspense>
  );
}
