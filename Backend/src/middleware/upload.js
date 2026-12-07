import multer from 'multer';

const storage = multer.memoryStorage();

// Cap in-memory uploads to avoid DoS from unbounded multipart payloads.
// Raw size is generous because uploads get compressed server-side before
// storage (see localStorage.service.js) — this just bounds the upload itself,
// not the final stored size. 200MB covers a short phone-shot video; images
// compress down to a few MB regardless of how large the original was.
// `files` matches the highest per-route cap already in use (restaurant
// cover/menu image uploads allow up to 20) — kept here rather than raised
// further, since this also bounds worst-case request memory now that
// fileSize is this generous.
export const UPLOAD_MAX_FILE_SIZE_BYTES = 200 * 1024 * 1024;

export const upload = multer({
  storage,
  limits: {
    fileSize: UPLOAD_MAX_FILE_SIZE_BYTES,
    files: 20,
  },
});

