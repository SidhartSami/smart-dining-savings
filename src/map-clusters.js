export function groupMapRows(rows, project, cellSize, activeId) {
  const cells = new Map();
  for (const row of rows) {
    const { place, offers } = row;
    const { x, y } = project(place);
    const key = place.id === activeId
      ? 'active'
      : `${Math.floor(x / cellSize)}:${Math.floor(y / cellSize)}`;
    let cell = cells.get(key);
    if (!cell) {
      cell = { rows: [], latSum: 0, lonSum: 0, hasOffer: false };
      cells.set(key, cell);
    }
    cell.rows.push(row);
    cell.latSum += place.lat;
    cell.lonSum += place.lon;
    cell.hasOffer ||= offers.length > 0;
  }
  return [...cells].map(([key, { rows: members, latSum, lonSum, hasOffer }]) => ({
    key, rows: members, lat: latSum / members.length, lon: lonSum / members.length, hasOffer,
  }));
}
