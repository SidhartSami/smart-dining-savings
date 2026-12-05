import { brandCrops, brandImage, brandName, wordmarkImageSize } from '../../src/dealicious-brand.js';

export default function BrandLogo({ variant = 'wordmark', decorative = false }) {
  const crop = brandCrops[variant];
  return (
    <span className={`brand-graphic brand-graphic--${variant}`} style={{ aspectRatio: `${crop.width} / ${crop.height}` }}>
      <img
        src={brandImage}
        alt={decorative ? '' : brandName}
        width={wordmarkImageSize.width}
        height={wordmarkImageSize.height}
        style={{
          width: `${100 * wordmarkImageSize.width / crop.width}%`,
          left: `${-100 * crop.left / crop.width}%`,
          top: `${-100 * crop.top / crop.height}%`,
        }}
      />
    </span>
  );
}
