import imageCompression from 'browser-image-compression';

/**
 * Compresses an image file before upload.
 * @param {File} imageFile - The original image file.
 * @param {Object} options - Compression options.
 * @returns {Promise<File>} - The compressed image file.
 */
export const compressImage = async (imageFile, options = {}) => {
  const defaultOptions = {
    maxSizeMB: 0.5, // 500KB
    maxWidthOrHeight: 1200,
    useWebWorker: true,
    fileType: 'image/webp', // Convert to webp on upload if possible
    initialQuality: 0.8,
  };

  const finalOptions = { ...defaultOptions, ...options };

  // Already small enough (e.g. compressed a moment ago by another handler) — skip redundant work.
  if (imageFile.size <= finalOptions.maxSizeMB * 1024 * 1024) {
    return imageFile;
  }

  try {
    const compressedBlob = await imageCompression(imageFile, finalOptions);
    console.log(`Compressed from ${imageFile.size / 1024 / 1024}MB to ${compressedBlob.size / 1024 / 1024}MB`);
    // browser-image-compression can return a plain Blob (not a File) depending on
    // browser support — DataTransferItemList.add() and some upload code require a
    // real File, so always rewrap with the original name (new extension if format changed).
    const originalName = imageFile.name || 'image';
    const hasWebpExt = /\.webp$/i.test(originalName);
    const fileName =
      finalOptions.fileType === 'image/webp' && !hasWebpExt
        ? originalName.replace(/\.[^.]+$/, '') + '.webp'
        : originalName;
    return new File([compressedBlob], fileName, {
      type: compressedBlob.type || finalOptions.fileType,
      lastModified: Date.now(),
    });
  } catch (error) {
    console.error('Image compression failed:', error);
    return imageFile; // Return original if compression fails
  }
};
