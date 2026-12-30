"use client";
import { useState, useEffect, useRef } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import Navbar from "@/components/Navbar";
import { supabase } from "@/lib/supabase";
import { useAuth } from "@/contexts/AuthContext";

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
  roommate_age_min: number | null;
  roommate_age_max: number | null;
  description: string;
  photos: string[];
  created_at: string;
};

const GRADIENTS = [
  "from-amber-100 to-orange-200",
  "from-blue-100 to-indigo-200",
  "from-pink-100 to-rose-200",
  "from-green-100 to-emerald-200",
  "from-violet-100 to-purple-200",
  "from-sky-100 to-cyan-200",
];

const LISTING_TYPES = ["Private Room", "Shared Room", "Entire Studio", "Entire 1BR", "Entire 2BR"];

function formatDate(dateStr: string): string {
  return new Date(dateStr).toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}

function PillToggle({ value, onChange }: { value: boolean; onChange: (v: boolean) => void }) {
  return (
    <div className="flex gap-1.5">
      <button type="button" onClick={() => onChange(false)}
        className={`px-3 py-1.5 rounded-full text-xs font-medium border transition-all cursor-pointer ${!value ? "bg-black text-white border-black" : "bg-white text-gray-600 border-gray-200 hover:border-gray-400"}`}>
        No
      </button>
      <button type="button" onClick={() => onChange(true)}
        className={`px-3 py-1.5 rounded-full text-xs font-medium border transition-all cursor-pointer ${value ? "bg-black text-white border-black" : "bg-white text-gray-600 border-gray-200 hover:border-gray-400"}`}>
        Yes
      </button>
    </div>
  );
}

