export const PUBLIC_IMAGE_ACCEPT = 'image/jpeg,image/png,image/webp'

const MAX_PUBLIC_IMAGE_SIZE = 5 * 1024 * 1024
const ALLOWED_PUBLIC_IMAGE_TYPES = new Set(['image/jpeg', 'image/png', 'image/webp'])

export function validatePublicImageFile(file) {
  if (!file) return 'Select an image file.'
  if (!ALLOWED_PUBLIC_IMAGE_TYPES.has(file.type)) {
    return 'Only JPEG, PNG, or WebP images are allowed.'
  }
  if (file.size > MAX_PUBLIC_IMAGE_SIZE) {
    return 'Image must be 5 MB or smaller.'
  }
  return null
}
