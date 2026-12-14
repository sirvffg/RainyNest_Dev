// tools/ext-cli/lib/validate.js — 清单校验（specVersion 统一为 manifest 格式版本 1.0）
const fs = require('node:fs');
const path = require('node:path');

const SLUG_RE = /^[a-z0-9][a-z0-9-]*$/;
// specVersion 是清单（manifest）格式版本，与插件 SPI / 类型包版本无关；当前只支持 1.0
const SPEC_VERSION = '1.0';
const SUPPORTED_SPEC_VERSIONS = ['1.0'];

// 校验清单，返回 { kind: 'plugin'|'theme', manifest, errors, warnings }
function validateManifest(dir) {
  const errors = [];
  const warnings = [];

  const pluginPath = path.join(dir, 'plugin.json');
  const themePath = path.join(dir, 'theme.json');
  let kind = null;
  let manifest = null;

  if (fs.existsSync(pluginPath)) {
    kind = 'plugin';
    manifest = readJson(pluginPath, errors);
  } else if (fs.existsSync(themePath)) {
    kind = 'theme';
    manifest = readJson(themePath, errors);
  } else {
    return { kind: null, manifest: null, errors: ['缺少 plugin.json 或 theme.json'], warnings };
  }
  if (!manifest) return { kind, manifest: null, errors, warnings };

  const entryName = kind === 'plugin' ? 'plugin.json' : 'theme.json';

  // 必填字段
  for (const field of ['slug', 'name', 'version']) {
    if (!manifest[field]) errors.push(`${entryName}: 缺少必填字段 ${field}`);
  }
  if (manifest.slug && !SLUG_RE.test(manifest.slug)) {
    errors.push(`${entryName}: slug 只允许小写字母/数字/连字符（${manifest.slug}）`);
  }

  // specVersion
  if (!manifest.specVersion) {
    warnings.push(`${entryName}: 缺少 specVersion，按 ${SPEC_VERSION} 处理`);
    manifest.specVersion = SPEC_VERSION;
  } else if (!SUPPORTED_SPEC_VERSIONS.includes(manifest.specVersion)) {
    errors.push(
      `${entryName}: 不支持的 specVersion ${manifest.specVersion}（宿主支持 ${SUPPORTED_SPEC_VERSIONS.join(' / ')}）`
    );
  }

  // 入口文件存在性（校验源码目录或产物目录都行）
  if (kind === 'plugin') {
    const entry = manifest.entry || 'index.ts';
    const inRoot = (n) => fs.existsSync(path.join(dir, n)) || fs.existsSync(path.join(dir, 'src', n));
    if (!inRoot(entry) && !inRoot(entry.replace(/\.tsx?$/, '.js'))) errors.push(`插件入口不存在: ${entry}`);
  } else {
    const hasThemeJs = fs.existsSync(path.join(dir, 'theme.js')) || fs.existsSync(path.join(dir, 'theme.ts'));
    if (!hasThemeJs && manifest.configSchema && Object.keys(manifest.configSchema).length > 0) {
      warnings.push('theme.js/theme.ts 不存在，配置映射将不生效');
    }
  }

  return { kind, manifest, errors, warnings };
}

// 产物目录安全扫描：禁止原生模块
function scanArtifacts(dir) {
  const errors = [];
  walk(dir, (file) => {
    if (file.endsWith('.node')) errors.push(`产物包含原生模块: ${path.relative(dir, file)}`);
  });
  return errors;
}

// ── 按钮权限校验 ──────────────────────────────────────────────
// 按钮型扩展点：每个定义都应声明 permissions，否则按钮会对所有人显示
const BUTTON_POINTS = [
  'injectHeaderAction',
  'dashboardWidget',
  'dashboardQuickAction',
  'postListItemOperation',
  'pageListItemOperation',
  'commentListItemOperation',
  'replyListItemOperation',
  'pluginListItemOperation',
  'themeListItemOperation',
  'attachmentListItemOperation',
  'backupListItemOperation',
  'postListItemField',
  'pageListItemField',
  'pluginListItemField',
  'pluginDetailTab',
  'themeListTab',
  'attachmentSelectorTab',
  'pluginInstallTab',
  'backupTab',
  'userDetailTab',
  'editorCreate',
];