function ViewModal({ listing, onClose, onEdit }: {
  listing: Listing;
  onClose: () => void;
  onEdit: () => void;
}) {
  const [photoIndex, setPhotoIndex] = useState(0);
  const hasPhotos = listing.photos?.length > 0;
  const GRADIENTS_LOCAL = ["from-amber-100 to-orange-200","from-blue-100 to-indigo-200","from-pink-100 to-rose-200","from-green-100 to-emerald-200","from-violet-100 to-purple-200","from-sky-100 to-cyan-200"];

  const details = [
    { label: "Furnished", value: listing.furnished ? "Yes" : "No" },
    { label: "Utilities included", value: listing.utilities_included ? "Yes" : "No" },
    { label: "Pets ok", value: listing.pets ? "Yes" : "No" },
    { label: "Parking", value: listing.parking ? "Yes" : "No" },
    { label: "Gender preference", value: listing.gender_preference === "female" ? "Female only" : listing.gender_preference === "male" ? "Male only" : "Any" },
  ];

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center sm:p-4" style={{ backgroundColor: "rgba(0,0,0,0.4)" }} onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <div className="bg-white sm:rounded-3xl rounded-t-3xl w-full sm:max-w-lg max-h-[92vh] overflow-y-auto shadow-2xl">
        {/* Photo */}
        <div className={`relative h-48 sm:h-56 ${hasPhotos ? "" : `bg-gradient-to-br ${GRADIENTS_LOCAL[listing.id % GRADIENTS_LOCAL.length]}`} sm:rounded-t-3xl overflow-hidden`}>
          {hasPhotos && (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={listing.photos[photoIndex]} alt={listing.address} className="w-full h-full object-cover" />
          )}
          <div className="absolute top-3 left-3 px-2.5 py-1 bg-black/70 backdrop-blur-sm rounded-full text-white text-xs font-medium">
            {listing.type}
          </div>
          <button onClick={onClose} className="absolute top-3 right-3 w-7 h-7 bg-black/50 backdrop-blur-sm rounded-full flex items-center justify-center cursor-pointer">
            <svg width="12" height="12" viewBox="0 0 12 12" fill="none"><path d="M1 1l10 10M11 1L1 11" stroke="white" strokeWidth="1.8" strokeLinecap="round"/></svg>
          </button>
          {hasPhotos && listing.photos.length > 1 && (
            <>
              <button onClick={() => setPhotoIndex((i) => Math.max(0, i - 1))} className="absolute left-2 top-1/2 -translate-y-1/2 w-7 h-7 bg-black/40 rounded-full flex items-center justify-center cursor-pointer">
                <svg width="12" height="12" viewBox="0 0 12 12" fill="none"><path d="M8 10L4 6l4-4" stroke="white" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"/></svg>
              </button>
              <button onClick={() => setPhotoIndex((i) => Math.min(listing.photos.length - 1, i + 1))} className="absolute right-2 top-1/2 -translate-y-1/2 w-7 h-7 bg-black/40 rounded-full flex items-center justify-center cursor-pointer">
                <svg width="12" height="12" viewBox="0 0 12 12" fill="none"><path d="M4 10l4-4-4-4" stroke="white" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"/></svg>
              </button>
              <div className="absolute bottom-2 right-3 px-2 py-0.5 bg-black/50 rounded-full text-white text-[10px]">{photoIndex + 1} / {listing.photos.length}</div>
            </>
          )}
        </div>

        {/* Content */}
        <div className="px-6 py-5">
          <div className="flex items-start justify-between gap-2 mb-0.5">
            <div className="flex items-center gap-2 min-w-0">
              <h2 className="text-lg font-bold text-gray-950 leading-snug truncate">{listing.title ?? listing.address}</h2>
              {listing.available_to && new Date(listing.available_to) < new Date() && (
                <span className="shrink-0 px-2 py-0.5 text-[10px] font-semibold rounded-full bg-red-100 text-red-600 uppercase tracking-wide">Expired</span>
              )}
            </div>
            <span className="text-lg font-bold text-gray-950 flex-shrink-0">${listing.price.toLocaleString()}<span className="text-sm font-normal text-gray-400">/mo</span></span>
          </div>
          {listing.title && (
            <p className="text-xs text-gray-400 mb-1">{listing.address}</p>
          )}

          <p className="text-sm text-gray-400 mb-4">
            Available {formatDate(listing.available_from)}{listing.available_to ? ` – ${formatDate(listing.available_to)}` : ""}
          </p>

          <div className="grid grid-cols-2 gap-x-4 gap-y-2.5 mb-4 p-4 bg-gray-50 rounded-2xl">
            {details.map(({ label, value }) => (
              <div key={label}>
                <p className="text-[10px] text-gray-400 uppercase tracking-wide font-medium">{label}</p>
                <p className="text-sm font-medium text-gray-900 mt-0.5">{value}</p>
              </div>
            ))}
          </div>

          {listing.description && (
            <p className="text-sm text-gray-600 leading-relaxed mb-5">{listing.description}</p>
          )}

          <button onClick={() => { onClose(); onEdit(); }}
            className="w-full py-3 bg-black text-white text-sm font-semibold rounded-full hover:bg-gray-800 transition-colors cursor-pointer">
            Edit listing
          </button>
        </div>
      </div>
    </div>
  );
}

