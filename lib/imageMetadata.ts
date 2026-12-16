/**
 * Pure-Node binary image signature & dimension inspector for JPEG, PNG, GIF, WEBP, and AVIF.
 * Guards against spoofed extensions, malformed images, and pixel decompression bombs.
 */

export interface ImageInspectionResult {
  valid: boolean;
  mimeType?: "image/jpeg" | "image/png" | "image/gif" | "image/webp" | "image/avif";
  extension?: ".jpg" | ".png" | ".gif" | ".webp" | ".avif";
  width?: number;
  height?: number;
  error?: string;
}

const MAX_DIMENSION_PX = 12_000;
const MAX_TOTAL_PIXELS = 64_000_000;

function parsePngDimensions(buf: Buffer): { width: number; height: number } | null {
  if (buf.length < 24) return null;
  if (buf.toString("ascii", 12, 16) !== "IHDR") return null;
  return {
    width: buf.readUInt32BE(16),
    height: buf.readUInt32BE(20),
  };
}

function parseGifDimensions(buf: Buffer): { width: number; height: number } | null {
  if (buf.length < 10) return null;
  return {
    width: buf.readUInt16LE(6),
    height: buf.readUInt16LE(8),
  };
}

function parseJpegDimensions(buf: Buffer): { width: number; height: number } | null {
  let offset = 2;
  while (offset + 9 < buf.length) {
    if (buf[offset] !== 0xff) {
      offset++;
      continue;
    }
    const marker = buf[offset + 1];
    // Standalone markers without length
    if (marker === 0xd8 || marker === 0xd9 || marker === 0x01 || (marker >= 0xd0 && marker <= 0xd7)) {
      offset += 2;
      continue;
    }
    if (offset + 4 > buf.length) break;
    const segmentLength = buf.readUInt16BE(offset + 2);
    if (segmentLength < 2) break;

    const isSofMarker =
      (marker >= 0xc0 && marker <= 0xc3) ||
      (marker >= 0xc5 && marker <= 0xc7) ||
      (marker >= 0xc9 && marker <= 0xcb) ||
      (marker >= 0xcd && marker <= 0xcf);

    if (isSofMarker && offset + 9 <= buf.length) {
      return {
        height: buf.readUInt16BE(offset + 5),
        width: buf.readUInt16BE(offset + 7),
      };
    }
    offset += 2 + segmentLength;
  }
  return null;
}

function parseWebpDimensions(buf: Buffer): { width: number; height: number } | null {
  if (buf.length < 30) return null;
  const chunk = buf.toString("ascii", 12, 16);
  if (chunk === "VP8 " && buf.length >= 30) {
    return {
      width: buf.readUInt16LE(26) & 0x3fff,
      height: buf.readUInt16LE(28) & 0x3fff,
    };
  }
  if (chunk === "VP8L" && buf.length >= 25) {
    const bits = buf.readUInt32LE(21);
    return {
      width: (bits & 0x3fff) + 1,
      height: ((bits >> 14) & 0x3fff) + 1,
    };
  }
  if (chunk === "VP8X" && buf.length >= 30) {
    const w = 1 + (buf[24] | (buf[25] << 8) | (buf[26] << 16));
    const h = 1 + (buf[27] | (buf[28] << 8) | (buf[29] << 16));
    return { width: w, height: h };
  }
  return null;
}

function parseAvifDimensions(buf: Buffer): { width: number; height: number } | null {
  const ispeIdx = buf.indexOf(Buffer.from("ispe", "ascii"));
  if (ispeIdx !== -1 && ispeIdx + 16 <= buf.length) {
    return {
      width: buf.readUInt32BE(ispeIdx + 8),
      height: buf.readUInt32BE(ispeIdx + 12),
    };
  }
  return null;
}

export function inspectImageBuffer(buf: Buffer): ImageInspectionResult {
  if (!buf || buf.length < 12) {
    return { valid: false, error: "Image file is empty or corrupted." };
  }

  const isJpeg = buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff;
  const isPng =
    buf[0] === 0x89 &&
    buf[1] === 0x50 &&
    buf[2] === 0x4e &&
    buf[3] === 0x47 &&
    buf[4] === 0x0d &&
    buf[5] === 0x0a &&
    buf[6] === 0x1a &&
    buf[7] === 0x0a;
  const isGif =
    buf.toString("ascii", 0, 6) === "GIF87a" || buf.toString("ascii", 0, 6) === "GIF89a";
  const isWebp =
    buf.toString("ascii", 0, 4) === "RIFF" && buf.toString("ascii", 8, 12) === "WEBP";
  const ftypBrand = buf.toString("ascii", 8, 12);
  const isAvif =
    buf.toString("ascii", 4, 8) === "ftyp" &&
    (ftypBrand === "avif" || ftypBrand === "avis" || ftypBrand === "mif1");

  let mimeType: ImageInspectionResult["mimeType"];
  let extension: ImageInspectionResult["extension"];
  let dims: { width: number; height: number } | null = null;

  if (isJpeg) {
    mimeType = "image/jpeg";
    extension = ".jpg";
    dims = parseJpegDimensions(buf);
  } else if (isPng) {
    mimeType = "image/png";
    extension = ".png";
    dims = parsePngDimensions(buf);
  } else if (isGif) {
    mimeType = "image/gif";
    extension = ".gif";
    dims = parseGifDimensions(buf);
  } else if (isWebp) {
    mimeType = "image/webp";
    extension = ".webp";
    dims = parseWebpDimensions(buf);
  } else if (isAvif) {
    mimeType = "image/avif";
    extension = ".avif";
    dims = parseAvifDimensions(buf);
  } else {
    return {
      valid: false,
      error: "Invalid image format. Binary signature does not match JPG, PNG, GIF, WEBP, or AVIF.",
    };
  }

  if (dims) {
    if (dims.width < 1 || dims.height < 1) {
      return { valid: false, error: "Image dimensions appear invalid or corrupted." };
    }
    if (
      dims.width > MAX_DIMENSION_PX ||
      dims.height > MAX_DIMENSION_PX ||
      dims.width * dims.height > MAX_TOTAL_PIXELS
    ) {
      return {
        valid: false,
        error: `Image dimensions (${dims.width}x${dims.height}) exceed safe editorial limits (${MAX_DIMENSION_PX}px max).`,
      };
    }
  } else if (!isAvif) {
    return {
      valid: false,
      error: "Unable to verify image dimensions. File may be truncated or unsafe.",
    };
  }

  return {
    valid: true,
    mimeType,
    extension,
    width: dims?.width,
    height: dims?.height,
  };
}
