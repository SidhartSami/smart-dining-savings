const cards = [
  ['crescent-platinum', 'Crescent Bank', 'Platinum Credit'],
  ['summit-signature', 'Summit Bank', 'Signature Debit'],
  ['harbor-gold', 'Harbor Bank', 'Gold Credit'],
];

const restaurants = [
  ['olive-table', 'Olive Table', 'Lahore', 'Gulberg', 'Italian', 'Wood-fired pizza, handmade pasta and slow dinners under warm lights.', 3200, 500, 'italian'],
  ['saffron-courtyard', 'Saffron Courtyard', 'Lahore', 'DHA', 'Pakistani', 'Charcoal kebabs, fragrant rice and generous plates made for sharing.', 2500, 0, 'pakistani'],
  ['ember-grill', 'Ember Grill', 'Lahore', 'Gulberg', 'Steakhouse', 'Open-fire cooking with bold sides and a menu built around the grill.', 4800, 500, 'steak'],
  ['basil-lime', 'Basil & Lime', 'Lahore', 'Model Town', 'Asian', 'Bright herbs, crisp vegetables and noodle bowls with a little heat.', 2200, 0, 'asian'],
  ['copper-cup', 'Copper Cup', 'Lahore', 'Gulberg', 'Café', 'A neighborhood spot for good coffee, brunch and something sweet.', 1700, 0, 'cafe'],
  ['coast-kitchen', 'Coast Kitchen', 'Karachi', 'Clifton', 'Seafood', 'Fresh coastal flavors, citrus and chargrilled seafood.', 3900, 500, 'seafood'],
];

const offers = [
  ['olive-platinum', 'olive-table', 'crescent-platinum', 3000, 500, 2000],
  ['olive-signature', 'olive-table', 'summit-signature', 2000, 1500, 2500],
  ['saffron-platinum', 'saffron-courtyard', 'crescent-platinum', 2500, 1500, 1500],
  ['ember-signature', 'ember-grill', 'summit-signature', 3500, 2200, 3000],
  ['basil-gold', 'basil-lime', 'harbor-gold', 2000, null, 1200],
  ['copper-platinum', 'copper-cup', 'crescent-platinum', 1500, 800, 1000],
  ['coast-signature', 'coast-kitchen', 'summit-signature', 2500, 2500, 3000],
];

export async function seedDemo(db) {
  for (const card of cards) {
    await db.query('INSERT INTO card_products (id, bank, name) VALUES ($1, $2, $3) ON CONFLICT DO NOTHING', card);
  }
  for (const [id, name, city, area, cuisine, description, price, service, image] of restaurants) {
    await db.query(
      `INSERT INTO restaurants (id, name, city, area, cuisine, description, price, service_bps, image, status, demo)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,'published',true) ON CONFLICT DO NOTHING`,
      [id, name, city, area, cuisine, description, price * 100, service, image],
    );
  }
  for (const [id, restaurant, card, rate, cap, minimum] of offers) {
    await db.query(
      `INSERT INTO offers (id, restaurant_id, card_id, discount_bps, cap, minimum_spend, starts_on,
          ends_on, weekdays, terms, status, verified_at)
       VALUES ($1,$2,$3,$4,$5,$6,CURRENT_DATE - 30,CURRENT_DATE + 365,
          ARRAY[0,1,2,3,4,5,6],'Dine-in only. One card offer per bill.','published',now())
       ON CONFLICT DO NOTHING`,
      [id, restaurant, card, rate, cap === null ? null : cap * 100, minimum * 100],
    );
  }
}
