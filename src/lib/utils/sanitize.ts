import sanitizeHtml from 'sanitize-html';

const ALLOWED_TAGS = ['p', 'br', 'strong', 'b', 'em', 'i', 'ul', 'ol', 'li', 'a'];

/**
 * Làm sạch HTML từ Rich Text Editor để chống XSS 100%.
 * Chỉ cho phép: Bold, Italic, Bullet List, Numbered List, Paragraph, Line Break và Hyperlink HTTPS.
 */
export function sanitizeRichTextHtml(dirtyHtml: string): string {
  if (!dirtyHtml) return '';

  return sanitizeHtml(dirtyHtml, {
    allowedTags: ALLOWED_TAGS,
    allowedAttributes: {
      a: ['href', 'target', 'rel'],
    },
    allowedSchemes: ['https'],
    allowedSchemesByTag: {
      a: ['https'],
    },
    allowProtocolRelative: false,
    disallowedTagsMode: 'discard',
    transformTags: {
      b: 'strong',
      i: 'em',
      a: (_tagName, attribs) => {
        const rawHref = (attribs.href ?? '').trim();
        let safeHref = '';
        try {
          const parsed = new URL(rawHref);
          if (parsed.protocol === 'https:') {
            safeHref = parsed.toString();
          }
        } catch {
          safeHref = '';
        }

        if (!safeHref) {
          const emptyAttribs: Record<string, string> = {};
          return {
            tagName: 'span',
            attribs: emptyAttribs,
          };
        }

        return {
          tagName: 'a',
          attribs: {
            href: safeHref,
            target: '_blank',
            rel: 'noopener noreferrer',
          },
        };
      },
    },
  }).trim();
}

export function stripHtmlToPlainText(html: string): string {
  if (!html) return '';
  const cleaned = sanitizeHtml(html, {
    allowedTags: [],
    allowedAttributes: {},
  });
  return cleaned.replace(/\s+/g, ' ').trim();
}

export function isValidHttpsUrl(rawUrl: string): boolean {
  try {
    const parsed = new URL(rawUrl.trim());
    return parsed.protocol === 'https:' && Boolean(parsed.hostname) && parsed.hostname.includes('.');
  } catch {
    return false;
  }
}

export const MAX_IMAGE_SIZE_BYTES = 500 * 1024; // 500KB (512,000 bytes)
export const ALLOWED_IMAGE_MIMES = ['image/webp', 'image/jpeg', 'image/png'] as const;

export type AllowedImageMime = (typeof ALLOWED_IMAGE_MIMES)[number];

/**
 * Kiểm tra chữ ký byte thực tế (Magic Bytes) + kích thước <= 500KB phía Server
 * để ngăn chặn tải lên file giả mạo phần mở rộng / MIME type nguy hiểm (SVG, HTML, EXE...).
 */
export function verifySafeImageBuffer(
  bytes: Uint8Array,
  declaredMime?: string
): { valid: boolean; detectedMime?: AllowedImageMime; error?: string } {
  if (!bytes || bytes.byteLength === 0) {
    return { valid: false, error: 'Tệp ảnh trống.' };
  }

  if (bytes.byteLength > MAX_IMAGE_SIZE_BYTES) {
    return {
      valid: false,
      error: `Dung lượng ảnh vượt quá giới hạn 500KB (${Math.round(bytes.byteLength / 1024)}KB).`,
    };
  }

  if (bytes.byteLength < 12) {
    return { valid: false, error: 'Định dạng tệp ảnh không hợp lệ.' };
  }

  let detectedMime: AllowedImageMime | undefined;

  // WebP: "RIFF" (52 49 46 46) ... "WEBP" (57 45 42 50 at offset 8..11)
  if (
    bytes[0] === 0x52 &&
    bytes[1] === 0x49 &&
    bytes[2] === 0x46 &&
    bytes[3] === 0x46 &&
    bytes[8] === 0x57 &&
    bytes[9] === 0x45 &&
    bytes[10] === 0x42 &&
    bytes[11] === 0x50
  ) {
    detectedMime = 'image/webp';
  }
  // PNG: 89 50 4E 47 0D 0A 1A 0A
  else if (
    bytes[0] === 0x89 &&
    bytes[1] === 0x50 &&
    bytes[2] === 0x4e &&
    bytes[3] === 0x47 &&
    bytes[4] === 0x0d &&
    bytes[5] === 0x0a &&
    bytes[6] === 0x1a &&
    bytes[7] === 0x0a
  ) {
    detectedMime = 'image/png';
  }
  // JPEG: FF D8 FF
  else if (bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) {
    detectedMime = 'image/jpeg';
  }

  if (!detectedMime) {
    return {
      valid: false,
      error: 'Chỉ cho phép tải lên ảnh định dạng WebP, JPEG hoặc PNG hợp lệ.',
    };
  }

  if (declaredMime && declaredMime !== detectedMime) {
    return {
      valid: false,
      error: 'Loại MIME khai báo không khớp với nội dung thực tế của tệp ảnh.',
    };
  }

  return { valid: true, detectedMime };
}
