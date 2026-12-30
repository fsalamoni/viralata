/**
 * Remove metadados sensíveis (EXIF com GPS, XMP, IPTC) de fotos JPEG, sem
 * recomprimir. Foto de celular carrega a localização de quem tirou, e
 * `uploads/**` tem leitura pública no storage.rules.
 *
 * Portado de fsalamoni/pickleball (src/core/lib/imageMetadata.js), com um
 * acréscimo: a ORIENTAÇÃO da foto também mora no EXIF. Descartá-la deixaria
 * deitada toda foto feita com o celular em pé, então ela é regravada sozinha
 * num EXIF mínimo.
 *
 * Preserva JFIF, perfil de cor (ICC) e os dados da imagem. Diante de qualquer
 * estrutura inesperada devolve o arquivo ORIGINAL: nunca bloqueia um upload.
 * ponytail: só JPEG; PNG/WebP/HEIC/vídeo passam como vieram.
 */

const SOI = 0xd8;
const EOI = 0xd9;
const SOS = 0xda;
const APP1 = 0xe1;
const APP13 = 0xed;

const EXIF_SIG = [0x45, 0x78, 0x69, 0x66, 0x00, 0x00]; // "Exif\0\0"
const XMP_SIG = 'http://ns.adobe.com/xap/1.0/';

function startsWithBytes(bytes, offset, signature) {
  if (offset + signature.length > bytes.length) return false;
  return signature.every((b, i) => bytes[offset + i] === b);
}

function isXmpSegment(bytes, payloadStart, payloadEnd) {
  const max = Math.min(payloadStart + XMP_SIG.length, payloadEnd);
  let text = '';
  for (let i = payloadStart; i < max; i += 1) text += String.fromCharCode(bytes[i]);
  return text === XMP_SIG;
}

/** Lê a orientação (1–8) do TIFF que começa em `tiff`; 1 quando ausente. */
function readOrientation(bytes, tiff, end) {
  const little = bytes[tiff] === 0x49;
  const u16 = (o) => (little ? bytes[o] | (bytes[o + 1] << 8) : (bytes[o] << 8) | bytes[o + 1]);
  const u32 = (o) => (little ? u16(o) + u16(o + 2) * 65536 : u16(o) * 65536 + u16(o + 2));
  if (tiff + 8 > end) return 1;
  const ifd = tiff + u32(tiff + 4);
  if (ifd + 2 > end) return 1;
  const count = u16(ifd);
  for (let n = 0; n < count; n += 1) {
    const entry = ifd + 2 + n * 12;
    if (entry + 12 > end) return 1;
    if (u16(entry) === 0x0112) {
      const value = u16(entry + 8);
      return value >= 1 && value <= 8 ? value : 1;
    }
  }
  return 1;
}

/** Segmento EXIF só com a orientação (big-endian, 1 entrada). */
function orientationSegment(orientation) {
  return Uint8Array.from([
    0xff, APP1, 0x00, 0x22, ...EXIF_SIG,
    0x4d, 0x4d, 0x00, 0x2a, 0, 0, 0, 8,
    0, 1, 0x01, 0x12, 0, 3, 0, 0, 0, 1, 0, orientation, 0, 0,
    0, 0, 0, 0,
  ]);
}

function isJpeg(bytes) {
  return bytes.length > 3 && bytes[0] === 0xff && bytes[1] === SOI;
}

/**
 * Remove os segmentos de metadado de um JPEG.
 *
 * @param {Uint8Array} bytes
 * @returns {Uint8Array|null} novos bytes, ou `null` quando não há nada a
 *   remover ou a estrutura não é reconhecida (o chamador mantém o original).
 */
export function stripJpegMetadataBytes(bytes) {
  if (!isJpeg(bytes)) return null;

  const keep = [[0, 2]]; // SOI
  let i = 2;
  let removed = false;
  let orientation = 1;

  while (i < bytes.length) {
    if (bytes[i] !== 0xff) return null;            // estrutura inesperada
    // Alguns codificadores enchem com 0xFF entre segmentos.
    if (bytes[i + 1] === 0xff) { keep.push([i, i + 1]); i += 1; continue; }

    const marker = bytes[i + 1];
    if (marker === undefined) return null;

    // Marcadores sem payload.
    if (marker === SOI || marker === 0x01 || (marker >= 0xd0 && marker <= 0xd7)) {
      keep.push([i, i + 2]);
      i += 2;
      continue;
    }
    // Fim da imagem: copia o resto.
    if (marker === EOI) { keep.push([i, bytes.length]); i = bytes.length; break; }
    // Início do scan: o dado codificado vem depois e não deve ser percorrido.
    if (marker === SOS) { keep.push([i, bytes.length]); i = bytes.length; break; }

    if (i + 3 >= bytes.length) return null;         // truncado
    const length = (bytes[i + 2] << 8) | bytes[i + 3];
    if (length < 2) return null;                    // comprimento inválido
    const segEnd = i + 2 + length;
    if (segEnd > bytes.length) return null;         // segmento estoura o arquivo

    const payloadStart = i + 4;
    const isExif = marker === APP1 && startsWithBytes(bytes, payloadStart, EXIF_SIG);
    const isXmp = marker === APP1 && isXmpSegment(bytes, payloadStart, segEnd);
    const isIptc = marker === APP13;

    if (isExif || isXmp || isIptc) {
      removed = true;                                // descarta o segmento
      if (isExif) orientation = readOrientation(bytes, payloadStart + EXIF_SIG.length, segEnd);
    } else {
      keep.push([i, segEnd]);
    }
    i = segEnd;
  }

  if (!removed) return null;                         // nada a fazer

  const parts = keep.map(([a, b]) => bytes.subarray(a, b));
  if (orientation !== 1) parts.splice(1, 0, orientationSegment(orientation)); // logo após o SOI
  const out = new Uint8Array(parts.reduce((acc, p) => acc + p.length, 0));
  let off = 0;
  for (const p of parts) { out.set(p, off); off += p.length; }

  // Conferência final: continua um JPEG válido nas pontas.
  if (!isJpeg(out)) return null;
  return out;
}

/**
 * Devolve um Blob sem metadados sensíveis. Em qualquer imprevisto — formato
 * diferente, estrutura inesperada, ambiente sem as APIs — devolve o arquivo
 * ORIGINAL, sem alteração.
 *
 * @param {File|Blob} file
 * @returns {Promise<File|Blob>}
 */
export async function stripImageMetadata(file) {
  try {
    if (!file || typeof file.arrayBuffer !== 'function') return file;
    const type = String(file.type || '').toLowerCase();
    if (type !== 'image/jpeg' && type !== 'image/jpg') return file;

    const bytes = new Uint8Array(await file.arrayBuffer());
    const cleaned = stripJpegMetadataBytes(bytes);
    if (!cleaned) return file;

    const blob = new Blob([cleaned], { type: file.type });
    // Preserva o nome quando a origem é um File (o caminho no Storage o usa).
    if (typeof File === 'function' && file instanceof File) {
      return new File([blob], file.name, {
        type: file.type,
        lastModified: file.lastModified,
      });
    }
    return blob;
  } catch {
    return file; // nunca bloqueia o upload
  }
}
