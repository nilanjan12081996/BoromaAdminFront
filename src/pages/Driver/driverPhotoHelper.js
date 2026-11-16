/**
 * Driver Profile Photo Utility Helpers
 * Supports localStorage persistence and future backend API integration.
 */

const STORAGE_PREFIX = "boroma_driver_photo_";

/**
 * Get profile photo for a driver
 * Checks backend properties first, then localStorage fallback.
 */
export const getDriverPhoto = (driver) => {
  if (!driver) return null;

  // 1. Check if backend object already contains a photo property
  const remoteUrl =
    driver.profile_img ||
    driver.profile_image ||
    driver.photo ||
    driver.image ||
    driver.driver_photo ||
    driver.avatar;

  if (remoteUrl && typeof remoteUrl === "string" && remoteUrl.trim()) {
    // If it's a relative backend path
    if (
      !remoteUrl.startsWith("http://") &&
      !remoteUrl.startsWith("https://") &&
      !remoteUrl.startsWith("data:")
    ) {
      const baseURL = import.meta.env.VITE_NODE_API_BASE_URL
        ? import.meta.env.VITE_NODE_API_BASE_URL.replace(/\/api\/?$/, "")
        : "http://localhost:5000";
      const clean = remoteUrl.replace(/^.*[/\\]/, "");
      return `${baseURL}/uploads/${clean}`;
    }
    return remoteUrl;
  }

  // 2. Check localStorage fallback by driver id
  if (driver.id) {
    try {
      const local = localStorage.getItem(`${STORAGE_PREFIX}${driver.id}`);
      if (local) return local;
    } catch (e) {
      console.warn("Could not read driver photo from localStorage:", e);
    }
  }

  return null;
};

/**
 * Save driver photo locally and notify listeners
 */
export const saveDriverPhoto = (driverId, dataUrl) => {
  if (!driverId || !dataUrl) return false;
  try {
    localStorage.setItem(`${STORAGE_PREFIX}${driverId}`, dataUrl);
    // Dispatch a custom event so other components (DriverDetailsModal, Table) update immediately
    window.dispatchEvent(
      new CustomEvent("boroma_driver_photo_updated", {
        detail: { driverId, dataUrl },
      })
    );
    return true;
  } catch (e) {
    console.error("Failed to save driver photo to localStorage:", e);
    return false;
  }
};

/**
 * Delete driver photo from local storage
 */
export const deleteDriverPhoto = (driverId) => {
  if (!driverId) return false;
  try {
    localStorage.removeItem(`${STORAGE_PREFIX}${driverId}`);
    window.dispatchEvent(
      new CustomEvent("boroma_driver_photo_deleted", {
        detail: { driverId },
      })
    );
    return true;
  } catch (e) {
    console.error("Failed to delete driver photo from localStorage:", e);
    return false;
  }
};

/**
 * Resize and compress image file to JPEG data URL (~30-60KB)
 * Prevents localStorage size overflow while keeping sharp quality for avatars.
 */
export const compressImage = (file, maxWidth = 400, quality = 0.85) => {
  return new Promise((resolve, reject) => {
    if (!file) {
      resolve(null);
      return;
    }

    const reader = new FileReader();
    reader.readAsDataURL(file);
    reader.onload = (event) => {
      const img = new Image();
      img.src = event.target.result;
      img.onload = () => {
        try {
          const canvas = document.createElement("canvas");
          let width = img.width;
          let height = img.height;

          if (width > maxWidth) {
            height = Math.round((height * maxWidth) / width);
            width = maxWidth;
          }

          canvas.width = width;
          canvas.height = height;

          const ctx = canvas.getContext("2d");
          ctx.drawImage(img, 0, 0, width, height);

          const compressed = canvas.toDataURL("image/jpeg", quality);
          resolve(compressed);
        } catch (err) {
          // Fallback to original data URL if canvas fails
          resolve(event.target.result);
        }
      };
      img.onerror = () => resolve(event.target.result);
    };
    reader.onerror = (err) => reject(err);
  });
};

