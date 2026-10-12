// scripts/check-imports.mjs
// Verifies that game modules in js/games/*.js import all named exports from
// js/games/base.js and js/levels.js that they use in their code.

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

  // export (const|let|var|function|class) name
  const declRegex = /export\s+(?:async\s+)?(?:function\*?|class|const|let|var)\s+([a-zA-Z0-9_$]+)/g;
  let match;
  while ((match = declRegex.exec(content)) !== null) {
    exports.add(match[1]);
  }

  // export { a, b as c }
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
  // Match import { a, b as c } from '...'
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

  // Match import * as X from '...'
  const starRegex = new RegExp(`import\\s*\\*\\s*as\\s+([a-zA-Z0-9_$]+)\\s*from\\s*['"][^'"]*${modulePathPattern}['"]`, 'g');
  while ((match = starRegex.exec(fileContent)) !== null) {
    imported.add(match[1]);
  }

  return imported;
}

function stripCommentsAndStrings(source) {
  // Simple state machine or regex to strip strings and comments
  // Replace strings and comments with spaces preserving token separation
  return source
    .replace(/\/\*[\s\S]*?\*\//g, ' ')
    .replace(/\/\/[^\n\r]*/g, ' ')
    .replace(/(["'`])(?:\\.|(?!\1)[^\\])*\1/g, ' ');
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
  const gameFiles = fs.readdirSync(gamesDir).filter(f => f.endsWith('.js') && f !== 'base.js');

  let hasError = false;

  for (const gameFile of gameFiles) {
    const fullPath = path.join(gamesDir, gameFile);
    const rawContent = fs.readFileSync(fullPath, 'utf8');

    const baseImports = extractImportedIdentifiers(rawContent, 'base\\.js');
    const levelsImports = extractImportedIdentifiers(rawContent, 'levels\\.js');

    const codeWithoutStrings = stripCommentsAndStrings(rawContent);

    // Check base.js exports
    for (const exp of baseExports) {
      const identRegex = new RegExp(`\\b${exp}\\b`);
      if (identRegex.test(codeWithoutStrings)) {
        if (!baseImports.has(exp)) {
          console.error(`❌ [${gameFile}] uses '${exp}' from base.js but does not import it!`);
          hasError = true;
        }
      }
    }

    // Check levels.js exports
    for (const exp of levelsExports) {
      const identRegex = new RegExp(`\\b${exp}\\b`);
      if (identRegex.test(codeWithoutStrings)) {
        if (!levelsImports.has(exp)) {
          console.error(`❌ [${gameFile}] uses '${exp}' from levels.js but does not import it!`);
          hasError = true;
        }
      }
    }
  }

  if (hasError) {
    console.error(`\n❌ Import check failed!`);
    process.exit(1);
  } else {
    console.log(`\n✅ All games passed import checks (${gameFiles.length} game files checked).`);
  }
}

runCheck();
