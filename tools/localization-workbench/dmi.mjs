/**
 * Small pure-Node DMI/PNG helper for the localization workbench.
 *
 * BYOND .dmi files are PNGs with a zTXt "Description" chunk that describes
 * the state grid.  The workbench only needs the first frame of a state, so
 * this module decodes the PNG, crops that cell, and re-encodes it as a normal
 * static PNG.  Supported inputs: 8-bit RGBA/RGB/gray/gray+alpha, and 1/2/4/8-bit
 * palette or grayscale PNGs (the DMI files in this repository use these).
 */

import zlib from "node:zlib";

const PNG_SIGNATURE = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);

function parseChunks(buffer) {
  if (!Buffer.isBuffer(buffer) || buffer.length < 8 || !buffer.subarray(0, 8).equals(PNG_SIGNATURE)) {
    throw new Error("not a PNG/DMI file");
  }
  const chunks = [];
  let palette = null;
  let transparency = null;
  const texts = [];
  const see = (type, data) => {
    if (type === "PLTE") palette = data;
    else if (type === "tRNS") transparency = data;
    else if (type === "zTXt") {
      const zero = data.indexOf(0);
      if (zero < 0 || zero + 2 > data.length) return;
      try {
        texts.push(zlib.inflateSync(data.subarray(zero + 2)).toString("latin1"));
      } catch {
        // Ignore metadata that cannot be inflated; image data is independent.
      }
    } else if (type === "tEXt") {
      const zero = data.indexOf(0);
      if (zero >= 0) texts.push(data.subarray(zero + 1).toString("latin1"));
    } else if (type === "IDAT") {
      chunks.push(data);
    }
  };
  let header = null;
  let offset2 = 8;
  while (offset2 + 12 <= buffer.length) {
    const length = buffer.readUInt32BE(offset2);
    const type = buffer.toString("ascii", offset2 + 4, offset2 + 8);
    const dataStart = offset2 + 8;
    const dataEnd = dataStart + length;
    if (dataEnd + 4 > buffer.length) break;
    const data = buffer.subarray(dataStart, dataEnd);
    if (type === "IHDR") {
      header = {
        width: data.readUInt32BE(0),
        height: data.readUInt32BE(4),
        bitDepth: data[8],
        colorType: data[9],
        compression: data[10],
        filter: data[11],
        interlace: data[12],
      };
    } else if (type === "IEND") {
      break;
    } else {
      see(type, data);
    }
    offset2 = dataEnd + 4;
  }
  if (!header) throw new Error("PNG has no IHDR");
  return {
    ...header,
    idat: Buffer.concat(chunks),
    palette,
    transparency,
    text: texts.join("\n"),
  };
}

