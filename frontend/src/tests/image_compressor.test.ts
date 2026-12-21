import { describe, expect, it } from 'bun:test';
import {
  calculateCropAndTargetSize,
  formatFileSize,
} from '../utils/image-compressor.js';

describe('Image Compressor Helpers', () => {
  it('crops landscape image to centered 1:1 square capped at 512px for avatar/storeLogo', () => {
    const res = calculateCropAndTargetSize(2000, 1000, 512, true);
    expect(res).toEqual({
      sx: 500,
      sy: 0,
      sw: 1000,
      sh: 1000,
      dw: 512,
      dh: 512,
    });
  });

  it('does not upscale small square images', () => {
    const res = calculateCropAndTargetSize(300, 300, 512, true);
    expect(res).toEqual({
      sx: 0,
      sy: 0,
      sw: 300,
      sh: 300,
      dw: 300,
      dh: 300,
    });
  });

  it('scales product image proportionally without cropping when longest side > 1200px', () => {
    const res = calculateCropAndTargetSize(2400, 1800, 1200, false);
    expect(res).toEqual({
      sx: 0,
      sy: 0,
      sw: 2400,
      sh: 1800,
      dw: 1200,
      dh: 900,
    });
  });

  it('formats byte sizes cleanly', () => {
    expect(formatFileSize(512)).toBe('512 B');
    expect(formatFileSize(92 * 1024)).toBe('92 KB');
    expect(formatFileSize(2.4 * 1024 * 1024)).toBe('2.4 MB');
  });
});
