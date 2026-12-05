# Karachi dining data

`places.json` is a derived database from **OpenStreetMap contributors**, distributed under the [Open Database License 1.0](https://opendatacommons.org/licenses/odbl/1-0/). The [OpenStreetMap copyright page](https://www.openstreetmap.org/copyright) explains attribution and reuse. The original [Geofabrik Pakistan extract](https://download.geofabrik.de/asia/pakistan.html) was current through 2026-12-04 at 21:21 UTC. The import keeps named restaurant, café, and fast-food nodes and ways in the documented Karachi bounding box. Locations and metadata reflect that snapshot.

To regenerate the extract, install [PyOsmium](https://osmcode.org/pyosmium/) and run this command with a downloaded Pakistan PBF and its snapshot date in Karachi time.

```sh
python scripts/import-karachi-osm.py pakistan-latest.osm.pbf YYYY-MM-DD
```

Merchant locations and bank/Peekaboo card terms are joined cleanly in `src/map-catalog.js` (canonical card IDs are mapped via `src/peekaboo-catalog.js`, and nearby same-name OSM duplicates are merged).

## Peekaboo Guru Karachi pipeline

Run these scripts sequentially to refresh the Karachi Peekaboo dataset in `data/karachi/`:

```sh
node scripts/peekaboo/scrape-meta.mjs
node scripts/peekaboo/scrape-cards.mjs
node scripts/peekaboo/scrape-deals.mjs
node scripts/peekaboo/scrape-entities.mjs
node scripts/peekaboo/scrape-branches.mjs
node scripts/peekaboo/normalize.mjs
```

Curated reference sources:
- [Peekaboo Guru Karachi](https://peekaboo.guru/karachi)
- [BankIslami November 2026 newsletter](https://bankislami.com.pk/wp-content/uploads/2026/11/Discount-Newsletter-November-20-Nov-26.pdf#page=4)
- [Mizaaj’s published card offers](https://mizaajrestaurant.com/)
- [Mizaaj location](https://www.insidekarachi.com/listing/mizaaj-restaurant)
- [Ooko Pizza’s Shah Faisal Colony location](https://www.cybo.com/PK/lyari/pizza)
