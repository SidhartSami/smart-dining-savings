'use client';

import { ImageIcon } from 'lucide-react';
import Image from 'next/image';
import './venue-photo.css';

export function VenuePhoto({ photo, className = '', decorative = false, sizes }) {
  return (
    <span className={`venue-photo ${className}`}>
      <ImageIcon size={18} aria-hidden="true" />
      <Image src={photo.src} alt={decorative ? '' : photo.alt} fill sizes={sizes} onError={(event) => { event.currentTarget.hidden = true; }} />
    </span>
  );
}

export function PhotoCredit({ photo }) {
  return (
    <span className="venue-photo-credit">
      {photo.label}
      {photo.source && <> · <a href={photo.source} target="_blank" rel="noreferrer">{photo.credit}</a></>}
      {photo.licenseUrl && <> · <a href={photo.licenseUrl} target="_blank" rel="noreferrer">{photo.license}</a></>}
    </span>
  );
}
