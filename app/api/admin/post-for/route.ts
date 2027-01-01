import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";
import { listAllUsers } from "@/lib/allUsers";
import { sendEmail } from "@/lib/email";
import { allowsGenderPreference, formatDay } from "@/lib/listingFilters";
import { requireAdmin } from "@/lib/requireAdmin";

// Posts a listing for someone who asked us to, in an account under their own email, so messages
// reach them. Takes two calls, because photos are too big to pass through this server:
// POST checks everything, creates the account and returns upload slots. PUT publishes.

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.SUPABASE_SERVICE_ROLE_KEY!,
  { auth: { autoRefreshToken: false, persistSession: false } }
);

const TYPES = ["Private Room", "Shared Room", "Entire Studio", "Entire 1BR", "Entire 2BR"];
const GROUPS = ["all male", "all female", "mixed"];
const EDU = /^[^\s@]+@[^\s@]+\.edu$/;
const DAY = /^\d{4}-\d{2}-\d{2}$/;
const MAX_PHOTOS = 20;

const refuse = (error: string, status = 400) => NextResponse.json({ error }, { status });
const text = (v: unknown, max: number) => (typeof v === "string" ? v.trim().slice(0, max) : "");
const whole = (v: unknown, min: number) => (typeof v === "number" && Number.isInteger(v) && v >= min ? v : null);

/** Keeps only the fields we expect. Returns a message if something is missing or wrong. */
function readListing(raw: Record<string, unknown> | undefined) {
  const type = text(raw?.type, 20);
  const address = text(raw?.address, 300);
  const price = whole(raw?.price, 1);
  const from = text(raw?.available_from, 10);
  const to = text(raw?.available_to, 10);
  const description = text(raw?.description, 5000);
  if (!TYPES.includes(type)) return "Choose a room type.";
  if (!address) return "Add an address.";
  if (!price) return "Add the monthly rent as a whole number.";
  if (!DAY.test(from) || !DAY.test(to)) return "Add a start and end date.";
  if (to <= from) return "The end date needs to be after the start date.";
  if (!description) return "Add a description.";
  const gender = text(raw?.gender_preference, 10);
  const group = text(raw?.roommate_genders, 20);
  return {
    type, address, price, description,
    title: text(raw?.title, 200) || null,
    available_from: from,
    available_to: to,
    utilities_included: raw?.utilities_included === true,
    furnished: raw?.furnished === true,
    parking: raw?.parking === true,
    pets: raw?.pets === true,
    smokers: raw?.smokers === true,
    dwinelle_distance: whole(raw?.dwinelle_distance, 0),
    gender_preference: allowsGenderPreference(type) && ["female", "male"].includes(gender) ? gender : "any",
    num_roommates: whole(raw?.num_roommates, 0) ?? 0,
    roommate_genders: GROUPS.includes(group) ? group : null,
  };
}

async function findUser(email: string) {
  return (await listAllUsers(supabase)).find((u) => u.email?.toLowerCase() === email) ?? null;
}

async function isSuspended(userId: string) {
  const { data, error } = await supabase.from("suspensions").select("user_id").eq("user_id", userId).maybeSingle();
  if (error) throw error;
  return !!data;
}

export async function POST(req: NextRequest) {
  const auth = await requireAdmin(req);
  if ("error" in auth) return auth.error;
  try {
    const body = await req.json();
    const email = text(body.email, 254).toLowerCase();
    const name = text(body.name, 80);
    if (!EDU.test(email)) return refuse("Enter their .edu email.");
    if (!name) return refuse("Enter their first name.");
    if (body.consent !== true) return refuse("Confirm that they agreed first.");
    const listing = readListing(body.listing);
    if (typeof listing === "string") return refuse(listing);
    const photos = whole(body.photo_count, 0);
    if (photos === null || photos > MAX_PHOTOS) return refuse(`Add up to ${MAX_PHOTOS} photos.`);

    let user = await findUser(email);
    if (user && (await isSuspended(user.id))) return refuse("That account is suspended.");
    if (!user) {
      // Confirmed, so that their first login is an ordinary login link. There is no password.
      const { data, error } = await supabase.auth.admin.createUser({ email, email_confirm: true });
      if (error) throw error;
      user = data.user;
    }
    // Never replaces a name they chose themselves
    const { error: nameError } = await supabase
      .from("profiles").update({ name }).eq("user_id", user.id).or("name.is.null,name.eq.");
    if (nameError) throw nameError;

    const uploads = await Promise.all(
      Array.from({ length: photos }, async () => {
        const path = `${user.id}/${crypto.randomUUID()}.jpg`;
        const { data, error } = await supabase.storage.from("listing-photos").createSignedUploadUrl(path);
        if (error) throw error;
        return { path, token: data.token };
      })
    );
    return NextResponse.json({ uploads });
  } catch (error) {
    console.error("Post-for setup failed:", error);
    return refuse("Something went wrong. Nothing was posted. Please try again.", 500);
  }
}

export async function PUT(req: NextRequest) {
  const auth = await requireAdmin(req);
  if ("error" in auth) return auth.error;
  try {
    const body = await req.json();
    const email = text(body.email, 254).toLowerCase();
    if (body.consent !== true) return refuse("Confirm that they agreed first.");
    const listing = readListing(body.listing);
    if (typeof listing === "string") return refuse(listing);
    const user = EDU.test(email) ? await findUser(email) : null;
    if (!user) return refuse("That account doesn't exist. Please try again.");
    if (await isSuspended(user.id)) return refuse("That account is suspended.");
    const paths: unknown[] = Array.isArray(body.paths) ? body.paths : [];
    const own = new RegExp(`^${user.id}/[0-9a-f-]{36}\\.jpg$`);
    if (paths.length > MAX_PHOTOS || !paths.every((p): p is string => typeof p === "string" && own.test(p))) {
      return refuse("Those photos couldn't be used. Please try again.");
    }

    const photos = paths.map((p) => supabase.storage.from("listing-photos").getPublicUrl(p).data.publicUrl);
    const { data: created, error } = await supabase
      .from("listings").insert({ ...listing, user_id: user.id, photos }).select("id").single();
    if (error) throw error;

    // A record of who posted it and confirmed they agreed
    const { error: recordError } = await supabase.auth.admin.updateUserById(user.id, {
      app_metadata: { posted_for: { admin_id: auth.user.id, listing_id: created.id, consent_confirmed_at: new Date().toISOString() } },
    });
    if (recordError) console.error("Couldn't record consent:", recordError.message);

    const emailed = await sendEmail({
      to: email,
      subject: "Your sublet is on Nestco",
      heading: "Your sublet is live",
      lines: [
        "As you asked, we posted your sublet on Nestco:",
        `${listing.title ?? listing.address}\n$${listing.price.toLocaleString("en-US")}/mo, ${formatDay(listing.available_from)} to ${formatDay(listing.available_to)}`,
        "Please check that everything is right. To edit it or take it down, log in with this email address. You don't need a password.",
        "We'll email you here when a student messages you.",
        "Didn't ask for this? Reply to this email and we'll remove it.",
      ],
      button: { label: "View your listing", path: "/my-listings" },
      why: "You're receiving this because you asked Nestco to post your sublet.",
    });
    return NextResponse.json({ id: created.id, emailed });
  } catch (error) {
    console.error("Post-for publish failed:", error);
    return refuse("Something went wrong. Check the Listings tab before you try again.", 500);
  }
}
