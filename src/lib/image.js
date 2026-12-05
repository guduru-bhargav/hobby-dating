// Shrinks a photo before upload and re-encodes it as JPEG. Re-encoding through a canvas
// drops all EXIF metadata, including the GPS position phones embed in photos — important
// because profile photos live in a public bucket.
const MAX_SIDE = 1440;
const QUALITY = 0.85;

export const compressImage = async (file) => {
  try {
    const bitmap = await createImageBitmap(file, { imageOrientation: "from-image" });
    const scale = Math.min(1, MAX_SIDE / Math.max(bitmap.width, bitmap.height));
    const width = Math.round(bitmap.width * scale);
    const height = Math.round(bitmap.height * scale);

    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;
    canvas.getContext("2d").drawImage(bitmap, 0, 0, width, height);
    bitmap.close?.();

    const blob = await new Promise((resolve) => canvas.toBlob(resolve, "image/jpeg", QUALITY));
    if (!blob) return file;
    const base = file.name.replace(/\.[^.]+$/, "") || "photo";
    return new File([blob], `${base}.jpg`, { type: "image/jpeg" });
  } catch {
    // Formats the browser can't decode (e.g. HEIC on some browsers) are uploaded as they are
    return file;
  }
};
