import { createHash, randomBytes, randomUUID, scrypt as scryptCb, timingSafeEqual } from "node:crypto";
import { promisify } from "node:util";
import { sql } from "../db.js";
import { ApiError } from "../domain/errors.js";

const scrypt = promisify(scryptCb);
const cities: Record<string, string> = {
  bangalore: "Bengaluru", bengaluru: "Bengaluru", bombay: "Mumbai", mumbai: "Mumbai",
  delhi: "Delhi", hyderabad: "Hyderabad", chennai: "Chennai", pune: "Pune",
};
const diets = ["jain", "veg", "vegetarian", "eggetarian", "egg", "nonveg", "non-veg", "non veg", "non vegetarian"];

export type Spice = "mild" | "medium" | "hot";
export type Preferences = { spice: Spice; cuisines: string[]; allergensConfirmed: boolean };
export type Profile = {
  diet: string;
  allergens: string[];
  city: string;
  budget: number;
  address?: string;
  lat?: number;
  lng?: number;
  currentTime?: string;
  preferences: Preferences;
  tourCompleted: boolean;
};
export type PreferencesStatus = {
  preferencesComplete: boolean;
  missingPreferences: string[];
};
export type SessionUser = {
  id: string;
  email: string;
  name: string;
  profile: Profile;
} & PreferencesStatus;

const defaultPreferences: Preferences = { spice: "medium", cuisines: [], allergensConfirmed: false };

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function cleanPreferences(value: unknown, fallback = defaultPreferences): Preferences {
  const input = isRecord(value) ? value : {};
  const spice = input.spice;
  if (spice !== undefined && spice !== "mild" && spice !== "medium" && spice !== "hot") {
    throw new ApiError("VALIDATION", "Spice preference must be mild, medium, or hot");
  }
  if (input.cuisines !== undefined && (!Array.isArray(input.cuisines) || input.cuisines.length > 20)) {
    throw new ApiError("VALIDATION", "Choose up to 20 cuisines");
  }
  return {
    spice: (spice as Spice | undefined) ?? fallback.spice,
    cuisines: input.cuisines === undefined ? fallback.cuisines : [...new Set(input.cuisines.map(String).map((x) => x.trim()).filter(Boolean))],
    allergensConfirmed: input.allergensConfirmed === true || fallback.allergensConfirmed,
  };
}

export function cleanProfile(value: unknown): Profile {
  if (!isRecord(value)) throw new ApiError("VALIDATION", "Profile is required");
  const city = cities[String(value.city ?? "").toLowerCase().trim()];
  const diet = String(value.diet ?? "").toLowerCase().replace(/_/g, " ").trim();
  const budget = Number(value.budget ?? 1000);
  if (!city || !diets.includes(diet) || !Number.isFinite(budget) || budget < 0) {
    throw new ApiError("VALIDATION", "Valid city, diet, and budget are required");
  }
  if ((value.lat !== undefined && typeof value.lat !== "number") || (value.lng !== undefined && typeof value.lng !== "number")) {
    throw new ApiError("VALIDATION", "Coordinates must be numeric");
  }
  const allergens = Array.isArray(value.allergens) ? [...new Set(value.allergens.map(String).map((x) => x.trim().toLowerCase()).filter(Boolean))] : [];
  return {
    city,
    diet,
    allergens,
    budget,
    address: typeof value.address === "string" ? value.address.trim() : "",
    ...(typeof value.lat === "number" ? { lat: value.lat } : {}),
    ...(typeof value.lng === "number" ? { lng: value.lng } : {}),
    preferences: cleanPreferences(value.preferences),
    tourCompleted: value.tourCompleted === true,
  };
}

export function profileReadiness(profile: Profile): PreferencesStatus {
  const missingPreferences: string[] = [];
  if (!profile.diet) missingPreferences.push("diet");
  if (!profile.preferences.allergensConfirmed) missingPreferences.push("allergensConfirmed");
  if (!profile.city) missingPreferences.push("city");
  if (!profile.address?.trim()) missingPreferences.push("address");
  if (!Number.isFinite(profile.budget) || profile.budget < 0) missingPreferences.push("budget");
  if (!profile.preferences.spice) missingPreferences.push("spice");
  return { preferencesComplete: missingPreferences.length === 0, missingPreferences };
}

function profileFromRow(row: Record<string, any>): Profile {
  const rawPreferences = isRecord(row.preferences) ? row.preferences : {};
  return {
    diet: String(row.diet ?? ""),
    allergens: Array.from(row.allergens ?? []).map(String),
    city: String(row.city ?? ""),
    address: String(row.address ?? ""),
    budget: Number(row.budget ?? 0),
    ...(row.lat == null ? {} : { lat: Number(row.lat) }),
    ...(row.lng == null ? {} : { lng: Number(row.lng) }),
    preferences: cleanPreferences(rawPreferences),
    tourCompleted: row.tour_completed === true,
  };
}

function userFromRow(row: Record<string, any>): SessionUser {
  const profile = profileFromRow(row);
  return {
    id: String(row.id),
    email: String(row.email),
    name: String(row.name),
    profile,
    ...profileReadiness(profile),
  };
}

function passwordHash(password: string, salt = randomBytes(16).toString("hex")) {
  return scrypt(password, salt, 64).then((result) => `${salt}:${(result as Buffer).toString("hex")}`);
}

function newToken() {
  return randomBytes(32).toString("hex");
}

async function createSession(tx: any, userId: string, token: string) {
  await tx`insert into sessions(token_hash,user_id,created_at,expires_at) values(${createHash("sha256").update(token).digest("hex")},${userId},now(),now()+interval '24 hours')`;
}

