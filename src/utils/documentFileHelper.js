const MAX_DATA_URL_BYTES = 850 * 1024; // Keep under Firestore 1MB per-doc limit

const compressImageDataUrl = (dataUrl) =>
  new Promise((resolve) => {
    const img = new Image();
    img.onload = () => {
      const maxDim = 1600;
      let { width, height } = img;
      if (width > maxDim || height > maxDim) {
        if (width >= height) {
          height = Math.round((height * maxDim) / width);
          width = maxDim;
        } else {
          width = Math.round((width * maxDim) / height);
          height = maxDim;
        }
      }
      const canvas = document.createElement('canvas');
      canvas.width = width;
      canvas.height = height;
      const ctx = canvas.getContext('2d');
      ctx.drawImage(img, 0, 0, width, height);
      resolve(canvas.toDataURL('image/jpeg', 0.78));
    };
    img.onerror = () => resolve(dataUrl);
    img.src = dataUrl;
  });

export const readDocumentFile = (file) =>
  new Promise((resolve, reject) => {
    if (!file) {
      reject(new Error('No file selected'));
      return;
    }

    const isImage = file.type.startsWith('image/');
    const isPdf = file.type === 'application/pdf' || file.name.toLowerCase().endsWith('.pdf');

    if (!isImage && !isPdf) {
      reject(new Error('Only PDF or Image files (JPG, PNG, WEBP) are supported.'));
      return;
    }

    const reader = new FileReader();
    reader.onload = async (ev) => {
      let dataUrl = String(ev.target?.result || '');
      if (isImage && dataUrl.length > MAX_DATA_URL_BYTES) {
        dataUrl = await compressImageDataUrl(dataUrl);
      }
      if (dataUrl.length > 980 * 1024) {
        reject(new Error('File is too large for database storage (please upload PDF/Image under 700 KB).'));
        return;
      }
      resolve({
        fileName: file.name,
        fileType: isPdf ? 'application/pdf' : file.type || 'image/jpeg',
        fileSize: file.size,
        fileDataUrl: dataUrl
      });
    };
    reader.onerror = () => reject(new Error('Failed to read file.'));
    reader.readAsDataURL(file);
  });
