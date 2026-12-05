import { placeNameKey } from './karachi-map.js';
import { sourcedVenuePhoto } from './karachi-venue-photos.js';

const commons = 'https://commons.wikimedia.org/wiki/File:';
const ccBySa = (version) => `https://creativecommons.org/licenses/by-sa/${version}/`;

const archived = {
  lalQila: {
    src: '/karachi-photos/lal-qila.jpg', alt: 'Laal Qilla restaurant in Karachi in 2004',
    label: 'Archive photo · 2004', credit: 'S. Anwer S. Razvi (Zainubrazvi)',
    source: commons + 'Lal_Qila_Resturant_in_Karachi.JPG', license: 'CC BY 2.5',
    licenseUrl: 'https://creativecommons.org/licenses/by/2.5/',
  },
  pizzaHut: {
    src: '/karachi-photos/pizza-hut.jpg', alt: 'A Pizza Hut restaurant in Karachi in 2012',
    label: 'Brand archive photo · branch may differ', credit: 'Bashscript100',
    source: commons + 'A_Pizza_Hut_Restaurant_in_Karachi_Pakistan.jpg', license: 'CC BY-SA 4.0', licenseUrl: ccBySa('4.0'),
  },
  costa: {
    src: '/karachi-photos/costa-karachi.webp', alt: 'An archival photo of Costa Coffee in Karachi',
    label: 'Brand archive photo · branch may differ', credit: 'Sansonic',
    source: commons + 'Costa_karachi.JPG', license: 'CC BY-SA 3.0', licenseUrl: ccBySa('3.0'),
  },
};

const illustrative = {
  biryani: {
    src: '/karachi-photos/karachi-biryani.webp', alt: 'Karachi beef biryani',
    credit: 'Miansari66', source: commons + 'Karachi_Beef_Biryani.jpg', license: 'CC0 1.0',
    licenseUrl: 'https://creativecommons.org/publicdomain/zero/1.0/',
  },
  nihari: {
    src: '/karachi-photos/nihari.webp', alt: 'A bowl of nihari with garnishes',
    credit: 'Miansari66', source: commons + 'Nihari.JPG', license: 'Public domain',
    licenseUrl: 'https://commons.wikimedia.org/wiki/Template:PD-self',
  },
  burger: { src: '/karachi-photos/burger.jpg', alt: 'A burger with cheese and lettuce' },
  coffee: { src: '/karachi-photos/coffee.jpg', alt: 'A cup of coffee' },
  pizza: { src: '/dining/italian.jpg', alt: 'A freshly baked pizza' },
  noodles: { src: '/dining/asian.jpg', alt: 'A bowl of noodles' },
  steak: { src: '/dining/steak.jpg', alt: 'Grilled steak' },
  seafood: { src: '/dining/seafood.jpg', alt: 'Fresh fish on a plate' },
  regional: { src: '/dining/pakistani.jpg', alt: 'A South Asian meal with flatbread' },
  cafe: { src: '/dining/cafe.jpg', alt: 'A café interior' },
  dining: { src: '/dining/hero.jpg', alt: 'A restaurant dining room' },
};

function stock(kind) {
  return { ...illustrative[kind], label: 'Illustrative photo' };
}

function foodKind(name) {
  if (/\bbiryani\b/.test(name)) return 'biryani';
  if (/\bnihari\b/.test(name)) return 'nihari';
  if (/\b(pizza|pizzeria)\b/.test(name)) return 'pizza';
  if (/\b(burgers?|zinger|mcdonalds)\b/.test(name)) return 'burger';
  if (/\b(coffee|latte|espresso|cappuccino|chai)\b/.test(name)) return 'coffee';
  if (/\b(seafood|fish)\b/.test(name)) return 'seafood';
  if (/\b(steak|steakhouse)\b/.test(name)) return 'steak';
  if (/\b(noodles|chinese|japanese|asian|ramen)\b/.test(name)) return 'noodles';
  if (/\b(b b q|bbq|karahi|pakistani|desi|kebabs?|kababs?|south asian)\b/.test(name)) return 'regional';
  return null;
}

export function photoForPlace(place) {
  const name = placeNameKey(place.name);
  const sourced = sourcedVenuePhoto(place.id, name);
  if (sourced) return sourced;
  if (name === 'laal qilla' || name === 'lal qila' || name === 'lal qila restaurant') return archived.lalQila;
  if (/^pizza hut(?: |$)/.test(name)) return archived.pizzaHut;
  if (/^costa coffee(?: |$)/.test(name)) return archived.costa;
  return stock(foodKind(placeNameKey(`${name} ${place.cuisine ?? ''}`))
    ?? (place.category === 'cafe' ? 'cafe' : place.category === 'fast_food' ? 'burger' : 'dining'));
}

export function photoForOffer(offer, place) {
  const kind = foodKind(placeNameKey(offer.label ?? ''));
  return kind ? stock(kind) : photoForPlace(place);
}