async function createUser(name: string, email: string, password: string, profile: Profile) {
  const id = randomUUID();
  const token = newToken();
  const hash = await passwordHash(password);
  try {
    await sql.begin(async (tx) => {
      const [existing] = await tx`select id from users where lower(email)=lower(${email})`;
      if (existing) throw new ApiError("EMAIL_TAKEN", "An account with this email already exists");
      await tx`insert into users(id,email,password_hash,name,is_eval,created_at) values(${id},${email.trim().toLowerCase()},${hash},${name.trim()},false,now())`;
      await tx`insert into profiles(user_id,diet,allergens,city,address,lat,lng,budget,preferences,tour_completed) values(${id},${profile.diet},${profile.allergens},${profile.city},${profile.address ?? ""},${profile.lat ?? null},${profile.lng ?? null},${profile.budget},${sql.json(profile.preferences)},false)`;
      await createSession(tx, id, token);
    });
  } catch (error) {
    if (error instanceof ApiError) throw error;
    if (isRecord(error) && error.code === "23505") throw new ApiError("EMAIL_TAKEN", "An account with this email already exists");
    throw error;
  }
  return token;
}

export async function register(name: string, email: string, password: string) {
  const initialProfile = cleanProfile({
    diet: "veg", allergens: [], city: "Bengaluru", address: "", budget: 500,
    preferences: { ...defaultPreferences, allergensConfirmed: false },
  });
  return createUser(name, email, password, initialProfile);
}

/** Kept for the legacy /api/signup route. */
export async function signup(email: string, password: string, name: string, profile: Profile) {
  return createUser(name, email, password, cleanProfile(profile));
}

export async function tokenFor(profile: Profile): Promise<string> {
  const id = randomUUID();
  const token = newToken();
  const evalEmail = `eval-${id}@twiggy.local`;
  const hash = await passwordHash(newToken());
  await sql.begin(async (tx) => {
    await tx`insert into users(id,email,password_hash,name,is_eval,created_at) values(${id},${evalEmail},${hash},'Twiggy Eval',true,now())`;
    await tx`insert into profiles(user_id,diet,allergens,city,address,lat,lng,budget) values(${id},${profile.diet},${profile.allergens},${profile.city},${profile.address ?? ""},${profile.lat ?? null},${profile.lng ?? null},${profile.budget})`;
    await createSession(tx, id, token);
  });
  return token;
}

export async function userFromToken(token: string): Promise<SessionUser> {
  const hash = createHash("sha256").update(token).digest("hex");
  const [row] = await sql`select u.id,u.email,u.name,p.diet,p.allergens,p.city,p.address,p.lat,p.lng,p.budget,p.preferences,p.tour_completed from sessions s join users u on u.id=s.user_id join profiles p on p.user_id=u.id where s.token_hash=${hash} and s.expires_at>now()`;
  if (!row) throw new ApiError("UNAUTHORIZED", "Invalid or expired token");
  return userFromRow(row as Record<string, any>);
}

export async function userById(userId: string): Promise<SessionUser> {
  const [row] = await sql`select u.id,u.email,u.name,p.diet,p.allergens,p.city,p.address,p.lat,p.lng,p.budget,p.preferences,p.tour_completed from users u join profiles p on p.user_id=u.id where u.id=${userId}`;
  if (!row) throw new ApiError("NOT_FOUND", "User not found");
  return userFromRow(row as Record<string, any>);
}

export async function login(email: string, password: string): Promise<string> {
  const [row] = await sql`select id,password_hash from users where lower(email)=lower(${email.trim()}) and is_eval=false`;
  let valid = false;
  if (row) {
    const [salt, hex] = String(row.password_hash).split(":");
    const actual = await scrypt(password, salt!, 64) as Buffer;
    const expected = Buffer.from(hex!, "hex");
    valid = actual.length === expected.length && timingSafeEqual(actual, expected);
  } else {
    // Keep the timing profile closer to the wrong-password path for unknown emails.
    await scrypt(password, randomBytes(16).toString("hex"), 64);
  }
  if (!valid) throw new ApiError("UNAUTHORIZED", "Email or password is incorrect");
  const token = newToken();
  await sql`insert into sessions(token_hash,user_id,created_at,expires_at) values(${createHash("sha256").update(token).digest("hex")},${row.id},now(),now()+interval '24 hours')`;
  return token;
}

export async function logout(token: string) {
  await sql`delete from sessions where token_hash=${createHash("sha256").update(token).digest("hex")}`;
}

export async function updateProfile(userId: string, input: unknown): Promise<SessionUser> {
  if (!isRecord(input)) throw new ApiError("VALIDATION", "Profile changes are required");
  const current = await userById(userId);
  const hasAllergens = Object.prototype.hasOwnProperty.call(input, "allergens");
  const preferencePatch = isRecord(input.preferences) ? input.preferences : {};
  const allergiesExplicit = hasAllergens && preferencePatch.allergensConfirmed === true;
  const mergedPreferences = cleanPreferences({
    ...current.profile.preferences,
    ...preferencePatch,
    allergensConfirmed: allergiesExplicit || current.profile.preferences.allergensConfirmed,
  }, current.profile.preferences);
  const merged = cleanProfile({ ...current.profile, ...input, preferences: mergedPreferences });
  await sql`update profiles set diet=${merged.diet},allergens=${merged.allergens},city=${merged.city},address=${merged.address ?? ""},lat=${merged.lat ?? null},lng=${merged.lng ?? null},budget=${merged.budget},preferences=${sql.json(merged.preferences)},tour_completed=${merged.tourCompleted} where user_id=${userId}`;
  return userById(userId);
}
