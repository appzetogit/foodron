import { compressImage } from './imageCompression'

// Marks a change event we re-dispatched ourselves, so our own listener ignores it
// instead of looping forever.
const COMPRESSED_FLAG = '__fudronCompressed'

const isCandidateImageInput = (input) => {
  if (!(input instanceof HTMLInputElement) || input.type !== 'file') return false
  const accept = String(input.getAttribute('accept') || '')
  // Only touch inputs that accept images (or have no restriction) — never video/document inputs.
  return !accept || /image/i.test(accept)
}

const replaceInputFiles = (input, files) => {
  const transfer = new DataTransfer()
  files.forEach((file) => {
    if (file instanceof File) transfer.items.add(file)
  })
  input.files = transfer.files
}

/**
 * Project-wide fix for slow uploads: dozens of pages wire up raw
 * `<input type="file">` elements directly to FormData without compressing
 * first, so a 15-25MB phone photo gets sent over the network as-is. This
 * listens for file selection at the capture phase (before React's onChange
 * runs), compresses images client-side, swaps them into input.files, then
 * lets the original event continue so existing onChange handlers see the
 * smaller file — no per-page changes needed.
 */
export const installGlobalFileInputCompression = () => {
  if (typeof document === 'undefined') return

  document.addEventListener(
    'change',
    (event) => {
      const input = event.target
      if (!isCandidateImageInput(input)) return
      if (input[COMPRESSED_FLAG]) {
        delete input[COMPRESSED_FLAG]
        return
      }

      const files = Array.from(input.files || [])
      const imagesToCompress = files.filter((f) => String(f.type || '').startsWith('image/'))
      if (imagesToCompress.length === 0) return

      // Stop the original (uncompressed) event from reaching React; we'll
      // re-dispatch once compression finishes.
      event.stopImmediatePropagation()
      event.preventDefault()

      Promise.all(
        files.map((file) =>
          String(file.type || '').startsWith('image/')
            ? compressImage(file).catch(() => file)
            : file
        )
      ).then((compressedFiles) => {
        replaceInputFiles(input, compressedFiles)
        input[COMPRESSED_FLAG] = true
        input.dispatchEvent(new Event('change', { bubbles: true }))
      })
    },
    true
  )
}
