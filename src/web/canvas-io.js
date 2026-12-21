// Browser Canvas RGBA <-> PNG Blob helpers (zero dependencies)

export async function fileToRgba(file) {
  const url = URL.createObjectURL(file);
  try {
    const img = await new Promise((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = reject;
      el.src = url;
    });
    const cv = document.createElement('canvas');
    cv.width = img.naturalWidth;
    cv.height = img.naturalHeight;
    const ctx = cv.getContext('2d');
    ctx.drawImage(img, 0, 0);
    const id = ctx.getImageData(0, 0, cv.width, cv.height);
    const result = { width: cv.width, height: cv.height, data: new Uint8Array(id.data.buffer) };
    cv.width = cv.height = 0;
    return result;
  } finally {
    URL.revokeObjectURL(url);
  }
}

export async function rgbaToPngBytes(img) {
  const cv = document.createElement('canvas');
  cv.width = img.width;
  cv.height = img.height;
  const ctx = cv.getContext('2d');
  const id = new ImageData(new Uint8ClampedArray(img.data), img.width, img.height);
  ctx.putImageData(id, 0, 0);
  const blob = await new Promise((res) => cv.toBlob(res, 'image/png'));
  return new Uint8Array(await blob.arrayBuffer());
}

export function downloadBytes(bytes, filename, mime = 'application/octet-stream') {
  const blob = new Blob([bytes], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1500);
}

export function drawBg(ctx, w, h, bgType) {
  if (bgType === 'checker') {
    const sz = 8;
    for (let y = 0; y < h; y += sz) {
      for (let x = 0; x < w; x += sz) {
        ctx.fillStyle = ((x / sz + y / sz) & 1) ? '#555d68' : '#3e444e';
        ctx.fillRect(x, y, sz, sz);
      }
    }
    return;
  }
  const palette = {
    grass: ['#4f6142', '#47573b'],
    desert: ['#a38c68', '#98815e'],
    urban: ['#565a5e', '#4c5054'],
    snow: ['#c8d0d6', '#bcc5cc'],
  }[bgType] || ['#4f6142', '#47573b'];
  const sz = 12;
  for (let y = 0; y < h; y += sz) {
    for (let x = 0; x < w; x += sz) {
      ctx.fillStyle = ((x / sz + y / sz) & 1) ? palette[0] : palette[1];
      ctx.fillRect(x, y, sz, sz);
    }
  }
}

export function blitRgbaToCanvas(img, canvas, bgType = 'grass', sx = 0, sy = 0, sw = img.width, sh = img.height, zoom = 1) {
  canvas.width = sw * zoom;
  canvas.height = sh * zoom;
  const ctx = canvas.getContext('2d');
  ctx.imageSmoothingEnabled = false;
  drawBg(ctx, canvas.width, canvas.height, bgType);

  const tmp = document.createElement('canvas');
  tmp.width = sw;
  tmp.height = sh;
  const tctx = tmp.getContext('2d');
  const slice = new Uint8ClampedArray(sw * sh * 4);
  for (let y = 0; y < sh; y++) {
    const srcOff = ((sy + y) * img.width + sx) * 4;
    slice.set(img.data.subarray(srcOff, srcOff + sw * 4), y * sw * 4);
  }
  tctx.putImageData(new ImageData(slice, sw, sh), 0, 0);
  ctx.drawImage(tmp, 0, 0, sw, sh, 0, 0, sw * zoom, sh * zoom);
}