function decodeQuoted(value) {
  try {
    return JSON.parse(`"${value}"`);
  } catch {
    return value.replace(/\\"/g, '"').replace(/\\\\/g, "\\");
  }
}

/**
 * Parse the PNG + DMI metadata.  Returns the raw parsed payload; pass it to
 * dmiStates() and/or decodeDmiImage().
 */
export function parseDmi(buffer) {
  const parsed = parseChunks(buffer);
  if (parsed.interlace !== 0) throw new Error("interlaced PNG/DMI is unsupported");
  if (![1, 2, 4, 8].includes(parsed.bitDepth)) throw new Error(`unsupported PNG bit depth ${parsed.bitDepth}`);
  if (![0, 2, 3, 4, 6].includes(parsed.colorType)) throw new Error(`unsupported PNG color type ${parsed.colorType}`);
  if (parsed.colorType === 3 && !parsed.palette) throw new Error("indexed PNG without PLTE");
  return parsed;
}

/**
 * Extract DMI grid information from the zTXt Description metadata.
 * Returns null when the file has no usable DMI metadata.
 */
export function dmiStates(parsed) {
  const lines = (parsed.text || "").split(/\r?\n/);
  let cellWidth = 0;
  let cellHeight = 0;
  const list = [];
  let current = null;
  for (const raw of lines) {
    const line = raw.trim();
    if (!line) continue;
    let match = /^width\s*=\s*(\d+)/.exec(line);
    if (match) {
      cellWidth = Number(match[1]);
      continue;
    }
    match = /^height\s*=\s*(\d+)/.exec(line);
    if (match) {
      cellHeight = Number(match[1]);
      continue;
    }
    match = /^state\s*=\s*"(.*)"\s*$/.exec(line);
    if (match) {
      current = { name: decodeQuoted(match[1]), dirs: 1, frames: 1 };
      list.push(current);
      continue;
    }
    match = /^dirs\s*=\s*(\d+)/.exec(line);
    if (match && current) {
      current.dirs = Number(match[1]);
      continue;
    }
    match = /^frames\s*=\s*(\d+)/.exec(line);
    if (match && current) {
      current.frames = Number(match[1]);
    }
  }
  if (!cellWidth || !cellHeight || list.length === 0) return null;
  if (parsed.width % cellWidth !== 0 || parsed.height % cellHeight !== 0) return null;
  const cols = parsed.width / cellWidth;
  const rows = parsed.height / cellHeight;
  const states = new Map();
  let index = 0;
  for (const state of list) {
    const count = Math.max(0, state.dirs) * Math.max(0, state.frames);
    if (!states.has(state.name)) {
      states.set(state.name, { index, dirs: state.dirs, frames: state.frames });
    }
    index += count;
  }
  return { cellWidth, cellHeight, cols, rows, states };
}

function paeth(a, b, c) {
  const p = a + b - c;
  const pa = Math.abs(p - a);
  const pb = Math.abs(p - b);
  const pc = Math.abs(p - c);
  if (pa <= pb && pa <= pc) return a;
  if (pb <= pc) return b;
  return c;
}

/** Decode a parsed DMI/PNG into RGBA (width * height * 4). */
export function decodeDmiImage(parsed) {
  const { width, height, bitDepth, colorType } = parsed;
  const channels =
    colorType === 0 ? 1 : colorType === 2 ? 3 : colorType === 3 ? 1 : colorType === 4 ? 2 : 4;
  const bitsPerPixel = bitDepth * channels;
  const bpp = Math.max(1, Math.ceil(bitsPerPixel / 8));
  const stride = Math.ceil((width * bitsPerPixel) / 8);
  const raw = zlib.inflateSync(parsed.idat);
  const expected = height * (stride + 1);
  if (raw.length < expected) throw new Error("truncated PNG image data");
  const palette = parsed.palette;
  const transparency = parsed.transparency;
  const rgba = Buffer.alloc(width * height * 4);
  let previous = null;
  let offset = 0;

  for (let y = 0; y < height; y++) {
    const filter = raw[offset++];
    const row = raw.subarray(offset, offset + stride);
    offset += stride;
    const out = Buffer.alloc(stride);
    for (let x = 0; x < stride; x++) {
      const value = row[x];
      const left = x >= bpp ? out[x - bpp] : 0;
      const up = previous ? previous[x] : 0;
      const upLeft = previous && x >= bpp ? previous[x - bpp] : 0;
      let decoded;
      if (filter === 0) decoded = value;
      else if (filter === 1) decoded = (value + left) & 0xff;
      else if (filter === 2) decoded = (value + up) & 0xff;
      else if (filter === 3) decoded = (value + ((left + up) >> 1)) & 0xff;
      else if (filter === 4) decoded = (value + paeth(left, up, upLeft)) & 0xff;
      else throw new Error(`unknown PNG filter ${filter}`);
      out[x] = decoded;
    }
    const target = y * width * 4;
    if (bitDepth === 8) {
      if (colorType === 6) {
        for (let x = 0; x < width; x++) {
          const src = x * 4;
          const dst = target + src;
          rgba[dst] = out[src];
          rgba[dst + 1] = out[src + 1];
          rgba[dst + 2] = out[src + 2];
          rgba[dst + 3] = out[src + 3];
        }
      } else if (colorType === 2) {
        for (let x = 0; x < width; x++) {
          const src = x * 3;
          const dst = target + x * 4;
          rgba[dst] = out[src];
          rgba[dst + 1] = out[src + 1];
          rgba[dst + 2] = out[src + 2];
          rgba[dst + 3] = 255;
        }
      } else if (colorType === 0) {
        for (let x = 0; x < width; x++) {
          const dst = target + x * 4;
          rgba[dst] = out[x];
          rgba[dst + 1] = out[x];
          rgba[dst + 2] = out[x];
          rgba[dst + 3] = 255;
        }
      } else if (colorType === 4) {
        for (let x = 0; x < width; x++) {
          const src = x * 2;
          const dst = target + x * 4;
          rgba[dst] = out[src];
          rgba[dst + 1] = out[src];
          rgba[dst + 2] = out[src];
          rgba[dst + 3] = out[src + 1];
        }
      } else if (colorType === 3) {
        for (let x = 0; x < width; x++) {
          const index = out[x];
          const src = index * 3;
          const dst = target + x * 4;
          rgba[dst] = palette[src] ?? 0;
          rgba[dst + 1] = palette[src + 1] ?? 0;
          rgba[dst + 2] = palette[src + 2] ?? 0;
          rgba[dst + 3] = transparency && index < transparency.length ? transparency[index] : 255;
        }
      }
    } else if (colorType === 0 || colorType === 3) {
      const mask = (1 << bitDepth) - 1;
      const scale = colorType === 0 ? 255 / mask : 0;
      for (let x = 0; x < width; x++) {
        const bit = x * bitDepth;
        const byte = out[bit >> 3];
        const shift = 8 - bitDepth - (bit & 7);
        const index = (byte >> shift) & mask;
        const dst = target + x * 4;
        if (colorType === 3) {
          const src = index * 3;
          rgba[dst] = palette[src] ?? 0;
          rgba[dst + 1] = palette[src + 1] ?? 0;
          rgba[dst + 2] = palette[src + 2] ?? 0;
          rgba[dst + 3] = transparency && index < transparency.length ? transparency[index] : 255;
        } else {
          const gray = Math.round(index * scale);
          rgba[dst] = gray;
          rgba[dst + 1] = gray;
          rgba[dst + 2] = gray;
          rgba[dst + 3] = 255;
        }
      }
    } else {
      throw new Error("unsupported PNG combination");
    }
    previous = out;
  }
  return { width, height, data: rgba };
}

export function cropRgba(image, x, y, width, height) {
  if (x < 0 || y < 0 || x + width > image.width || y + height > image.height) {
    throw new Error(`cell out of bounds: ${x},${y} ${width}x${height}`);
  }
  const out = Buffer.alloc(width * height * 4);
  for (let row = 0; row < height; row++) {
    const src = ((y + row) * image.width + x) * 4;
    image.data.copy(out, row * width * 4, src, src + width * 4);
  }
  return out;
}

let crcTable = null;
function crc32(buffer) {
  if (!crcTable) {
    crcTable = new Uint32Array(256);
    for (let n = 0; n < 256; n++) {
      let c = n;
      for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
      crcTable[n] = c >>> 0;
    }
  }
  let crc = 0xffffffff;
  for (let i = 0; i < buffer.length; i++) crc = crcTable[(crc ^ buffer[i]) & 0xff] ^ (crc >>> 8);
  return (crc ^ 0xffffffff) >>> 0;
}

function pngChunk(type, data) {
  const typeBuffer = Buffer.from(type, "ascii");
  const length = Buffer.alloc(4);
  length.writeUInt32BE(data.length, 0);
  const body = Buffer.concat([typeBuffer, data]);
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(body), 0);
  return Buffer.concat([length, body, crc]);
}

