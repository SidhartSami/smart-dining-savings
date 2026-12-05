function photo(file, alt, label, credit, source) {
  return { src: `/karachi-photos/venues/${file}.webp`, alt, label, credit, source };
}

// Match a confirmed branch first. Brand photos can be shared by the chain’s other locations.
const branchPhotos = new Map([
  ['peekaboo/branch-22561', photo('bam-bou-smchs', 'Bam-Bou storefront in SMCHS, Karachi', 'Branch photo',
    'MenuPoint', 'https://menupoint.pk/sindhi-muslim-restaurants/')],
  ['peekaboo/branch-1060', photo('charcoal-bbq', 'Charcoal BBQ n Grill’s seaside deck', 'Branch photo',
    'Explore Restaurant', 'https://explorerestaurant.com/restaurant/charcoal-bbq-n-grill-restaurant')],
  ['peekaboo/branch-108', photo('gloria-jeans-smchs', 'Gloria Jean’s Coffees at Malik Height', 'Branch photo',
    'Mindtrip', 'https://mindtrip.ai/restaurant/karachi-sindh/gloria-jeans-coffees-smchs/re-UPa2alsX')],
  ['node/12553492254', photo('ihop-tipu-sultan', 'IHOP Tipu Sultan storefront', 'Branch photo',
    'Trendinginsocial', 'https://www.trendinginsocial.com/ihop-tipu-sultan-road-karachi/')],
  ['peekaboo/branch-33', photo('kababjees-do-darya', 'Kababjees seaside dining terrace at Do Darya', 'Branch photo',
    'Citysearch.pk', 'https://www.citysearch.pk/kebabjees-do-darya-karachi')],
  ['peekaboo/branch-1567', photo('new-york-coffee', 'New York Coffee storefront in SMCHS', 'Branch photo',
    'Citysearch.pk', 'https://www.citysearch.pk/newyorkcoffee-karachi')],
  ['peekaboo/branch-16441', photo('optp-tipu-sultan', 'OPTP Tipu Sultan storefront', 'Branch photo',
    'Nokta.pk', 'https://nokta.pk/shop/optp---tipu-sultan')],
  ['peekaboo/branch-576', photo('sajjad-do-darya', 'Sajjad Restaurant’s oceanfront dining at Do Darya', 'Branch photo',
    'Sajjad Restaurant', 'https://sajjadrestaurant.com/karachi')],
]);

const brandPhotos = new Map([
  ['baskin robbins', photo('baskin-robbins', 'Baskin-Robbins storefront in Karachi', 'Brand photo · branch may differ',
    'Send Gifts to Pakistan', 'https://sendgiftstopakistan.ca/collections/from-baskin-robbins-karachi')],
  ['burger oclock', photo('burger-o-clock', 'Burger O’Clock restaurant storefront', 'Brand photo · branch may differ',
    'Markaz.pk', 'https://markaz.pk/franchise/burger-oclock-179212620')],
  ['california pizza', photo('california-pizza', 'A pair of pizzas from California Pizza', 'Menu photo',
    'California Pizza on foodpanda', 'https://www.foodpanda.pk/restaurant/s1id/california-pizza-bahadurabad')],
  ['chop chop wok', photo('chop-chop-wok', 'Chop Chop Wok rice and noodle bar storefront', 'Brand photo · branch may differ',
    'MenuPoint', 'https://menupoint.pk/best-thai-restaurants-in-karachi/')],
  ['dunkin', photo('dunkin', 'Dunkin’ storefront in Karachi', 'Brand photo · branch may differ',
    'Tripadvisor contributor', 'https://www.tripadvisor.com/Restaurant_Review-g295414-d6116348-Reviews-Dunkin_Donuts-Karachi_Sindh_Province.html')],
  ['ginsoy', photo('ginsoy', 'Beef chilli dry from Ginsoy', 'Menu photo',
    'Ginsoy', 'https://ginsoy.com/')],
  ['greeno juice bars', photo('greeno', 'GreenO Juice Bar storefront', 'Brand photo · branch may differ',
    'Markaz.pk', 'https://markaz.pk/franchise/greeno-685602037')],
  ['hobnob bakery', photo('hobnob', 'Pastries from Hobnob', 'Menu photo',
    'Hobnob', 'https://cakes.hobnob.pk/')],
  ['kababjees bakers', photo('kababjees-bakers', 'Kababjees Bakers & Mart at Defence View', 'Brand photo · branch may differ',
    'Nokta.pk', 'https://www.nokta.pk/shop/kababjees-bakers--mart---defence-view')],
  ['kfc', photo('kfc', 'KFC storefront in North Nazimabad, Karachi', 'Brand photo · branch may differ',
    'Nokta.pk', 'https://www.nokta.pk/shop/kfc-block-a-north-nazimabad-town')],
  ['nandos', photo('nandos', 'Nando’s restaurant exterior', 'Brand photo · branch may differ',
    'Tohfay', 'https://www.tohfay.com/nando-s-dinner-gift-voucher-p-2557.html')],
  ['od', photo('od', 'Assorted doughnuts from OD Pakistan', 'Menu photo',
    'OD Pakistan', 'https://odpakistan.com/')],
  ['pie in the sky', photo('pie-in-the-sky', 'Pie in the Sky bakery storefront', 'Brand photo · branch may differ',
    'Explore Restaurant', 'https://explorerestaurant.com/restaurant/pie-in-the-sky')],
  ['the croissant guy', photo('the-croissant-guy', 'The Croissant Guy bakery storefront', 'Brand photo · branch may differ',
    'The Croissant Guy', 'https://croissantguy.com/')],
  ['xanders', photo('xanders', 'Xander’s restaurant entrance in Karachi', 'Brand photo · branch may differ',
    'Aurora / Dawn', 'https://aurora.dawn.com/news/1143012')],
]);

export function sourcedVenuePhoto(placeId, normalizedName) {
  return branchPhotos.get(placeId) ?? brandPhotos.get(normalizedName);
}
