import { uploadImageBuffer } from '../../../services/upload.service.js';
import { IMPORT_CONCURRENCY } from './constants.js';
import { fetchRemoteImage } from './remoteImage.js';

/** Tiny concurrency gate (no extra dependency). */
export const createLimiter = (max) => {
    let active = 0;
    const queue = [];
    const next = () => {
        if (active >= max || queue.length === 0) return;
        active += 1;
        const { fn, resolve, reject } = queue.shift();
        Promise.resolve()
            .then(fn)
            .then(resolve, reject)
            .finally(() => {
                active -= 1;
                next();
            });
    };
    return (fn) =>
        new Promise((resolve, reject) => {
            queue.push({ fn, resolve, reject });
            next();
        });
};

/**
 * Downloads each image link and uploads it through the EXISTING upload service (sharp -> webp ->
 * local storage or Cloudinary, whichever provider is active). Each distinct link is downloaded and
 * uploaded once per job even if several rows reference it; concurrency is bounded.
 */
export function createImageUploader() {
    const limit = createLimiter(IMPORT_CONCURRENCY.images);
    const cache = new Map();

    return (url, folder) => {
        const key = `${folder}::${url}`;
        if (!cache.has(key)) {
            // A failed download must not be retried by sibling rows: cache the (rejected) promise for the job.
            cache.set(key, limit(async () => uploadImageBuffer(await fetchRemoteImage(url), folder)));
        }
        return cache.get(key);
    };
}
