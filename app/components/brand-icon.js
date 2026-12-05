import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { ImageResponse } from 'next/og';
import { brandCrops, brandImage, brandSurface, wordmarkImageSize } from '../../src/dealicious-brand.js';

export async function brandIcon(size) {
  const png = await readFile(join(process.cwd(), 'public', brandImage.slice(1)));
  const crop = brandCrops.mark;
  const scale = (size.height * 0.66) / crop.height;
  return new ImageResponse(
    <div style={{
      display: 'flex', width: '100%', height: '100%', justifyContent: 'center', alignItems: 'center',
      background: brandSurface, borderRadius: size.width * 0.23,
    }}>
      <div style={{ display: 'flex', position: 'relative', overflow: 'hidden', width: crop.width * scale, height: crop.height * scale }}>
        <img
          src={`data:image/png;base64,${png.toString('base64')}`}
          alt=""
          width={wordmarkImageSize.width * scale}
          height={wordmarkImageSize.height * scale}
          style={{ position: 'absolute', left: -crop.left * scale, top: -crop.top * scale }}
        />
      </div>
    </div>,
    size,
  );
}
