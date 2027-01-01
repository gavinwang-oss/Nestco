"use client";

import { useState } from "react";
import Link from "next/link";
import { toJpegBlob } from "@/lib/imageUtils";
import { allowsGenderPreference } from "@/lib/listingFilters";
import { supabase } from "@/lib/supabase";

const EMPTY = {
  email: "", name: "", title: "", type: "", address: "", price: "", available_from: "", available_to: "",
  dwinelle_distance: "", num_roommates: "", roommate_genders: "", gender_preference: "any", description: "",
  utilities_included: false, furnished: false, parking: false, pets: false, smokers: false,
};
type Form = typeof EMPTY;

const TYPES: [string, string][] = [
  ["Private Room", "Private room"], ["Shared Room", "Shared room"], ["Entire Studio", "Entire studio"],
  ["Entire 1BR", "Entire 1 bedroom"], ["Entire 2BR", "Entire 2 bedroom"],
];
const EXTRAS: [keyof Form, string][] = [
  ["utilities_included", "Utilities included"], ["furnished", "Furnished"], ["parking", "Parking"],
  ["pets", "Pets allowed"], ["smokers", "Smoking allowed"],
];
const input = "w-full px-3 py-2 text-sm bg-white border border-gray-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-black/5";

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <label className="block">
      <span className="text-xs font-medium text-gray-500 block mb-1.5">{label}</span>
      {children}
    </label>
  );
}

