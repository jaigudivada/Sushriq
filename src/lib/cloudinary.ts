export const CLOUDINARY_CONFIG = {
  cloudName: import.meta.env.VITE_CLOUDINARY_CLOUD_NAME || 'ez4rs8w7',
  uploadPreset: import.meta.env.VITE_CLOUDINARY_UPLOAD_PRESET || 'ml_default',
};

const ALLOWED_MIME_TYPES = new Set(['image/jpeg', 'image/jpg', 'application/pdf']);

export function isAllowedMedicalFile(file: File): boolean {
  const mime = (file.type || '').toLowerCase();
  const name = (file.name || '').toLowerCase();
  if (ALLOWED_MIME_TYPES.has(mime)) return true;
  if (!mime && (name.endsWith('.jpg') || name.endsWith('.jpeg') || name.endsWith('.pdf'))) {
    return true;
  }
  return false;
}

/**
 * Uploads a JPEG/JPG or PDF medical record directly to Cloudinary using the
 * configured unsigned upload preset and returns its permanent secure_url.
 */
export async function uploadFileToCloudinary(
  file: File,
  folder: string = 'sushriq_records',
  onProgress?: (bytesTransferred: number, totalBytes: number, percent: number) => void
): Promise<string> {
  if (!isAllowedMedicalFile(file)) {
    throw new Error(`Unsupported format for "${file.name}". Only JPEG/JPG and PDF files are allowed.`);
  }

  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    const formData = new FormData();
    formData.append('file', file);
    formData.append('upload_preset', CLOUDINARY_CONFIG.uploadPreset);
    formData.append('folder', folder);

    xhr.upload.onprogress = (event) => {
      if (event.lengthComputable && onProgress) {
        const percent = Math.round((event.loaded / event.total) * 100);
        onProgress(event.loaded, event.total, percent);
      }
    };

    xhr.onload = () => {
      let parsed: any = null;
      try {
        parsed = JSON.parse(xhr.responseText);
      } catch {
        parsed = null;
      }

      if (xhr.status >= 200 && xhr.status < 300 && parsed?.secure_url) {
        resolve(String(parsed.secure_url));
        return;
      }

      const apiMsg = parsed?.error?.message || `Cloudinary upload failed (HTTP ${xhr.status}).`;
      console.error('[Cloudinary] Upload failed:', xhr.status, apiMsg);
      reject(new Error(apiMsg));
    };

    xhr.onerror = () => {
      const msg = 'Network error while uploading record to Cloudinary. Please check your connection and try again.';
      console.error('[Cloudinary]', msg);
      reject(new Error(msg));
    };

    xhr.open(
      'POST',
      `https://api.cloudinary.com/v1_1/${CLOUDINARY_CONFIG.cloudName}/auto/upload`,
      true
    );
    xhr.send(formData);
  });
}
