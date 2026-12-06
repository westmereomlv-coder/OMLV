import { ref, uploadBytes, getDownloadURL } from 'firebase/storage';
import { storage, isFirebaseConfigured } from '../config/firebase.js';

export const storageHelper = {
  uploadFile: async (file, pathPrefix = 'uploads') => {
    if (!file) throw new Error('No file provided for upload');

    // Validation
    const maxSize = 10 * 1024 * 1024; // 10MB
    if (file.size > maxSize) {
      throw new Error('File size exceeds 10MB limit');
    }

    const timestamp = Date.now();
    const cleanFileName = file.name.replace(/[^a-zA-Z0-9.-]/g, '_');
    const storagePath = `${pathPrefix}/${timestamp}_${cleanFileName}`;

    if (isFirebaseConfigured && storage) {
      try {
        const fileRef = ref(storage, storagePath);
        const snapshot = await uploadBytes(fileRef, file);
        const downloadUrl = await getDownloadURL(snapshot.ref);
        return {
          downloadUrl,
          storagePath,
          fileName: file.name,
          fileSize: file.size,
          fileType: file.type
        };
      } catch (err) {
        console.warn('[storageHelper] Firebase storage upload failed, falling back to local object URL:', err);
      }
    }

    // Local fallback: Convert to data URL or object URL
    return new Promise((resolve) => {
      const reader = new FileReader();
      reader.onloadend = () => {
        resolve({
          downloadUrl: reader.result,
          storagePath,
          fileName: file.name,
          fileSize: file.size,
          fileType: file.type
        });
      };
      reader.readAsDataURL(file);
    });
  }
};
