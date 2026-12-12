export function npv(cashFlows, rate) {
 if(!Array.isArray(cashFlows)||cashFlows.length===0||!cashFlows.every(Number.isFinite)||!Number.isFinite(rate)||rate<=-1) throw new TypeError('finite t0/end-of-period cash flows and rate > -1 required');
 const result=cashFlows.reduce((total,flow,t)=>total+flow/(1+rate)**t,0);
 if(!Number.isFinite(result)) throw new RangeError('NPV overflow');
 return result;
}
// Sequence is an explicit ordered business timeline; amounts are integer minor units.
export function cashTimeline(openingMinor, events, reserveMinor = 0) {
  if (!Number.isSafeInteger(openingMinor) || !Array.isArray(events)) throw new TypeError('integer opening balance and ordered events required');
  if (!Number.isSafeInteger(reserveMinor) || reserveMinor < 0) throw new TypeError('reserveMinor must be a nonnegative integer');
  let balance = openingMinor;
  let minimum = balance;
  let firstShortfall = null;
  function checkReserve(index, at) {
    if (balance >= reserveMinor) return;
    const shortfallMinor = reserveMinor - balance;
    if (!Number.isSafeInteger(shortfallMinor)) throw new RangeError('shortfall exceeds exact integer range');
    firstShortfall ??= { index, at, shortfallMinor };
  }
  checkReserve(-1, 'opening');
  const timeline = events.map((event, index) => {
    if (typeof event?.at !== 'string' || !event.at.trim() || !Number.isSafeInteger(event.amountMinor)) {
      throw new TypeError('event requires label and integer amountMinor');
    }
    balance += event.amountMinor;
    if (!Number.isSafeInteger(balance)) throw new RangeError('balance exceeds exact integer range');
    minimum = Math.min(minimum, balance);
    checkReserve(index, event.at);
    return { ...event, balanceMinor: balance };
  });
  return { timeline, closingMinor: balance, minimumMinor: minimum, firstShortfall };
}

export function compareScenarios(input) {
  const { currency, openingMinor, reserveMinor, scenarios } = input ?? {};
  if (typeof currency !== 'string' || !currency.trim()) throw new TypeError('currency required');
  if (reserveMinor === undefined) throw new TypeError('declare reserveMinor (0 for no reserve)');
  if (!Array.isArray(scenarios) || !scenarios.length) throw new TypeError('scenarios required');
  const ids = new Set();
  const results = scenarios.map((scenario, index) => {
    const { id, events } = scenario ?? {};
    if (typeof id !== 'string' || !id.trim() || ids.has(id)) throw new TypeError('invalid or duplicate scenario id at ' + index);
    ids.add(id);
    if (!Array.isArray(events)) throw new TypeError(id + ': events required');
    for (const field of ['openingMinor', 'reserveMinor']) {
      if (Object.hasOwn(scenario, field)) throw new TypeError(id + ': ' + field + ' belongs at the top level');
    }
    if (scenario.currency !== undefined && scenario.currency !== currency) throw new TypeError(id + ': currency mismatch');
    let previous = '';
    for (const [position, event] of events.entries()) {
      if (event?.currency !== undefined && event.currency !== currency) throw new TypeError(id + ': event currency mismatch');
      const at = event?.at;
      if (typeof at !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(at) || !Number.isFinite(Date.parse(at)) ||
          new Date(at).toISOString().slice(0, 10) !== at || at < previous) {
        throw new TypeError(id + ': invalid or out-of-order date at events[' + position + ']');
      }
      previous = at;
    }
    const result = cashTimeline(openingMinor, events, reserveMinor);
    return { id, ...result, requiredTopUpMinor: Math.max(0, reserveMinor - result.minimumMinor) };
  });
  return { currency, openingMinor, reserveMinor, scenarios: results };
}