// 校验插件入口里按钮型扩展点是否声明了 permissions
// 返回 { errors, warnings }；theme 不参与（主题没有按钮扩展点）
function checkButtonPermissions(dir, kind) {
  const errors = [];
  const warnings = [];
  if (kind !== 'plugin') return { errors, warnings };
  if (process.env.EXT_SKIP_PERMISSION_CHECK === '1') {
    warnings.push('已跳过按钮权限校验（EXT_SKIP_PERMISSION_CHECK=1）');
    return { errors, warnings };
  }

  const entry = findEntryFile(dir);
  if (!entry) {
    warnings.push('未找到插件入口，跳过按钮权限校验');
    return { errors, warnings };
  }

  let text = '';
  try {
    text = fs.readFileSync(entry, 'utf-8');
  } catch {
    warnings.push('读取插件入口失败，跳过按钮权限校验');
    return { errors, warnings };
  }

  for (const point of BUTTON_POINTS) {
    // 兼容 `point:` 与对象方法简写 `point() {`
    const re = new RegExp(`["']?${point}["']?\\s*(?::|\\()`, 'g');
    let m;
    while ((m = re.exec(text))) {
      const afterColon = text[m.index + m[0].length - 1] === ':';
      const from = m.index + m[0].length;
      let arrays = [];
      if (afterColon) {
        const found = locateValue(text, from);
        if (found?.kind === 'array') arrays = [found];
        else if (found?.kind === 'block') arrays = findArrays(text, found.start + 1, found.end);
        else if (found?.kind === 'arrays') arrays = found.arrays;
      } else {
        // 方法简写：直接扫方法体内的数组
        const bodyStart = text.indexOf('{', from);
        if (bodyStart !== -1) {
          const bodyEnd = matchBracket(text, bodyStart);
          if (bodyEnd !== -1) arrays = findArrays(text, bodyStart + 1, bodyEnd);
        }
      }
      if (arrays.length === 0) {
        // 兜底：取到语句结束，扫描其中的数组字面量
        const stop = findStatementEnd(text, from);
        arrays = findArrays(text, from, stop);
      }
      // 只校验像按钮定义的数组（含 label 或 title）
      arrays = arrays.filter((arr) => /(?:label|title)\s*:/.test(text.slice(arr.start, arr.end + 1)));
      if (arrays.length === 0) {
        warnings.push(`${point}: 无法静态定位按钮定义，请自行确认已声明 permissions`);
        continue;
      }
      for (const arr of arrays) {
        const body = text.slice(arr.start, arr.end + 1);
        const defs = countTopObjects(body);
        const perms = (body.match(/permissions\s*:/g) || []).length;
        if (defs > perms) {
          errors.push(
            `${point}: ${defs} 个按钮里只有 ${perms} 个声明了 permissions（${path.basename(entry)}）`
          );
        }
        const empty = (body.match(/permissions\s*:\s*\[\s*\]/g) || []).length;
        if (empty > 0) warnings.push(`${point}: 存在 permissions: [] 的按钮，等同公开`);
      }
    }
  }
  return { errors, warnings };
}

function findEntryFile(dir) {
  const candidates = ['index.js', 'index.ts', path.join('src', 'index.js'), path.join('src', 'index.ts')];
  for (const name of candidates) {
    const full = path.join(dir, name);
    if (fs.existsSync(full)) return full;
  }
  return null;
}

// 跳过引号/模板字符串，返回结束后的下标
function skipQuoted(text, i) {
  const quote = text[i];
  let j = i + 1;
  while (j < text.length) {
    if (text[j] === '\\') { j += 2; continue; }
    if (text[j] === quote) return j + 1;
    j++;
  }
  return j;
}

// 匹配从 start 开始的容器（[ { ( ），返回结束下标
function matchBracket(text, start) {
  const open = text[start];
  const close = open === '[' ? ']' : open === '{' ? '}' : ')';
  let depth = 0;
  for (let i = start; i < text.length; i++) {
    const c = text[i];
    if (c === '"' || c === "'" || c === '`') { i = skipQuoted(text, i) - 1; continue; }
    if (c === '/' && text[i + 1] === '/') {
      const nl = text.indexOf('\n', i);
      i = nl === -1 ? text.length : nl;
      continue;
    }
    if (c === '/' && text[i + 1] === '*') {
      const end = text.indexOf('*/', i + 2);
      i = end === -1 ? text.length : end + 1;
      continue;
    }
    if (c === open) depth++;
    else if (c === close) {
      depth--;
      if (depth === 0) return i;
    }
  }
  return -1;
}

