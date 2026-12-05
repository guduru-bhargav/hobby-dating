import { supabase } from "../lib/supabase";

const PHOTO_BUCKET = "profiles";

// Permanently delete the signed-in account: photos first (Storage API), then every
// row tied to the user and the auth user itself (delete_my_account RPC), then sign out.
export const deleteMyAccount = async (userId) => {
  // Best effort: a storage policy that forbids deletes must not block account deletion
  try {
    const { data: files } = await supabase.storage.from(PHOTO_BUCKET).list(userId, { limit: 100 });
    if (files?.length) {
      await supabase.storage.from(PHOTO_BUCKET).remove(files.map((f) => `${userId}/${f.name}`));
    }
  } catch (err) {
    console.warn("Couldn't remove profile photos:", err);
  }

  const { error } = await supabase.rpc("delete_my_account");
  if (error) throw error;

  await supabase.auth.signOut();
};
