import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';

function loadPolicy() {
  const value = JSON.parse(fs.readFileSync(new URL('../policy.json', import.meta.url), 'utf8'));
  for (const key of ['maxEventBytes','maxConfigBytes','maxArtifacts','maxArtifactBytes','maxTotalArtifactBytes','maxPathChars','readTimeoutMs']) check(Number.isSafeInteger(value[key]) && value[key] > 0, 'invalid_policy');
  check(Array.isArray(value.supportedTools) && value.supportedTools.every(tool => typeof tool === 'string' && tool.trim()), 'invalid_policy');
  return value;
}
const check = (condition, code) => { if (!condition) { const e = new Error(code); e.code = code; throw e; } };
const canonical = value => Array.isArray(value) ? '['+value.map(canonical).join(',')+']' : value && typeof value==='object' ? '{'+Object.keys(value).sort().map(key=>JSON.stringify(key)+':'+canonical(value[key])).join(',')+'}' : JSON.stringify(value);
const hash = value => crypto.createHash('sha256').update(Buffer.isBuffer(value) ? value : canonical(value)).digest('hex');
function regularBytes(file, maximum, before = fs.lstatSync(file, { bigint:true })) {
  check(before.isFile() && !before.isSymbolicLink(), 'not_regular_file');
  check(before.nlink === 1n, 'hardlink_refused');
  check(before.size <= maximum, 'file_size_limit');
  const fd = fs.openSync(file, fs.constants.O_RDONLY | (fs.constants.O_NOFOLLOW ?? 0));
  try {
    const current = fs.fstatSync(fd, { bigint:true });
    check(current.isFile() && current.nlink === 1n && current.size <= maximum && current.dev === before.dev && current.ino === before.ino, 'file_changed_during_read');
    const bytes = fs.readFileSync(fd);
    check(bytes.length <= maximum, 'file_size_limit');
    const after = fs.fstatSync(fd, { bigint:true });
    check(after.size === current.size && after.mtimeNs === current.mtimeNs, 'file_changed_during_read');
    return bytes;
  } finally { fs.closeSync(fd); }
}
function parts(relative, policy) {
  check(typeof relative === 'string' && relative.length > 0 && relative.length <= policy.maxPathChars, 'invalid_relative_path');
  check(!/[\\:\x00-\x1f]/u.test(relative) && !path.isAbsolute(relative), 'invalid_relative_path');
  const segments = relative.split('/');
  check(segments.every(part => part && part !== '.' && part !== '..'), 'invalid_relative_path');
  return segments;
}
function resolveWithin(root, segments, mode, receiptDirectory) {
  let current = root, stat;
  for (const [index, segment] of segments.entries()) {
    current = path.join(current, segment);
    if (mode === 'create' && !fs.existsSync(current)) fs.mkdirSync(current, { mode: 0o700 });
    stat = fs.lstatSync(current, { bigint:true, throwIfNoEntry:false });
    if (!stat && mode === 'probe') return null;
    check(stat, 'artifact_missing');
    check(!stat.isSymbolicLink(), 'symlink_refused');
    if (index < segments.length - 1 || mode !== 'artifact') check(stat.isDirectory(), 'not_directory');
    // Case-insensitive volumes can expose the same directory under a different spelling.
    if (receiptDirectory) check(stat.dev !== receiptDirectory.dev || stat.ino !== receiptDirectory.ino, 'receipt_artifact_overlap');
  }
  return { file:current, stat };
}
function loadConfig(file, policy) {
  check(typeof file === 'string' && path.isAbsolute(file), 'explicit_absolute_config_required');
  const stat = fs.lstatSync(file, { bigint:true, throwIfNoEntry:false });
  check(stat, 'config_missing');
  const bytes = regularBytes(file, policy.maxConfigBytes, stat);
  let config;
  try { config = JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(bytes)); }
  catch { throw Object.assign(new Error('invalid_config'), { code:'invalid_config' }); }
  check(config && typeof config === 'object' && !Array.isArray(config), 'invalid_config');
  check(Object.keys(config).every(k=>['workspaceRoot','artifactPaths','receiptsDir','workId','revision'].includes(k)), 'unknown_config_field');
  check(typeof config.workspaceRoot === 'string' && path.isAbsolute(config.workspaceRoot), 'absolute_workspace_required');
  const root = fs.realpathSync(config.workspaceRoot); check(fs.statSync(root).isDirectory(), 'not_directory');
  check(Array.isArray(config.artifactPaths) && config.artifactPaths.length > 0 && config.artifactPaths.length <= policy.maxArtifacts, 'artifact_count_limit');
  check(new Set(config.artifactPaths).size === config.artifactPaths.length, 'duplicate_artifact');
  const receiptSegments = parts(config.receiptsDir, policy);
  const files = [...config.artifactPaths].sort().map(relativePath => {
    const segments = parts(relativePath, policy);
    check(relativePath !== config.receiptsDir && !relativePath.startsWith(config.receiptsDir+'/') && !config.receiptsDir.startsWith(relativePath+'/'), 'receipt_artifact_overlap');
    return { relativePath, segments };
  });
  for (const field of ['workId','revision']) check(typeof config[field] === 'string' && /^[A-Za-z0-9_.-]{1,128}$/u.test(config[field]), 'invalid_work_identity');
  return { config, root, receiptSegments, files };
}
export function capture(event, configPath) {
  const policy = loadPolicy();
  check(event && typeof event === 'object' && !Array.isArray(event), 'invalid_event');
  if (event.hook_event_name !== 'PostToolUse' || !policy.supportedTools.includes(event.tool_name)) return {};
  const { config, root, receiptSegments, files } = loadConfig(configPath, policy);
  const receiptDirectory = resolveWithin(root, receiptSegments, 'probe')?.stat;
  const seen = new Set();
  let total = 0;
  const artifacts = files.map(({ relativePath, segments }) => {
    const { file, stat } = resolveWithin(root, segments, 'artifact', receiptDirectory);
    const identity = `${stat.dev}:${stat.ino}`;
    check(!seen.has(identity), 'duplicate_artifact');
    seen.add(identity);
    const bytes = regularBytes(file, Math.min(policy.maxArtifactBytes, policy.maxTotalArtifactBytes-total), stat);
    total += bytes.length; check(total <= policy.maxTotalArtifactBytes, 'artifact_total_limit');
    return { relativePath, bytes: bytes.length, sha256: hash(bytes) };
  });
  const receipt = { schemaVersion:1, protocol:'kim-artifact-byte-snapshot-v1', workId:config.workId, revision:config.revision,
    configSha256:hash(config), policySha256:hash(policy), artifacts,
    observation:'local_file_bytes', qualityVerification:'not_performed', finalAcceptance:'not_decided' };
  const sha = hash(receipt); const output = Buffer.from(JSON.stringify(receipt,null,2)+'\n');
  const directory = resolveWithin(root, receiptSegments, 'create').file;
  const target = path.join(directory, `${sha}.json`);
  try { fs.writeFileSync(target, output, { flag:'wx', mode:0o600 }); }
  catch (error) {
    if (error.code !== 'EEXIST') throw error;
    check(regularBytes(target, output.length).equals(output), 'existing_receipt_conflict');
  }
  return { hookSpecificOutput:{hookEventName:'PostToolUse',additionalContext:`Local artifact byte snapshot recorded for ${artifacts.length} configured file(s), SHA256 ${sha}. Content quality and final acceptance are not decided.`} };
}
async function eventFromStdin(policy) {
  return new Promise((resolve,reject)=>{
    const chunks=[];let size=0,done=false;
    const finish=(error,value)=>{
      if(done)return;done=true;clearTimeout(timer);
      process.stdin.removeListener('data',onData);process.stdin.removeListener('end',onEnd);process.stdin.removeListener('error',onError);
      if(error){process.stdin.destroy();reject(error);}else resolve(value);
    };
    const onError=()=>finish(Object.assign(new Error('event_read_failed'),{code:'event_read_failed'}));
    const onData=chunk=>{size+=chunk.length;if(size>policy.maxEventBytes)finish(Object.assign(new Error('event_size_limit'),{code:'event_size_limit'}));else chunks.push(chunk);};
    const onEnd=()=>{try {finish(null,JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(Buffer.concat(chunks))));}catch{finish(Object.assign(new Error('invalid_event'),{code:'invalid_event'}));}};
    const timer=setTimeout(()=>finish(Object.assign(new Error('event_read_timeout'),{code:'event_read_timeout'})),policy.readTimeoutMs);
    process.stdin.on('data',onData);process.stdin.once('end',onEnd);process.stdin.once('error',onError);
  });
}
function isCliEntry() {
  if (!process.argv[1]) return false;
  try {
    // Node resolves imported modules through links, while argv may retain /var
    // or another directory alias. Compare actual files before running the CLI.
    return fs.realpathSync(process.argv[1]) === fs.realpathSync(fileURLToPath(import.meta.url));
  } catch { return false; }
}
if (isCliEntry()) {
  try {
    check(process.argv.length === 4 && process.argv[2] === '--config', 'config_argument_required');
    const event = await eventFromStdin(loadPolicy());
    process.stdout.write(JSON.stringify(capture(event,process.argv[3]))+'\n');
  } catch (error) {
    const code = /^[a-z_]{1,64}$/u.test(error.code ?? '') ? error.code : 'receipt_failed';
    process.stderr.write(JSON.stringify({protocol:'kim-artifact-byte-snapshot-v1',status:'not_recorded',code})+'\n');
    process.stdout.write('{}\n');
  }
}