/** Encode an RGBA buffer as a normal static PNG. */
export function encodePng(width, height, rgba) {
  const stride = width * 4;
  const raw = Buffer.alloc(height * (stride + 1));
  for (let y = 0; y < height; y++) {
    raw[y * (stride + 1)] = 0;
    rgba.copy(raw, y * (stride + 1) + 1, y * stride, (y + 1) * stride);
  }
  const header = Buffer.alloc(13);
  header.writeUInt32BE(width, 0);
  header.writeUInt32BE(height, 4);
  header[8] = 8;
  header[9] = 6;
  header[10] = 0;
  header[11] = 0;
  header[12] = 0;
  const compressed = zlib.deflateSync(raw, { level: 9 });
  return Buffer.concat([
    PNG_SIGNATURE,
    pngChunk("IHDR", header),
    pngChunk("IDAT", compressed),
    pngChunk("IEND", Buffer.alloc(0)),
  ]);
}

/** Extract the first frame of a state from a parsed DMI. */
export function extractDmiFrame(parsed, info, stateName) {
  const state = info.states.get(stateName);
  if (!state) return null;
  const image = decodeDmiImage(parsed);
  const cellIndex = state.index;
  const x = (cellIndex % info.cols) * info.cellWidth;
  const y = Math.floor(cellIndex / info.cols) * info.cellHeight;
  return cropRgba(image, x, y, info.cellWidth, info.cellHeight);
}
