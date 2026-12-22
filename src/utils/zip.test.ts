import { describe, expect, it } from 'vitest';
import { crc32, createStoredZip } from './zip';

describe('utils/zip', () => {
  it('computes standard CRC32 checksums', () => {
    const encoder = new TextEncoder();
    expect(crc32(encoder.encode('123456789'))).toBe(0xcbf43926);
    expect(crc32(new Uint8Array())).toBe(0x00000000);
  });

  it('builds a valid multi-file uncompressed PKZIP archive with UTF-8 flag and byte lengths', () => {
    const contentA = '\uFEFFcol\r\n"héllo — world"\r\n';
    const contentB = 'id,value\r\n1,42\r\n';
    const zip = createStoredZip(
      [
        { filename: 'pain-check-ins.csv', content: contentA },
        { filename: 'summary.csv', content: contentB },
      ],
      new Date(2026, 11, 22, 12, 0, 0),
    );

    const view = new DataView(zip.buffer, zip.byteOffset, zip.byteLength);
    // Local file header signature
    expect(view.getUint32(0, true)).toBe(0x04034b50);
    // UTF-8 flag set
    expect(view.getUint16(6, true) & 0x0800).toBe(0x0800);
    // Method = stored (0)
    expect(view.getUint16(8, true)).toBe(0);

    const encoder = new TextEncoder();
    const expectedLenA = encoder.encode(contentA).length;
    expect(view.getUint32(18, true)).toBe(expectedLenA);
    expect(view.getUint32(22, true)).toBe(expectedLenA);
    expect(view.getUint32(14, true)).toBe(crc32(encoder.encode(contentA)));

    // End of central directory signature at end - 22
    const eocdOffset = zip.length - 22;
    expect(view.getUint32(eocdOffset, true)).toBe(0x06054b50);
    expect(view.getUint16(eocdOffset + 8, true)).toBe(2);
    expect(view.getUint16(eocdOffset + 10, true)).toBe(2);
  });
});
