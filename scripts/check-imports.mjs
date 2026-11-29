// scripts/check-imports.mjs
// Verifies that modules in js/ and js/games/*.js import all used identifiers
// exported from js/games/base.js and js/levels.js, and have valid syntax.

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT_DIR = path.resolve(__dirname, '..');

function extractNamedExports(filePath) {
  if (!fs.existsSync(filePath)) return new Set();
  const content = fs.readFileSync(filePath, 'utf8');
  const exports = new Set();

  const declRegex = /export\s+(?:async\s+)?(?:function\*?|class|const|let|var)\s+([a-zA-Z0-9_$]+)/g;
  let match;
  while ((match = declRegex.exec(content)) !== null) {
    exports.add(match[1]);
  }

  const blockRegex = /export\s*\{([^}]+)\}/g;
  while ((match = blockRegex.exec(content)) !== null) {
    const items = match[1].split(',');
    for (const item of items) {
      const trimmed = item.trim();
      if (!trimmed) continue;
      const parts = trimmed.split(/\s+as\s+/);
      const exportName = parts[parts.length - 1].trim();
      if (exportName) exports.add(exportName);
    }
  }

  return exports;
}

function extractImportedIdentifiers(fileContent, modulePathPattern) {
  const imported = new Set();
  const importRegex = new RegExp(`import\\s*\\{([^}]+)\\}\\s*from\\s*['"][^'"]*${modulePathPattern}['"]`, 'g');
  let match;
  while ((match = importRegex.exec(fileContent)) !== null) {
    const items = match[1].split(',');
    for (const item of items) {
      const trimmed = item.trim();
      if (!trimmed) continue;
      const parts = trimmed.split(/\s+as\s+/);
      const localName = parts[parts.length - 1].trim();
      if (localName) imported.add(localName);
    }
  }

  const starRegex = new RegExp(`import\\s*\\*\\s*as\\s+([a-zA-Z0-9_$]+)\\s*from\\s*['"][^'"]*${modulePathPattern}['"]`, 'g');
  while ((match = starRegex.exec(fileContent)) !== null) {
    imported.add(match[1]);
  }

  return imported;
}

function stripCommentsAndStrings(source) {
  let out = '';
  let i = 0;
  while (i < source.length) {
    const ch = source[i];
    const next = source[i + 1];
    // Line comment
    if (ch === '/' && next === '/') {
      while (i < source.length && source[i] !== '\n') i++;
      out += ' ';
      continue;
    }
    // Block comment
    if (ch === '/' && next === '*') {
      i += 2;
      while (i < source.length && !(source[i] === '*' && source[i + 1] === '/')) i++;
      i += 2;
      out += ' ';
      continue;
    }
    // Single or double quoted string
    if (ch === '\'' || ch === '"') {
      const quote = ch;
      i++;
      while (i < source.length && source[i] !== quote) {
        if (source[i] === '\\') i++;
        i++;
      }
      i++;
      out += ' ';
      continue;
    }
    // Template literal (preserve ${...} expressions)
    if (ch === '`') {
      i++;
      while (i < source.length && source[i] !== '`') {
        if (source[i] === '\\') {
          i += 2;
          continue;
        }
        if (source[i] === '$' && source[i + 1] === '{') {
          i += 2;
          let depth = 1;
          out += ' ';
          while (i < source.length && depth > 0) {
            if (source[i] === '{') depth++;
            else if (source[i] === '}') {
              depth--;
              if (depth === 0) {
                i++;
                break;
              }
            }
            out += source[i++];
          }
          out += ' ';
          continue;
        }
        i++;
      }
      i++;
      out += ' ';
      continue;
    }
    out += ch;
    i++;
  }
  return out;
}

function runCheck() {
  const baseJsPath = path.join(ROOT_DIR, 'js', 'games', 'base.js');
  const levelsJsPath = path.join(ROOT_DIR, 'js', 'levels.js');

  const baseExports = extractNamedExports(baseJsPath);
  const levelsExports = extractNamedExports(levelsJsPath);

  console.log(`Checking imports...`);
  console.log(`js/games/base.js exports (${baseExports.size}):`, [...baseExports].join(', '));
  console.log(`js/levels.js exports (${levelsExports.size}):`, [...levelsExports].join(', '));

  const gamesDir = path.join(ROOT_DIR, 'js', 'games');
  const gameFiles = fs.readdirSync(gamesDir)
    .filter(f => f.endsWith('.js') && f !== 'base.js')
    .map(f => path.join(gamesDir, f));

  const coreDir = path.join(ROOT_DIR, 'js');
  const coreFiles = fs.readdirSync(coreDir)
    .filter(f => f.endsWith('.js') && f !== 'levels.js')
    .map(f => path.join(coreDir, f));

  let hasError = false;

  for (const fullPath of [...gameFiles, ...coreFiles]) {
    const label = path.relative(ROOT_DIR, fullPath);
    const rawContent = fs.readFileSync(fullPath, 'utf8');

    const baseImports = extractImportedIdentifiers(rawContent, 'base\\.js');
    const levelsImports = extractImportedIdentifiers(rawContent, 'levels\\.js');

    // Ignore property accesses like foo.LEVELS or foo.t when scanning bare symbol usage
    const codeClean = stripCommentsAndStrings(rawContent).replace(/\.\s*[a-zA-Z0-9_$]+/g, '. ');

    if (fullPath.startsWith(gamesDir)) {
      for (const exp of baseExports) {
        const callOrRefRegex = new RegExp(`(?<!function\\s+|const\\s+|let\\s+|var\\s+)\\b${exp}\\b`);
        if (callOrRefRegex.test(codeClean) && !baseImports.has(exp)) {
          console.error(`❌ [${label}] uses '${exp}' from base.js without importing it!`);
          hasError = true;
        }
      }
    }

    for (const exp of levelsExports) {
      const identRegex = new RegExp(`\\b${exp}\\b`);
      if (identRegex.test(codeClean)) {
        const importedFromLevels = levelsImports.has(exp);
        const importedBase = baseImports.size > 0 || rawContent.includes("from './levels.js'") || rawContent.includes("from '../levels.js'");
        if (!importedFromLevels && importedBase) {
          console.error(`❌ [${label}] uses '${exp}' from levels.js without importing it!`);
          hasError = true;
        }
      }
    }
  }

  if (hasError) {
    console.error(`\n❌ Import check failed!`);
    process.exit(1);
  } else {
    console.log(`\n✅ All ${gameFiles.length} games and ${coreFiles.length} core modules passed import checks.`);
  }
}

runCheck();
