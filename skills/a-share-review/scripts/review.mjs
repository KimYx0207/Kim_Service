const dimensions = ['date', 'subject', 'metric', 'basis'];

function validNumber(value) {
  return Number.isFinite(value) && Math.abs(value) <= Number.MAX_SAFE_INTEGER;
}

function text(row, field, location) {
  const value = row?.[field];
  if (typeof value !== 'string' || !value.trim()) throw new Error(location + '.' + field + ' 需要非空文本');
  return value.trim();
}

function identity(row, location) {
  const result = Object.fromEntries(dimensions.map(key => [key, text(row, key, location)]));
  const { date } = result;
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || !Number.isFinite(Date.parse(date)) ||
      new Date(date).toISOString().slice(0, 10) !== date) throw new Error(location + '.date 日期无效');
  return result;
}

// Compare the decimal representations in a shared unit, without rounding a difference at the threshold.
function withinTolerance(values, tolerance) {
  const parts = [...values, tolerance].map(value => {
    const [digits, exponent = '0'] = String(value).split('e');
    const offset = (digits.split('.')[1] ?? '').length;
    return { number: BigInt(digits.replace('.', '')), power: Number(exponent) - offset };
  });
  const unit = parts.reduce((min, part) => Math.min(min, part.power), 0);
  const scaled = parts.map(part => part.number * 10n ** BigInt(part.power - unit));
  const limit = scaled.pop();
  let low = scaled[0], high = low;
  for (const n of scaled) {
    if (n < low) low = n;
    if (n > high) high = n;
  }
  return high - low <= limit;
}

export function review(input) {
  if (!Array.isArray(input?.records) || !input.records.length) throw new Error('records 需要至少一条分析记录');
  const seen = new Set();
  return input.records.map((item, index) => {
    const at = 'records[' + index + ']';
    const base = identity(item, at);
    const id = JSON.stringify(base);
    if (seen.has(id)) throw new Error(at + ' 与已有记录重复');
    seen.add(id);
    const { tolerance } = item;
    if (!validNumber(tolerance) || tolerance < 0) throw new Error(at + '.tolerance 需要非负数且不能超过安全整数上限');
    if (!Array.isArray(item.observations)) throw new Error(at + '.observations 需要数组');
    const observations = item.observations.map((entry, i) => {
      const field = at + '.observations[' + i + ']';
      const meta = identity(entry, field);
      const source = text(entry, 'source', field);
      const { value } = entry;
      if (value !== null && !validNumber(value)) throw new Error(field + '.value 需要安全范围内的数值或 null');
      return { ...meta, source, value };
    });
    const reasons = [];
    const providers = new Set(observations.map(o => o.source.normalize('NFKC').toLowerCase().replace(/\s+/gu, '')));
    if (providers.size < 2) reasons.push('独立来源不足两家');
    if (providers.size !== observations.length) reasons.push('来源重复');
    if (observations.some(o => dimensions.some(k => o[k] !== base[k]))) reasons.push('日期、对象、指标或口径不一致');
    const values = observations.map(o => o.value);
    if (values.includes(null)) reasons.push('缺少观测值');
    else if (values.length > 1 && !withinTolerance(values, tolerance)) reasons.push('数值分歧超出容差');
    const analysis = Object.fromEntries(['support', 'counter', 'condition', 'unknown'].map(key => [key, text(item, key, at)]));
    return { ...base, observations, tolerance, reasons, verified: !reasons.length, ...analysis };
  }).sort((a, b) => b.date.localeCompare(a.date));
}
