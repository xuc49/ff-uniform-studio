// Zero-dependency Node.js RGBA PNG decoder & encoder using built-in node:zlib
import fs from 'node:fs';
import zlib from 'node:zlib';

const CRC_TAB = new Uint32Array(256);
for (let n = 0; n < 256; n++) {
  let c = n;
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  CRC_TAB[n] = c >>> 0;
}

function crc32(buf) {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i++) c = CRC_TAB[(c ^ buf[i]) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}

function pngChunk(type, data) {
  const b = Buffer.alloc(12 + data.length);
  b.writeUInt32BE(data.length, 0);
  b.write(type, 4, 4, 'ascii');
  data.copy(b, 8);
  b.writeUInt32BE(crc32(b.subarray(4, 8 + data.length)), 8 + data.length);
  return b;
}

export function decodePngBuffer(buf) {
  if (buf.length < 33 || buf[0] !== 0x89 || buf[1] !== 0x50 || buf[2] !== 0x4e || buf[3] !== 0x47) {
    throw new Error('Invalid PNG header');
  }
  if (buf.readUInt32BE(4) !== 0x0d0a1a0a) throw new Error('Invalid PNG signature');
  let ended = false;
  let pos = 8;
  let width = 0;
  let height = 0;
  let bitDepth = 0;
  let colorType = 0;
  let palette = null;
  let trns = null;
  const idats = [];

  while (pos + 8 <= buf.length) {
    const len = buf.readUInt32BE(pos);
    const type = buf.toString('ascii', pos + 4, pos + 8);
    const start = pos + 8;
    if (start + len + 4 > buf.length || crc32(buf.subarray(pos + 4, start + len)) !== buf.readUInt32BE(start + len))
      throw new Error('Damaged PNG chunk: ' + type);
    if (type === 'IHDR') {
      if (len !== 13 || buf[start + 12] !== 0) throw new Error('Invalid or interlaced PNG');
      width = buf.readUInt32BE(start);
      height = buf.readUInt32BE(start + 4);
      bitDepth = buf[start + 8];
      colorType = buf[start + 9];
    } else if (type === 'PLTE') {
      palette = buf.subarray(start, start + len);
    } else if (type === 'tRNS') {
      trns = buf.subarray(start, start + len);
    } else if (type === 'IDAT') {
      idats.push(buf.subarray(start, start + len));
    } else if (type === 'IEND') {
      ended = true;
      break;
    }
    pos += 12 + len;
  }

  if (!ended || !width || !height || !idats.length || (colorType === 3 && !palette)) throw new Error('Incomplete PNG');
  if (bitDepth !== 8) throw new Error(`Unsupported PNG bitDepth=${bitDepth} (only 8-bit supported)`);
  const channels = colorType === 6 ? 4 : colorType === 2 ? 3 : colorType === 4 ? 2 : colorType === 0 || colorType === 3 ? 1 : 0;
  if (!channels) throw new Error(`Unsupported PNG colorType=${colorType}`);

  const stride = width * channels;
  const expected = (stride + 1) * height;
  const raw = zlib.inflateSync(Buffer.concat(idats), { maxOutputLength: expected });
  if (raw.length !== expected) throw new Error('Incomplete PNG pixels');
  const unfiltered = new Uint8Array(height * stride);

  for (let y = 0; y < height; y++) {
    const f = raw[y * (stride + 1)];
    const rIn = y * (stride + 1) + 1;
    const rOut = y * stride;
    if (f === 0) {
      unfiltered.set(raw.subarray(rIn, rIn + stride), rOut);
    } else if (f === 1) {
      for (let x = 0; x < stride; x++) {
        unfiltered[rOut + x] = (raw[rIn + x] + (x >= channels ? unfiltered[rOut + x - channels] : 0)) & 255;
      }
    } else if (f === 2) {
      for (let x = 0; x < stride; x++) {
        unfiltered[rOut + x] = (raw[rIn + x] + (y > 0 ? unfiltered[rOut - stride + x] : 0)) & 255;
      }
    } else if (f === 3) {
      for (let x = 0; x < stride; x++) {
        const a = x >= channels ? unfiltered[rOut + x - channels] : 0;
        const b = y > 0 ? unfiltered[rOut - stride + x] : 0;
        unfiltered[rOut + x] = (raw[rIn + x] + ((a + b) >> 1)) & 255;
      }
    } else if (f === 4) {
      for (let x = 0; x < stride; x++) {
        const a = x >= channels ? unfiltered[rOut + x - channels] : 0;
        const b = y > 0 ? unfiltered[rOut - stride + x] : 0;
        const c = x >= channels && y > 0 ? unfiltered[rOut - stride + x - channels] : 0;
        const p = a + b - c;
        const pa = Math.abs(p - a);
        const pb = Math.abs(p - b);
        const pc = Math.abs(p - c);
        const pr = pa <= pb && pa <= pc ? a : pb <= pc ? b : c;
        unfiltered[rOut + x] = (raw[rIn + x] + pr) & 255;
      }
    }
  }

  if (colorType === 6) return { width, height, data: unfiltered };

  // Convert RGB / Gray / Indexed to RGBA
  const out = new Uint8Array(width * height * 4);
  for (let i = 0; i < width * height; i++) {
    const di = i * 4;
    if (colorType === 2) {
      out[di] = unfiltered[i * 3];
      out[di + 1] = unfiltered[i * 3 + 1];
      out[di + 2] = unfiltered[i * 3 + 2];
      out[di + 3] = 255;
    } else if (colorType === 0) {
      const g = unfiltered[i];
      out[di] = g; out[di + 1] = g; out[di + 2] = g; out[di + 3] = 255;
    } else if (colorType === 4) {
      const g = unfiltered[i * 2];
      out[di] = g; out[di + 1] = g; out[di + 2] = g; out[di + 3] = unfiltered[i * 2 + 1];
    } else if (colorType === 3 && palette) {
      const idx = unfiltered[i];
      out[di] = palette[idx * 3] ?? 0;
      out[di + 1] = palette[idx * 3 + 1] ?? 0;
      out[di + 2] = palette[idx * 3 + 2] ?? 0;
      out[di + 3] = trns && idx < trns.length ? trns[idx] : 255;
    }
  }
  return { width, height, data: out };
}

export function encodePngBuffer(img, level = 8) {
  const { width: w, height: h, data } = img;
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(w, 0);
  ihdr.writeUInt32BE(h, 4);
  ihdr[8] = 8;
  ihdr[9] = 6;
  const raw = Buffer.alloc((w * 4 + 1) * h);
  for (let y = 0; y < h; y++) {
    raw[y * (w * 4 + 1)] = 0;
    Buffer.from(data.buffer, data.byteOffset + y * w * 4, w * 4).copy(raw, y * (w * 4 + 1) + 1);
  }
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    pngChunk('IHDR', ihdr),
    pngChunk('IDAT', zlib.deflateSync(raw, { level })),
    pngChunk('IEND', Buffer.alloc(0)),
  ]);
}

export function readPng(filePath) {
  return decodePngBuffer(fs.readFileSync(filePath));
}

export function writePng(filePath, img) {
  fs.writeFileSync(filePath, encodePngBuffer(img));
}