function EditModal({ listing, onClose, onSave }: {
  listing: Listing;
  onClose: () => void;
  onSave: (updated: Listing) => void;
}) {
  const { user } = useAuth();
  const [title, setTitle] = useState(listing.title ?? "");
  const [type, setType] = useState(listing.type);
  const [address, setAddress] = useState(listing.address);
  const [price, setPrice] = useState(String(listing.price));
  const [availableFrom, setAvailableFrom] = useState(listing.available_from ?? "");
  const [availableTo, setAvailableTo] = useState(listing.available_to ?? "");
  const [description, setDescription] = useState(listing.description ?? "");
  const [furnished, setFurnished] = useState(listing.furnished);
  const [utilitiesIncluded, setUtilitiesIncluded] = useState(listing.utilities_included);
  const [pets, setPets] = useState(listing.pets);
  const [parking, setParking] = useState(listing.parking);
  const [genderPreference, setGenderPreference] = useState(listing.gender_preference ?? "any");
  const [photos, setPhotos] = useState<string[]>(listing.photos ?? []);
  const [saving, setSaving] = useState(false);
  const [uploadingPhoto, setUploadingPhoto] = useState(false);
  const [photoError, setPhotoError] = useState("");
  const photoInputRef = useRef<HTMLInputElement>(null);

  const handlePhotoUpload = async (files: FileList | null) => {
    if (!user || !files || files.length === 0) return;
    setUploadingPhoto(true);
    setPhotoError("");
    const newUrls: string[] = [];
    const { toJpegBlob } = await import("@/lib/imageUtils");
    for (const file of Array.from(files).slice(0, 6 - photos.length)) {
      const path = `${user.id}/${crypto.randomUUID()}.jpg`;
      const jpeg = await toJpegBlob(file).catch(() => null);
      if (!jpeg) {
        setPhotoError(`Your browser can't open ${file.name}. Choose a JPEG or PNG instead.`);
        continue;
      }
      const { error } = await supabase.storage.from("listing-photos").upload(path, jpeg, { contentType: "image/jpeg", upsert: false });
      if (!error) {
        const { data } = supabase.storage.from("listing-photos").getPublicUrl(path);
        newUrls.push(data.publicUrl);
      } else {
        setPhotoError(`${file.name} couldn't be uploaded. Please try again.`);
      }
    }
    setPhotos((prev) => [...prev, ...newUrls]);
    setUploadingPhoto(false);
    if (photoInputRef.current) photoInputRef.current.value = "";
  };

  const handleSave = async () => {
    setSaving(true);
    const updates = {
      title: title.trim() || null,
      type,
      address,
      price: Number(price),
      available_from: availableFrom || listing.available_from,
      available_to: availableTo || null,
      description,
      furnished,
      utilities_included: utilitiesIncluded,
      pets,
      parking,
      gender_preference: genderPreference,
      photos,
    };
    const { error } = await supabase.from("listings").update(updates).eq("id", listing.id);
    setSaving(false);
    if (!error) {
      onSave({ ...listing, ...updates });
      onClose();
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center sm:p-4" style={{ backgroundColor: "rgba(0,0,0,0.4)" }} onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <div className="bg-white sm:rounded-3xl rounded-t-3xl w-full sm:max-w-lg max-h-[92vh] overflow-y-auto shadow-2xl">
        {/* Header */}
        <div className="flex items-center justify-between px-6 pt-6 pb-4 border-b border-black/[0.06]">
          <h2 className="text-lg font-bold text-gray-950">Edit listing</h2>
          <button onClick={onClose} className="w-8 h-8 flex items-center justify-center rounded-full hover:bg-gray-100 transition-colors cursor-pointer">
            <svg width="14" height="14" viewBox="0 0 14 14" fill="none"><path d="M1.5 1.5l11 11M12.5 1.5l-11 11" stroke="#374151" strokeWidth="1.8" strokeLinecap="round"/></svg>
          </button>
        </div>

        <div className="px-6 py-5 flex flex-col gap-5">
          {/* Photos */}
          <div>
            <label className="text-xs font-medium text-gray-500 mb-2 block">Photos</label>
            {photos.length > 0 && (
              <div className="flex gap-2 flex-wrap mb-2">
                {photos.map((url, i) => (
                  <div key={i} className="relative w-20 h-20 rounded-xl overflow-hidden border border-gray-200 group">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={url} alt="" className="w-full h-full object-cover" />
                    {i === 0 && (
                      <span className="absolute bottom-1 left-1 px-1.5 py-0.5 bg-black/60 rounded text-white text-[9px] font-medium leading-none">Cover</span>
                    )}
                    {/* Delete */}
                    <button type="button" onClick={() => setPhotos((prev) => prev.filter((_, idx) => idx !== i))}
                      className="absolute top-1 right-1 w-5 h-5 bg-black/60 rounded-full flex items-center justify-center cursor-pointer">
                      <svg width="8" height="8" viewBox="0 0 8 8" fill="none"><path d="M1.5 1.5l5 5M6.5 1.5l-5 5" stroke="white" strokeWidth="1.5" strokeLinecap="round"/></svg>
                    </button>
                    {/* Reorder arrows */}
                    <div className="absolute bottom-1 right-1 flex gap-0.5">
                      {i > 0 && (
                        <button type="button"
                          onClick={() => setPhotos((prev) => { const a = [...prev]; [a[i-1], a[i]] = [a[i], a[i-1]]; return a; })}
                          className="w-5 h-5 bg-black/60 rounded flex items-center justify-center cursor-pointer">
                          <svg width="8" height="8" viewBox="0 0 8 8" fill="none"><path d="M5 1.5L2 4l3 2.5" stroke="white" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round"/></svg>
                        </button>
                      )}
                      {i < photos.length - 1 && (
                        <button type="button"
                          onClick={() => setPhotos((prev) => { const a = [...prev]; [a[i], a[i+1]] = [a[i+1], a[i]]; return a; })}
                          className="w-5 h-5 bg-black/60 rounded flex items-center justify-center cursor-pointer">
                          <svg width="8" height="8" viewBox="0 0 8 8" fill="none"><path d="M3 1.5L6 4 3 6.5" stroke="white" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round"/></svg>
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
            {photos.length < 6 && (
              <label className="flex items-center justify-center w-full h-12 rounded-xl border-2 border-dashed border-gray-200 bg-gray-50 cursor-pointer hover:border-gray-400 transition-colors">
                <span className="text-xs text-gray-400">{uploadingPhoto ? "Uploading..." : `+ Add photos (${6 - photos.length} left)`}</span>
                <input ref={photoInputRef} type="file" accept="image/*" multiple className="hidden" onChange={(e) => handlePhotoUpload(e.target.files)} />
              </label>
            )}
            {photoError && <p role="alert" className="text-xs text-red-500 mt-2">{photoError}</p>}
          </div>

          {/* Title */}
          <div>
            <label className="text-xs font-medium text-gray-500 mb-1.5 block">Listing title</label>
            <input type="text" value={title} onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g. Cozy furnished single near campus"
              className="w-full px-4 py-2.5 rounded-xl border border-gray-200 bg-gray-50 text-sm text-gray-900 placeholder-gray-400 outline-none focus:ring-2 focus:ring-black/10" />
          </div>

          {/* Type */}
          <div>
            <label className="text-xs font-medium text-gray-500 mb-2 block">Type</label>
            <div className="flex gap-2 flex-wrap">
              {LISTING_TYPES.map((t) => (
                <button key={t} type="button" onClick={() => setType(t)}
                  className={`px-3 py-1.5 rounded-full text-xs font-medium border transition-all cursor-pointer ${type === t ? "bg-black text-white border-black" : "bg-white text-gray-600 border-gray-200 hover:border-gray-400"}`}>
                  {t}
                </button>
              ))}
            </div>
          </div>

          {/* Address */}
          <div>
            <label className="text-xs font-medium text-gray-500 mb-1.5 block">Address</label>
            <input type="text" value={address} onChange={(e) => setAddress(e.target.value)}
              className="w-full px-4 py-2.5 rounded-xl border border-gray-200 bg-gray-50 text-sm text-gray-900 outline-none focus:ring-2 focus:ring-black/10" />
          </div>

          {/* Price */}
          <div>
            <label className="text-xs font-medium text-gray-500 mb-1.5 block">Monthly rent ($)</label>
            <input type="number" value={price} onChange={(e) => setPrice(e.target.value)}
              onKeyDown={(e) => ["e","E","+","-"].includes(e.key) && e.preventDefault()}
              min={0}
              className="w-full px-4 py-2.5 rounded-xl border border-gray-200 bg-gray-50 text-sm text-gray-900 outline-none focus:ring-2 focus:ring-black/10" />
          </div>

          {/* Dates */}
          <div className="flex gap-3">
            <div className="flex-1">
              <label className="text-xs font-medium text-gray-500 mb-1.5 block">Available from</label>
              <input type="date" value={availableFrom} onChange={(e) => setAvailableFrom(e.target.value)}
                className="w-full px-4 py-2.5 rounded-xl border border-gray-200 bg-gray-50 text-sm text-gray-900 outline-none focus:ring-2 focus:ring-black/10" />
            </div>
            <div className="flex-1">
              <label className="text-xs font-medium text-gray-500 mb-1.5 block">Available until</label>
              <input type="date" value={availableTo} onChange={(e) => setAvailableTo(e.target.value)}
                className="w-full px-4 py-2.5 rounded-xl border border-gray-200 bg-gray-50 text-sm text-gray-900 outline-none focus:ring-2 focus:ring-black/10" />
            </div>
          </div>

          {/* Toggles */}
          <div className="flex gap-4 flex-wrap">
            <div><label className="text-xs font-medium text-gray-500 mb-1.5 block">Furnished</label><PillToggle value={furnished} onChange={setFurnished} /></div>
            <div><label className="text-xs font-medium text-gray-500 mb-1.5 block">Utilities included</label><PillToggle value={utilitiesIncluded} onChange={setUtilitiesIncluded} /></div>
            <div><label className="text-xs font-medium text-gray-500 mb-1.5 block">Pets ok</label><PillToggle value={pets} onChange={setPets} /></div>
            <div><label className="text-xs font-medium text-gray-500 mb-1.5 block">Parking</label><PillToggle value={parking} onChange={setParking} /></div>
          </div>

          {/* Gender preference */}
          <div>
            <label className="text-xs font-medium text-gray-500 mb-1.5 block">Gender preference</label>
            <div className="flex gap-2">
              {[{ label: "Any", value: "any" }, { label: "Female only", value: "female" }, { label: "Male only", value: "male" }].map((opt) => (
                <button key={opt.value} type="button" onClick={() => setGenderPreference(opt.value)}
                  className={`px-3 py-1.5 rounded-full text-xs font-medium border transition-all cursor-pointer ${genderPreference === opt.value ? "bg-black text-white border-black" : "bg-white text-gray-600 border-gray-200 hover:border-gray-400"}`}>
                  {opt.label}
                </button>
              ))}
            </div>
          </div>

          {/* Description */}
          <div>
            <label className="text-xs font-medium text-gray-500 mb-1.5 block">Description</label>
            <textarea value={description} onChange={(e) => setDescription(e.target.value)} rows={3}
              className="w-full px-4 py-2.5 rounded-xl border border-gray-200 bg-gray-50 text-sm text-gray-900 outline-none focus:ring-2 focus:ring-black/10 resize-none" />
          </div>

          {/* Save */}
          <button onClick={handleSave} disabled={saving}
            className="w-full py-3 rounded-full text-sm font-semibold transition-all cursor-pointer bg-black text-white hover:bg-gray-800 disabled:opacity-60">
            {saving ? "Saving..." : "Save changes"}
          </button>
        </div>
      </div>
    </div>
  );
}

export default function MyListings() {
  const router = useRouter();
  const { user, loading } = useAuth();
  const [listings, setListings] = useState<Listing[]>([]);
  const [fetching, setFetching] = useState(true);
  const [editingListing, setEditingListing] = useState<Listing | null>(null);
  const [viewingListing, setViewingListing] = useState<Listing | null>(null);

  useEffect(() => {
    if (loading) return;
    if (!user) {
      router.replace("/");
      return;
    }

    supabase
      .from("listings")
      .select("*")
      .eq("user_id", user.id)
      .order("created_at", { ascending: false })
      .then(({ data }) => {
        if (data) setListings(data as Listing[]);
        setFetching(false);
      });
  }, [user, loading, router]);

  const handleDelete = async (listing: Listing) => {
    if (!window.confirm(`Delete the listing at ${listing.address}? This cannot be undone.`)) return;
    setListings((prev) => prev.filter((l) => l.id !== listing.id));
    if (editingListing?.id === listing.id) setEditingListing(null);
    await supabase.from("listings").delete().eq("id", listing.id).eq("user_id", user!.id);
  };

  if (loading || fetching) {
    return (
      <div className="min-h-screen flex flex-col" style={{ backgroundColor: "#F4F2EC" }}>
        <Navbar />
        <div className="flex-1 flex items-center justify-center">
          <p className="text-sm text-gray-400">Loading…</p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen flex flex-col" style={{ backgroundColor: "#F4F2EC" }}>
      <Navbar />

      {viewingListing && (
        <ViewModal
          listing={viewingListing}
          onClose={() => setViewingListing(null)}
          onEdit={() => setEditingListing(viewingListing)}
        />
      )}
      {editingListing && (
        <EditModal
          listing={editingListing}
          onClose={() => setEditingListing(null)}
          onSave={(updated) => {
            setListings((prev) => prev.map((l) => l.id === updated.id ? updated : l));
            setViewingListing(null);
          }}
        />
      )}

      <div className="max-w-3xl mx-auto w-full px-4 py-6 sm:py-10">
        <div className="flex items-center justify-between mb-6 sm:mb-8">
          <div>
            <h1 className="text-xl sm:text-2xl font-bold text-gray-950 tracking-tight">My listings</h1>
            <p className="text-sm text-gray-400 mt-1">
              {listings.length === 0 ? "No listings yet" : `${listings.length} listing${listings.length !== 1 ? "s" : ""}`}
            </p>
          </div>
          <Link href="/create" className="px-4 py-2.5 min-h-[44px] flex items-center bg-black text-white text-sm font-semibold rounded-full hover:bg-gray-800 transition-colors">
            + New listing
          </Link>
        </div>

        {listings.length === 0 ? (
          <div className="bg-white rounded-2xl border border-black/[0.06] shadow-sm p-12 text-center">
            <p className="text-gray-400 text-sm mb-4">You haven&apos;t listed any places yet.</p>
            <Link href="/create" className="px-5 py-2.5 bg-black text-white text-sm font-semibold rounded-full hover:bg-gray-800 transition-colors">
              List a place
            </Link>
          </div>
        ) : (
          <div className="flex flex-col gap-4">
            {listings.map((listing, i) => {
              const gradient = GRADIENTS[i % GRADIENTS.length];
              const hasPhoto = listing.photos && listing.photos.length > 0;
              return (
                <div key={listing.id} className="bg-white rounded-2xl border border-black/[0.06] shadow-sm overflow-hidden flex">
                  <button onClick={() => setViewingListing(listing)} className="w-28 sm:w-36 flex-shrink-0 cursor-pointer">
                    {hasPhoto ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img src={listing.photos[0]} alt={listing.address} className="w-full h-full object-cover" />
                    ) : (
                      <div className={`w-full h-full bg-gradient-to-br ${gradient} min-h-[120px]`} />
                    )}
                  </button>

                  <div className="flex-1 p-5 flex flex-col justify-between">
                    <div>
                      <div className="flex items-start justify-between gap-2">
                        <button onClick={() => setViewingListing(listing)} className="text-left hover:underline cursor-pointer min-w-0">
                          <div className="flex items-center gap-1.5">
                            <p className="text-sm font-semibold text-gray-900 leading-snug truncate">{listing.title ?? listing.address}</p>
                            {listing.available_to && new Date(listing.available_to) < new Date() && (
                              <span className="shrink-0 px-1.5 py-0.5 text-[9px] font-semibold rounded-full bg-red-100 text-red-600 uppercase tracking-wide">Expired</span>
                            )}
                          </div>
                          <p className="text-xs text-gray-400 mt-0.5">{listing.title ? listing.address : listing.type}</p>
                        </button>
                        <span className="text-sm font-bold text-gray-900 flex-shrink-0">${listing.price.toLocaleString()}/mo</span>
                      </div>
                      <div className="flex gap-3 mt-3 text-xs text-gray-500">
                        <span>Available {formatDate(listing.available_from)}</span>
                        {listing.utilities_included && <span className="text-green-600">Utilities included</span>}
                      </div>
                    </div>

                    <div className="flex items-center justify-between mt-3 sm:mt-4">
                      <span className="text-xs text-gray-300 hidden sm:block">Listed {formatDate(listing.created_at)}</span>
                      <div className="flex gap-1.5 sm:gap-2 ml-auto">
                        <button onClick={() => setViewingListing(listing)}
                          className="px-2.5 sm:px-3 py-1.5 min-h-[36px] text-xs font-medium text-gray-600 border border-gray-200 rounded-full hover:bg-gray-50 transition-colors cursor-pointer">
                          View
                        </button>
                        <button onClick={() => setEditingListing(listing)}
                          className="px-2.5 sm:px-3 py-1.5 min-h-[36px] text-xs font-medium text-gray-600 border border-gray-200 rounded-full hover:bg-gray-50 transition-colors cursor-pointer">
                          Edit
                        </button>
                        <button onClick={() => handleDelete(listing)}
                          className="px-2.5 sm:px-3 py-1.5 min-h-[36px] text-xs font-medium text-red-600 border border-red-200 rounded-full hover:bg-red-50 transition-colors cursor-pointer">
                          Delete
                        </button>
                      </div>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
