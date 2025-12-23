import { getBackendUrl } from '../api/axiosConfig';

/**
 * Get the full image URL from a relative or absolute URL
 * @param {string} url - Image URL (can be relative or absolute)
 * @returns {string|null} - Full image URL or null if no URL provided
 */
export const getImageUrl = (url) => {
  if (!url) return null;
  
  // If already a full URL, return as is
  if (url.startsWith('http://') || url.startsWith('https://')) {
    return url;
  }
  
  // Relative path - prepend backend URL
  const backendUrl = getBackendUrl();
  return `${backendUrl}${url.startsWith('/') ? url : '/' + url}`;
};

/**
 * Get the primary image from hostel images array
 * @param {Array} images - Array of image objects
 * @returns {Object|null} - Primary image object or first image or null
 */
export const getPrimaryImage = (images) => {
  if (!images || images.length === 0) return null;
  return images.find(img => img.is_primary) || images[0];
};

/**
 * Get the primary image URL from hostel images array
 * @param {Array} images - Array of image objects
 * @returns {string|null} - Primary image URL or null
 */
export const getPrimaryImageUrl = (images) => {
  const primaryImage = getPrimaryImage(images);
  return primaryImage ? getImageUrl(primaryImage.url) : null;
};