// 从 key 之后定位取值：数组 / 代码块 / 标识符引用
function locateValue(text, from) {
  let i = from;
  let guard = 0;
  while (i < text.length && guard++ < 500) {
    const c = text[i];
    if (/\s/.test(c)) { i++; continue; }
    if (c === '(') {
      // 函数参数，跳过后再看有没有 => 或方法体
      const end = matchBracket(text, i);
      if (end === -1) return null;
      let j = end + 1;
      while (j < text.length && /\s/.test(text[j])) j++;
      if (text.startsWith('=>', j)) { i = j + 2; continue; }
      if (text[j] === '{') {
        const bodyEnd = matchBracket(text, j);
        return bodyEnd === -1 ? null : { kind: 'block', start: j, end: bodyEnd };
      }
      return null;
    }
    if (c === '[' || c === '{') {
      const end = matchBracket(text, i);
      if (end === -1) return null;
      return { kind: c === '[' ? 'array' : 'block', start: i, end };
    }
    if (/[A-Za-z_$]/.test(c)) {
      // 标识符：查找 const <name> = [...] 的定义
      const name = /^[A-Za-z_$][\w$]*/.exec(text.slice(i))[0];
      const defRe = new RegExp(`(?:const|let|var)\\s+${name}\\s*(?::[^=]+)?=\\s*`);
      const dm = defRe.exec(text);
      if (!dm) return null;
      const declPos = dm.index + dm[0].length;
      const inner = locateValue(text, declPos);
      if (inner && inner.kind !== 'arrays') return inner;
      // 定义是三元/变量拼接时，兜底扫描该语句里的数组
      const stop = findStatementEnd(text, declPos);
      const arrs = findArrays(text, declPos, stop);
      return arrs.length ? { kind: 'arrays', arrays: arrs } : null;
    }
    return null;
  }
  return null;
}

// 在代码块内找出所有数组字面量
function findArrays(text, start, end) {
  const arrays = [];
  let i = start;
  while (i < end) {
    const c = text[i];
    if (c === '"' || c === "'" || c === '`') { i = skipQuoted(text, i); continue; }
    if (c === '[') {
      const closing = matchBracket(text, i);
      if (closing === -1 || closing > end) break;
      arrays.push({ start: i, end: closing });
      i = closing + 1;
      continue;
    }
    i++;
  }
  return arrays;
}

// 找到语句结束位置（同层 ; 或 }）
function findStatementEnd(text, from) {
  let depth = 0;
  for (let i = from; i < text.length; i++) {
    const c = text[i];
    if (c === '"' || c === "'" || c === '`') { i = skipQuoted(text, i) - 1; continue; }
    if (c === '/' && text[i + 1] === '/') {
      const nl = text.indexOf('\n', i);
      i = nl === -1 ? text.length : nl;
      continue;
    }
    if (c === '[' || c === '{' || c === '(') depth++;
    else if (c === ']' || c === '}' || c === ')') {
      if (depth === 0) return i;
      depth--;
    } else if (c === ';' && depth === 0) return i;
  }
  return text.length;
}

// 统计数组里顶层对象数量（即按钮定义个数）
function countTopObjects(arrayText) {
  let depth = 0;
  let count = 0;
  for (let i = 0; i < arrayText.length; i++) {
    const c = arrayText[i];
    if (c === '"' || c === "'" || c === '`') { i = skipQuoted(arrayText, i) - 1; continue; }
    if (c === '[' || c === '{' || c === '(') {
      depth++;
      if (c === '{' && depth === 2) count++;
      continue;
    }
    if (c === ']' || c === '}' || c === ')') depth--;
  }
  return count;
}

function walk(dir, fn) {
  if (!fs.existsSync(dir)) return;
  for (const item of fs.readdirSync(dir)) {
    const full = path.join(dir, item);
    if (fs.statSync(full).isDirectory()) walk(full, fn);
    else fn(full);
  }
}

function readJson(file, errors) {
  try {
    return JSON.parse(fs.readFileSync(file, 'utf-8'));
  } catch (err) {
    errors.push(`${path.basename(file)} 解析失败: ${err.message}`);
    return null;
  }
}

module.exports = {
  validateManifest,
  scanArtifacts,
  checkButtonPermissions,
  SPEC_VERSION,
  SUPPORTED_SPEC_VERSIONS,
  SLUG_RE,
};
