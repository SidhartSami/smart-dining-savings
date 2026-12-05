"""Extract a licensed Karachi dining snapshot from a Geofabrik Pakistan PBF."""

import argparse
import json
from pathlib import Path

import osmium

BOX = (24.75, 66.88, 25.09, 67.38)
CATEGORIES = {"restaurant", "fast_food", "cafe"}


class KarachiDining(osmium.SimpleHandler):
    def __init__(self):
        super().__init__()
        self.places = []

    def node(self, node):
        if node.location.valid():
            self.add(node, node.location.lat, node.location.lon, "node")

    def way(self, way):
        if way.tags.get("amenity") not in CATEGORIES:
            return
        points = [(node.lat, node.lon) for node in way.nodes if node.location.valid()]
        if points:
            latitudes, longitudes = zip(*points)
            self.add(way, (min(latitudes) + max(latitudes)) / 2,
                     (min(longitudes) + max(longitudes)) / 2, "way")

    def add(self, item, lat, lon, kind):
        south, west, north, east = BOX
        if not (south <= lat <= north and west <= lon <= east):
            return
        tags = item.tags
        name = (tags.get("name:en") or tags.get("name") or "").strip()
        category = tags.get("amenity")
        if not name or category not in CATEGORIES:
            return
        self.places.append({
            "id": f"{kind}/{item.id}",
            "name": name,
            "category": category,
            "lat": round(lat, 6),
            "lon": round(lon, 6),
            **{key: value for key, value in {
                "cuisine": tags.get("cuisine"),
                "area": tags.get("addr:suburb") or tags.get("addr:district")
                        or tags.get("addr:neighbourhood"),
                "address": ", ".join(filter(None, [
                    tags.get("addr:housenumber"), tags.get("addr:street"),
                ])),
                "hours": tags.get("opening_hours"),
            }.items() if value},
        })


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("pbf")
    parser.add_argument("snapshot_date", help="Date of the source extract (YYYY-MM-DD)")
    parser.add_argument("--output", default="data/karachi/places.json")
    args = parser.parse_args()
    dining = KarachiDining()
    dining.apply_file(args.pbf, locations=True)
    places = sorted(dining.places, key=lambda place: (place["name"].casefold(), place["id"]))
    if not places:
        parser.error("No named food venues were found in the Karachi bounding box.")
    output = Path(args.output)
    output.parent.mkdir(parents=True, exist_ok=True)
    header = {"source": "OpenStreetMap contributors via Geofabrik", "license": "ODbL-1.0",
              "snapshot": args.snapshot_date, "bounds": BOX}
    with output.open("w", encoding="utf-8", newline="\n") as destination:
        destination.write("{\n")
        for key, value in header.items():
            destination.write(f'  "{key}": {json.dumps(value)},\n')
        destination.write('  "places": [\n')
        destination.write(",\n".join(f"    {json.dumps(place, ensure_ascii=False)}" for place in places))
        destination.write("\n  ]\n}\n")
    print(f"Wrote {len(places)} named places to {output}.")


if __name__ == "__main__":
    main()
