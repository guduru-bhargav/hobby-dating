// Shared option lists. Values are stored in Supabase, so keep them stable.

export const GENDERS = [
  { value: "male", label: "Man" },
  { value: "female", label: "Woman" },
  { value: "non-binary", label: "Non-binary" },
];

export const GENDER_PREFERENCES = [
  { value: "male", label: "Men" },
  { value: "female", label: "Women" },
  { value: "everyone", label: "Everyone" },
];

export const DATING_INTENTS = [
  { value: "friendship", label: "Friendship" },
  { value: "casual", label: "Casual dating" },
  { value: "serious", label: "Serious relationship" },
];

export const HOBBIES = [
  "Music",
  "Travel",
  "Gaming",
  "Sports",
  "Photography",
  "Cooking",
  "Reading",
  "Hiking",
  "Movies",
  "Art",
  "Fitness",
  "Dancing",
];

export const CITIES = ["Mumbai", "Delhi", "Bangalore", "Hyderabad", "Chennai", "Pune"];

export const AGE_BANDS = [
  { value: "18-25", min: 18, max: 25 },
  { value: "26-35", min: 26, max: 35 },
  { value: "36-45", min: 36, max: 45 },
  { value: "46+", min: 46, max: 120 },
];

export const MIN_AGE = 18;
export const MAX_PHOTO_BYTES = 5 * 1024 * 1024;

// A profile needs at least MIN_PHOTOS to be created; it can hold up to MAX_PHOTOS.
export const MIN_PHOTOS = 2;
export const MAX_PHOTOS = 4;

// Profile text limits (also enforced by the database)
export const BIO_MAX = 300;
export const PROMPT_ANSWER_MAX = 150;
export const MAX_PROMPTS = 3;
export const MESSAGE_MAX = 2000;

// Hinge-style prompts. Answers are stored with the question text, so editing this
// list never breaks existing answers.
export const PROMPT_QUESTIONS = [
  "A hobby I could talk about for hours",
  "My ideal weekend looks like",
  "The best trip I've taken",
  "Something I want to learn this year",
  "Let's do this together",
  "My most irrational fear",
  "Two truths and a lie",
  "I'm weirdly good at",
  "The way to win me over is",
  "A perfect first date",
];

// Report reasons. Values must match the reports.reason check in the database.
export const REPORT_REASONS = [
  { value: "fake_profile", label: "Fake profile or impersonation" },
  { value: "inappropriate_photos", label: "Inappropriate photos" },
  { value: "harassment", label: "Harassment or hate" },
  { value: "spam_or_scam", label: "Spam, scam or selling something" },
  { value: "underage", label: "May be under 18" },
  { value: "other", label: "Something else" },
];

// Profile columns that other members may see. Never includes exact location or PIN code.
export const PUBLIC_PROFILE_FIELDS =
  "user_id, first_name, date_of_birth, gender, gender_preference, location_city, dating_intent, " +
  "hobbies, bio, prompts, photo_1, photo_2, photo_3, photo_4, created_at, last_active_at";

export const SUPPORT_EMAIL = "info@hda.com";
