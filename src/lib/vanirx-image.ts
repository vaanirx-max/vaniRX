// Browser-only helpers: call from event handlers, never during render.

function loadImage(dataUrl: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error("Could not read that image"));
    img.src = dataUrl;
  });
}

function drawToJpeg(img: HTMLImageElement, maxSide: number, quality: number): string {
  const srcW = img.naturalWidth || img.width || 600;
  const srcH = img.naturalHeight || img.height || 400;
  const scale = Math.min(1, maxSide / Math.max(srcW, srcH));
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, Math.round(srcW * scale));
  canvas.height = Math.max(1, Math.round(srcH * scale));
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Canvas is unavailable");
  ctx.fillStyle = "#ffffff";
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
  return canvas.toDataURL("image/jpeg", quality);
}

export interface PreparedImage {
  scan: string;
  thumbnail: string;
}

/**
 * Turns any picked image (phone photo, screenshot, sample drawing) into a JPEG the
 * AI can read, plus a small thumbnail that is cheap to keep in the cabinet.
 */
export async function prepareImage(source: string): Promise<PreparedImage> {
  const img = await loadImage(source);
  return {
    scan: drawToJpeg(img, 2000, 0.88),
    thumbnail: drawToJpeg(img, 240, 0.7),
  };
}

/**
 * Shrinks a picked or captured photo straight from the file, so a large camera
 * picture never has to be held in memory as text.
 */
export async function prepareImageFile(file: File): Promise<PreparedImage> {
  const url = URL.createObjectURL(file);
  try {
    return await prepareImage(url);
  } finally {
    URL.revokeObjectURL(url);
  }
}
