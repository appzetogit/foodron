import * as localStorageService from './localStorage.service.js';

// All uploads go through local disk storage (served from this server, e.g.
// via /uploads static mount) — no third-party media host involved.
export const isLocalUploadProvider = true;

export const uploadImageBuffer = localStorageService.uploadImageBuffer;
export const uploadImageBufferDetailed = localStorageService.uploadImageBufferDetailed;
export const uploadBufferDetailed = localStorageService.uploadBufferDetailed;
export const getOptimizedImageUrl = localStorageService.getOptimizedLocalImageUrl;

/**
 * Delete a previously uploaded local asset by its publicId.
 * Mirrors the old provider-agnostic destroy signature so existing callers
 * don't need changes.
 */
export const destroyAsset = async (publicId) => {
    await localStorageService.deleteLocalAsset(publicId);
};
