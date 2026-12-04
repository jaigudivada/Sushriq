export const CLOUDINARY_CONFIG = {
  cloudName: import.meta.env.VITE_CLOUDINARY_CLOUD_NAME || 'ez4rs8w7',
  uploadPreset: import.meta.env.VITE_CLOUDINARY_UPLOAD_PRESET || 'ml_default',
};

/**
 * Uploads a file directly to Cloudinary using an unsigned upload preset.
 * Falls back to a browser Data URL if offline or if the preset is unavailable.
 */
export async function uploadFileToCloudinary(
  file: File,
  folder: string = 'sushriq_records',
  onProgress?: (bytesTransferred: number, totalBytes: number, percent: number) => void
): Promise<string> {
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
      if (xhr.status >= 200 && xhr.status < 300) {
        try {
          const res = JSON.parse(xhr.responseText);
          if (res.secure_url) {
            resolve(res.secure_url);
            return;
          }
        } catch {
          // Fall through to Data URL fallback
        }
      }
      readAsDataUrlFallback(file, resolve, reject);
    };

    xhr.onerror = () => {
      readAsDataUrlFallback(file, resolve, reject);
    };

    xhr.open(
      'POST',
      `https://api.cloudinary.com/v1_1/${CLOUDINARY_CONFIG.cloudName}/auto/upload`,
      true
    );
    xhr.send(formData);
  });
}

function readAsDataUrlFallback(
  file: File,
  resolve: (url: string) => void,
  reject: (err: Error) => void
) {
  const reader = new FileReader();
  reader.onload = () => resolve(reader.result as string);
  reader.onerror = () => reject(new Error(`Could not read file ${file.name}`));
  reader.readAsDataURL(file);
}
