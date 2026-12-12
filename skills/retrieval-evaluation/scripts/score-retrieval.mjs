function checkIds(ids) {
  if (!Array.isArray(ids) || !ids.every(x => (typeof x === 'string' && x.trim()) || Number.isSafeInteger(x))) {
    throw new TypeError('document IDs must be nonempty strings or safe integers');
  }
}

// P@k keeps k slots: duplicates occupy rank positions but earn no extra hit.
function score(gold, retrievedIds, k) {
 const top=retrievedIds.slice(0,k);
 if(gold.size===0)return {hits:0,precision:null,recall:null,reciprocalRank:null,unlabeled:true};
 const hits=new Set(top.filter(x=>gold.has(x))).size;
 const rank=top.findIndex(x=>gold.has(x));
 return {hits,precision:hits/k,recall:hits/gold.size,reciprocalRank:rank<0?0:1/(rank+1),unlabeled:false};
}
export function scoreRetrieval({ relevantIds, retrievedIds, k }) {
  if (!Number.isSafeInteger(k) || k < 1) throw new TypeError('positive integer k required');
  checkIds(relevantIds);
  checkIds(retrievedIds);
  return score(new Set(relevantIds), retrievedIds, k);
}
export function macroAverage(results, metric) {
 if(!['precision','recall','reciprocalRank'].includes(metric))throw new TypeError('unknown metric');
 const values=results.map(r=>r[metric]).filter(v=>v!==null);
 if(!values.every(v=>Number.isFinite(v)&&v>=0&&v<=1))throw new TypeError('invalid score');
 return {value:values.length?values.reduce((a,b)=>a+b,0)/values.length:null,observed:values.length,excluded:results.length-values.length};
}

function byId(items, label, key = 'id') {
  if (!Array.isArray(items)) throw new TypeError(label + ' must be an array');
  const index = new Map();
  for (const item of items) {
    const id = item?.[key];
    if (typeof id !== 'string' || !id.trim() || index.has(id)) throw new TypeError(label + ': invalid or duplicate ' + key);
    index.set(id, item);
  }
  return index;
}

export function evaluateRuns(input) {
  const { k, queries, runs } = input ?? {};
  if (!Number.isSafeInteger(k) || k < 1) throw new TypeError('positive integer k required');
  const dataset = byId(queries, 'queries');
  const versions = byId(runs, 'runs');
  if (!dataset.size || !versions.size) throw new TypeError('nonempty queries and runs required');
  const labels = new Map();
  for (const { id, relevantIds } of dataset.values()) {
    checkIds(relevantIds);
    labels.set(id, new Set(relevantIds));
  }
  const reports = [];
  for (const { id, results } of versions.values()) {
    const output = byId(results, id + ' results', 'queryId');
    for (const [queryId, row] of output) {
      if (!labels.has(queryId)) throw new TypeError(id + ': unknown query ' + queryId);
      checkIds(row.retrievedIds);
    }
    const rows = [];
    for (const [queryId, gold] of labels) {
      if (!output.has(queryId)) {
        rows.push({ queryId, status: 'missing', unlabeled: !gold.size, hits: null, precision: null, recall: null, reciprocalRank: null });
      } else {
        const scores = score(gold, output.get(queryId).retrievedIds, k);
        rows.push({ queryId, status: scores.unlabeled ? 'unlabeled' : 'scored', ...scores });
      }
    }
    const metrics = Object.fromEntries(['precision', 'recall', 'reciprocalRank'].map(key => [key, macroAverage(rows, key)]));
    reports.push({ id, complete: output.size === labels.size, rows, metrics });
  }
  const [baseline, ...candidates] = reports;
  const comparisons = candidates.map(candidate => {
    // Both arrays follow the frozen query order, even when runs omit or reorder answers.
    const regressions = [], rankRegressions = [], missing = [];
    let pairedQueries = 0, delta = 0, rankDelta = 0;
    for (const [index, row] of candidate.rows.entries()) {
      const prior = baseline.rows[index];
      if (row.status === 'missing') missing.push(row.queryId);
      if (prior.recall === null || row.recall === null) continue;
      pairedQueries++;
      delta += row.recall - prior.recall;
      rankDelta += row.reciprocalRank - prior.reciprocalRank;
      if (row.recall < prior.recall) regressions.push(row.queryId);
      if (row.reciprocalRank < prior.reciprocalRank) rankRegressions.push(row.queryId);
    }
    return { baseline: baseline.id, candidate: candidate.id, pairedQueries,
      recallDelta: pairedQueries ? delta / pairedQueries : null,
      reciprocalRankDelta: pairedQueries ? rankDelta / pairedQueries : null, regressions, rankRegressions, missing };
  });
  return { k, runs: reports, comparisons };
}
