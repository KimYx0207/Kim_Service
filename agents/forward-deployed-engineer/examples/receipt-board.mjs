/**
 * Teaching example only. Project an assigned list into a read-only receipt board.
 * A revision is the source system's sequence within one site and receipt.
 * @param {string} site
 * @param {string[]} expectedIds
 * @param {{site:string, id:string, revision:number, status:string}[]} events
 */
export function receiptBoard(site, expectedIds, events) {
  const validKey = value => typeof value === 'string' && value.length > 0 && value.trim() === value;
  if (!validKey(site)) throw new TypeError('Missing site');
  if (!Array.isArray(expectedIds) || !expectedIds.every(validKey) || new Set(expectedIds).size !== expectedIds.length) {
    throw new TypeError('Expected unique receipt assignments');
  }
  if (!Array.isArray(events)) throw new TypeError('Expected an event list');
  const assigned = new Map(expectedIds.map(id => [id, { versions: new Map(), latest: 0, held: false }]));
  let outsideSite = 0;
  let unassigned = 0;
  let repeats = 0;

  for (const event of events) {
    if (!validKey(event?.site) || !validKey(event.id)) throw new TypeError('Missing event identity');
    if (event.site !== site) {
      outsideSite++;
      continue;
    }
    const row = assigned.get(event.id);
    if (!row) {
      unassigned++;
      continue;
    }
    const { revision, status } = event;
    if (!Number.isSafeInteger(revision) || revision < 1 || !['received', 'withdrawn'].includes(status)) {
      row.held = true;
      continue;
    }
    let states = row.versions.get(revision);
    if (!states) {
      states = new Set();
      row.versions.set(revision, states);
    }
    if (states.has(status)) repeats++;
    states.add(status);
    // A later message cannot resolve a contradictory source record on its own.
    if (states.size > 1) row.held = true;
    row.latest = Math.max(row.latest, revision);
  }

  const rows = Array.from(assigned, ([id, row]) => {
    if (row.held) return { id, status: 'needs_review' };
    if (!row.latest) return { id, status: 'missing' };
    return { id, status: row.versions.get(row.latest).values().next().value, revision: row.latest };
  });
  return { rows, repeats, outsideSite, unassigned };
}
