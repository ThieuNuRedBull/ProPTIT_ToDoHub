'use client';

const TARGET_MAX_BYTES = 500 * 1024; // 500KB

export interface CompressedImageResult {
  file: File;
  width: number;
  height: number;
  previewUrl: string;
}

function loadImageElement(file: File): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const objectUrl = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      URL.revokeObjectURL(objectUrl);
      resolve(img);
    };
    img.onerror = () => {
      URL.revokeObjectURL(objectUrl);
      reject(new Error('Không thể đọc tệp hình ảnh đã chọn.'));
    };
    img.src = objectUrl;
  });
}

function canvasToBlob(
  canvas: HTMLCanvasElement,
  mimeType: string,
  quality: number
): Promise<Blob | null> {
  return new Promise((resolve) => {
    canvas.toBlob((blob) => resolve(blob), mimeType, quality);
  });
}

/**
 * Nén ảnh phía Client sang WebP (fallback JPEG nếu trình duyệt cũ không hỗ trợ WebP)
 * đảm bảo dung lượng <= 500KB theo đúng yêu cầu SPEC mục 10.
 */
export async function compressImageForUpload(file: File): Promise<CompressedImageResult> {
  if (!file.type.startsWith('image/')) {
    throw new Error('Vui lòng chỉ chọn tệp hình ảnh hợp lệ (JPG, PNG, WebP).');
  }

  const img = await loadImageElement(file);
  const origW = img.naturalWidth || img.width;
  const origH = img.naturalHeight || img.height;

  const dimensionSteps = [1600, 1280, 1024, 800];
  const qualitySteps = [0.84, 0.72, 0.58, 0.44];

  const baseName = file.name.replace(/\.[^/.]+$/, '').replace(/[^a-zA-Z0-9_-]/g, '_') || 'attachment';

  for (const maxDim of dimensionSteps) {
    let targetW = origW;
    let targetH = origH;
    if (origW > maxDim || origH > maxDim) {
      const ratio = Math.min(maxDim / origW, maxDim / origH);
      targetW = Math.max(1, Math.round(origW * ratio));
      targetH = Math.max(1, Math.round(origH * ratio));
    }

    const canvas = document.createElement('canvas');
    canvas.width = targetW;
    canvas.height = targetH;
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      throw new Error('Trình duyệt không hỗ trợ Canvas để nén ảnh.');
    }
    ctx.drawImage(img, 0, 0, targetW, targetH);

    for (const quality of qualitySteps) {
      let blob = await canvasToBlob(canvas, 'image/webp', quality);
      let mime = 'image/webp';
      let ext = 'webp';

      if (!blob || blob.type !== 'image/webp') {
        blob = await canvasToBlob(canvas, 'image/jpeg', quality);
        mime = 'image/jpeg';
        ext = 'jpg';
      }

      if (blob && blob.size <= TARGET_MAX_BYTES) {
        const compressedFile = new File([blob], `${baseName}.${ext}`, {
          type: mime,
          lastModified: Date.now(),
        });
        return {
          file: compressedFile,
          width: targetW,
          height: targetH,
          previewUrl: URL.createObjectURL(compressedFile),
        };
      }
    }
  }

  throw new Error(
    'Ảnh có độ chi tiết quá lớn không thể nén xuống dưới 500KB. Vui lòng chọn ảnh khác.'
  );
}