async function send(method: string, url: string, body: unknown) {
  const { data: { session } } = await supabase.auth.getSession();
  const res = await fetch(url, {
    method,
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${session?.access_token ?? ""}` },
    body: JSON.stringify(body),
  });
  const data = await res.json().catch(() => null);
  if (!res.ok) throw new Error(data?.error ?? "Something went wrong. Please try again.");
  return data;
}

/** Posts a listing for someone who said yes, in an account under their own .edu email. */
export default function AdminPostFor({ onPosted }: { onPosted: () => void }) {
  const [form, setForm] = useState<Form>(EMPTY);
  const [photos, setPhotos] = useState<File[]>([]);
  const [post, setPost] = useState("");
  const [consent, setConsent] = useState(false);
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState("");
  const [note, setNote] = useState("");
  const [done, setDone] = useState<{ id: number; email: string; emailed: boolean } | null>(null);

  const set = (field: keyof Form, value: string | boolean) => setForm((f) => ({ ...f, [field]: value }));
  const bind = (field: keyof Form) => ({
    value: form[field] as string,
    onChange: (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) => set(field, e.target.value),
  });

  const run = async (label: string, work: () => Promise<void>) => {
    setBusy(label);
    setError("");
    setNote("");
    try {
      await work();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Something went wrong. Please try again.");
    }
    setBusy(null);
  };

  const fill = () => run("fill", async () => {
    const { fields: f } = await send("POST", "/api/import-listing", { text: post });
    const str = (v: string | number | null) => (v == null ? "" : String(v));
    setForm((prev) => ({
      email: prev.email, name: prev.name,
      title: str(f.title), type: str(f.type), address: str(f.address), price: str(f.price),
      available_from: str(f.available_from), available_to: str(f.available_to),
      dwinelle_distance: str(f.walk_minutes), num_roommates: str(f.num_roommates),
      roommate_genders: str(f.roommate_genders), gender_preference: f.gender_preference, description: post.trim(),
      utilities_included: f.utilities_included, furnished: f.furnished, parking: f.parking, pets: f.pets, smokers: f.smokers,
    }));
    setNote("Filled in from the post. Check every field before you publish.");
  });

  const publish = () => run("publish", async () => {
    const num = (v: string) => (v.trim() === "" ? null : Number(v));
    const { email: rawEmail, name, ...rest } = form;
    const email = rawEmail.trim().toLowerCase();
    const listing = {
      ...rest, price: num(form.price), dwinelle_distance: num(form.dwinelle_distance), num_roommates: num(form.num_roommates),
    };
    // Converted first, so that a photo that can't be opened stops this before anything is created
    const jpegs = await Promise.all(photos.map((photo) =>
      toJpegBlob(photo).catch(() => { throw new Error(`Your browser can't open ${photo.name}. Use a JPEG or PNG instead.`); })
    ));
    const { uploads } = await send("POST", "/api/admin/post-for", { email, name, consent, listing, photo_count: jpegs.length });
    await Promise.all(uploads.map(async (slot: { path: string; token: string }, i: number) => {
      const { error: uploadError } = await supabase.storage
        .from("listing-photos").uploadToSignedUrl(slot.path, slot.token, jpegs[i], { contentType: "image/jpeg" });
      if (uploadError) throw new Error("A photo couldn't be uploaded. Nothing was posted. Please try again.");
    }));
    const result = await send("PUT", "/api/admin/post-for", {
      email, consent, listing, paths: uploads.map((u: { path: string }) => u.path),
    });
    send("POST", "/api/match-requests", { listingId: result.id }).catch(() => {}); // suggest it to people with open requests
    setDone({ id: result.id, email, emailed: result.emailed });
    setForm(EMPTY);
    setPhotos([]);
    setPost("");
    setConsent(false);
    onPosted();
  });

  if (done) {
    return (
      <div role="status" className="bg-white rounded-xl border border-gray-200 p-6 max-w-2xl">
        <h2 className="text-base font-semibold text-gray-900">Posted</h2>
        <p className="text-sm text-gray-600 mt-1">
          {done.emailed
            ? `We emailed ${done.email} a link to check, edit or remove it.`
            : `The listing is live, but the email to ${done.email} couldn't be sent. Tell them yourself: they can log in with that address.`}
        </p>
        <p className="text-sm text-gray-600 mt-2">Ask them to log in once. The Users tab shows who hasn&apos;t yet.</p>
        <div className="flex gap-2 mt-4">
          <button onClick={() => setDone(null)} className="px-4 py-2 bg-black text-white text-sm font-medium rounded-lg hover:bg-gray-800 cursor-pointer">Post another</button>
          <Link href={`/?listing=${done.id}`} className="px-4 py-2 text-sm font-medium border border-gray-200 rounded-lg hover:border-gray-400">View listing</Link>
        </div>
      </div>
    );
  }

  return (
    <form onSubmit={(e) => { e.preventDefault(); publish(); }} className="bg-white rounded-xl border border-gray-200 p-6 max-w-2xl space-y-5">
      <p className="text-sm text-gray-600">
        This creates an account with their email and posts the sublet there. Messages go to them, not you.
      </p>
      <div className="grid sm:grid-cols-2 gap-4">
        <Field label="Their .edu email"><input type="email" required {...bind("email")} className={input} /></Field>
        <Field label="Their first name"><input required maxLength={80} {...bind("name")} className={input} /></Field>
      </div>
      <div>
        <Field label="Their post"><textarea rows={4} placeholder="Paste what they wrote" value={post} onChange={(e) => setPost(e.target.value)} className={input} /></Field>
        <button type="button" onClick={fill} disabled={!post.trim() || !!busy} className="mt-2 px-4 py-2 text-sm font-medium border border-gray-200 rounded-lg hover:border-gray-400 disabled:opacity-50 cursor-pointer">
          {busy === "fill" ? "Reading..." : "Fill in the form"}
        </button>
        {note && <p role="status" className="text-xs text-gray-600 mt-2">{note}</p>}
      </div>
      <div className="grid sm:grid-cols-2 gap-4">
        <Field label="Title (optional)"><input maxLength={200} {...bind("title")} className={input} /></Field>
        <Field label="Room type">
          <select required {...bind("type")} className={input}>
            <option value="">Choose one</option>
            {TYPES.map(([value, label]) => <option key={value} value={value}>{label}</option>)}
          </select>
        </Field>
        <Field label="Address"><input required maxLength={300} {...bind("address")} className={input} /></Field>
        <Field label="Monthly rent ($)"><input type="number" required min={1} step={1} {...bind("price")} className={input} /></Field>
        <Field label="Start date"><input type="date" required {...bind("available_from")} className={input} /></Field>
        <Field label="End date"><input type="date" required {...bind("available_to")} className={input} /></Field>
        <Field label="Minutes to walk to campus (optional)"><input type="number" min={0} step={1} {...bind("dwinelle_distance")} className={input} /></Field>
        <Field label="Current roommates (optional)"><input type="number" min={0} step={1} {...bind("num_roommates")} className={input} /></Field>
        <Field label="Roommate genders (optional)">
          <select {...bind("roommate_genders")} className={input}>
            <option value="">Not given</option>
            <option value="all female">All female</option>
            <option value="all male">All male</option>
            <option value="mixed">Mixed</option>
          </select>
        </Field>
        {allowsGenderPreference(form.type) && (
          <Field label="Looking for">
            <select {...bind("gender_preference")} className={input}>
              <option value="any">Any gender</option>
              <option value="female">Female only</option>
              <option value="male">Male only</option>
            </select>
          </Field>
        )}
      </div>
      <div className="flex flex-wrap gap-x-5 gap-y-2">
        {EXTRAS.map(([field, label]) => (
          <label key={field} className="flex items-center gap-2 text-sm text-gray-700">
            <input type="checkbox" checked={form[field] as boolean} onChange={(e) => set(field, e.target.checked)} />
            {label}
          </label>
        ))}
      </div>
      <Field label="Description"><textarea required rows={5} maxLength={5000} {...bind("description")} className={input} /></Field>
      <Field label={photos.length ? `Photos (${photos.length} chosen)` : "Photos"}>
        <input type="file" accept="image/*" multiple onChange={(e) => setPhotos(Array.from(e.target.files ?? []))} className="text-sm text-gray-600" />
      </Field>
      <label className="flex items-start gap-2 text-sm text-gray-700">
        <input type="checkbox" required checked={consent} onChange={(e) => setConsent(e.target.checked)} className="mt-0.5" />
        I have their written yes: I can post this and make them an account, they&apos;re allowed to sublet the place, and they agree to the Terms and Privacy Policy.
      </label>
      {error && <p role="alert" className="text-sm text-red-600">{error}</p>}
      <button type="submit" disabled={!!busy} className="px-5 py-2.5 bg-black text-white text-sm font-semibold rounded-lg hover:bg-gray-800 disabled:opacity-60 cursor-pointer">
        {busy === "publish" ? "Posting..." : "Post it and email them"}
      </button>
    </form>
  );
}
