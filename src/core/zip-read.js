// Zero-dependency lazy ZIP / APK reader (Browser & Node 18+).
// Reads only the Central Directory via Blob.slice(), never loading a whole 1 GB APK into RAM.

const EOCD_SIG = 0x06054b50;
const CD_SIG = 0x02014b50;
const LOCAL_SIG = 0x04034b50;
const ZIP64_LOC_SIG = 0x07064b50;
const ZIP64_EOCD_SIG = 0x06064b50;

const utf8 = new TextDecoder('utf-8');

async function inflateRaw(blob) {
  if (typeof DecompressionStream !== 'function') {
    throw new Error('当前浏览器不支持 DecompressionStream，请升级浏览器或先解压 APK');
  }
  const ds = new DecompressionStream('deflate-raw');
  const stream = blob.stream().pipeThrough(ds);
  const res = new Response(stream);
  return new Uint8Array(await res.arrayBuffer());
}

function findEocd(view) {
  const minPos = Math.max(0, view.byteLength - 65557);
  for (let i = view.byteLength - 22; i >= minPos; i--) {
    if (view.getUint32(i, true) === EOCD_SIG) {
      const commentLen = view.getUint16(i + 20, true);
      if (i + 22 + commentLen <= view.byteLength) return i;
    }
  }
  return -1;
}

export async function listZipEntries(archiveBlob) {
  const totalSize = archiveBlob.size;
  if (totalSize < 22) throw new Error('无效的 ZIP / APK 文件');

  const tailLen = Math.min(totalSize, 65557 + 64);
  const tailOffset = totalSize - tailLen;
  const tailBuf = await archiveBlob.slice(tailOffset, totalSize).arrayBuffer();
  const tailView = new DataView(tailBuf);

  const eocdPos = findEocd(tailView);
  if (eocdPos < 0) throw new Error('未找到 ZIP 目录尾（可能文件损坏或非标准 APK/ZIP）');

  let cdSize = tailView.getUint32(eocdPos + 12, true);
  let cdOffset = tailView.getUint32(eocdPos + 16, true);

  // Handle ZIP64 if needed
  if (cdSize === 0xffffffff || cdOffset === 0xffffffff) {
    const locPos = eocdPos - 20;
    if (locPos >= 0 && tailView.getUint32(locPos, true) === ZIP64_LOC_SIG) {
      const z64Off = Number(tailView.getBigUint64(locPos + 8, true));
      const z64Buf = await archiveBlob.slice(z64Off, z64Off + 56).arrayBuffer();
      const z64View = new DataView(z64Buf);
      if (z64View.getUint32(0, true) === ZIP64_EOCD_SIG) {
        cdSize = Number(z64View.getBigUint64(40, true));
        cdOffset = Number(z64View.getBigUint64(48, true));
      }
    }
  }

  if (cdOffset + cdSize > totalSize || cdSize <= 0) {
    throw new Error('ZIP 中央目录偏移异常');
  }

  const cdBuf = await archiveBlob.slice(cdOffset, cdOffset + cdSize).arrayBuffer();
  const cdView = new DataView(cdBuf);
  const cdBytes = new Uint8Array(cdBuf);

  const entries = [];
  let pos = 0;
  while (pos + 46 <= cdBytes.length && cdView.getUint32(pos, true) === CD_SIG) {
    const method = cdView.getUint16(pos + 10, true);
    let compSize = cdView.getUint32(pos + 20, true);
    let uncompSize = cdView.getUint32(pos + 24, true);
    const fnLen = cdView.getUint16(pos + 28, true);
    const exLen = cdView.getUint16(pos + 30, true);
    const cmLen = cdView.getUint16(pos + 32, true);
    let localOffset = cdView.getUint32(pos + 42, true);

    const path = utf8.decode(cdBytes.subarray(pos + 46, pos + 46 + fnLen)).replace(/\\/g, '/');

    // Parse ZIP64 extra field if any 32-bit field overflowed
    if (compSize === 0xffffffff || uncompSize === 0xffffffff || localOffset === 0xffffffff) {
      let ep = pos + 46 + fnLen;
      const eEnd = ep + exLen;
      while (ep + 4 <= eEnd) {
        const tag = cdView.getUint16(ep, true);
        const sz = cdView.getUint16(ep + 2, true);
        ep += 4;
        if (tag === 0x0001) {
          let p = ep;
          if (uncompSize === 0xffffffff && p + 8 <= ep + sz) { uncompSize = Number(cdView.getBigUint64(p, true)); p += 8; }
          if (compSize === 0xffffffff && p + 8 <= ep + sz) { compSize = Number(cdView.getBigUint64(p, true)); p += 8; }
          if (localOffset === 0xffffffff && p + 8 <= ep + sz) { localOffset = Number(cdView.getBigUint64(p, true)); p += 8; }
          break;
        }
        ep += sz;
      }
    }

    if (!path.endsWith('/')) {
      entries.push({ path, method, compSize, uncompSize, localOffset });
    }
    pos += 46 + fnLen + exLen + cmLen;
  }
  return entries;
}

export async function extractZipEntryBytes(archiveBlob, entry) {
  const lhBuf = await archiveBlob.slice(entry.localOffset, entry.localOffset + 30).arrayBuffer();
  const lhView = new DataView(lhBuf);
  if (lhView.getUint32(0, true) !== LOCAL_SIG) {
    throw new Error(`ZIP 文件头损坏: ${entry.path}`);
  }
  const fnLen = lhView.getUint16(26, true);
  const exLen = lhView.getUint16(28, true);
  const dataStart = entry.localOffset + 30 + fnLen + exLen;
  const compBlob = archiveBlob.slice(dataStart, dataStart + entry.compSize);

  if (entry.method === 0) {
    return new Uint8Array(await compBlob.arrayBuffer());
  }
  if (entry.method === 8) {
    return inflateRaw(compBlob);
  }
  throw new Error(`不支持的 ZIP 压缩方式 (${entry.method}): ${entry.path}`);
}

export async function readUniformEntriesFromZip(archiveBlob) {
  const all = await listZipEntries(archiveBlob);
  const pngs = all.filter(e => /\.png$/i.test(e.path));
  if (!pngs.length) {
    const innerApk = all.find(e => /\.apk$/i.test(e.path));
    if (innerApk) {
      throw new Error(`该压缩包内嵌套了 ${innerApk.path}，请先解压出 .apk 后再直接选择 .apk 文件`);
    }
    throw new Error('压缩包内未找到 PNG 贴图');
  }
  const hasUniforms = pngs.some(e => /(^|\/)Uniforms\//i.test(e.path));
  const selected = hasUniforms ? pngs.filter(e => /(^|\/)Uniforms\//i.test(e.path)) : pngs;

  return selected.map(entry => {
    const name = entry.path.split('/').pop();
    let cached = null;
    return {
      name,
      webkitRelativePath: entry.path,
      size: entry.uncompSize,
      type: 'image/png',
      isLazyZip: true,
      async toFile() {
        if (cached) return cached;
        const bytes = await extractZipEntryBytes(archiveBlob, entry);
        cached = typeof File === 'function'
          ? new File([bytes], name, { type: 'image/png' })
          : Object.assign(new Blob([bytes], { type: 'image/png' }), { name });
        return cached;
      },
    };
  });
}
