// scripts/test-levels.mjs
// Headless Chrome CDP test harness for Goneba
// Node 22 native WebSocket, raw Chrome DevTools Protocol

import { spawn, execFileSync } from 'node:child_process';
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT_DIR = path.resolve(__dirname, '..');

const ALL_GAMES = [
  'memory', 'attention', 'speed', 'logic', 'spatial',
  'flexibility', 'math', 'nback', 'divided', 'language',
  'visual_search', 'memory_faces', 'inhibition', 'spatial_path', 'estimation',
  'word_chains', 'color_flow', 'rhythm_tempo', 'spatial_folding', 'prioritizer',
  'tower', 'raven', 'mot', 'codebreaker', 'ospan',
  'syllogism', 'set_game', 'cube_net', 'pasat', 'simon'
];

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.mjs': 'application/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.ico': 'image/x-icon'
};

function parseArgs() {
  const args = process.argv.slice(2);
  const options = {
    base: '',
    games: [...ALL_GAMES],
    levels: [1, 15],
    matrix: false,
    full: false,
    screenshotDir: null
  };

  for (const arg of args) {
    if (arg.startsWith('--base=')) {
      options.base = arg.slice(7).replace(/\/+$/, '');
    } else if (arg.startsWith('--games=')) {
      options.games = arg.slice(8).split(',').map(s => s.trim()).filter(Boolean);
    } else if (arg.startsWith('--levels=')) {
      options.levels = arg.slice(9).split(',').map(s => parseInt(s.trim(), 10)).filter(Boolean);
    } else if (arg === '--matrix') {
      options.matrix = true;
      options.levels = [1, 5, 6, 10, 11, 13, 15];
    } else if (arg === '--full') {
      options.full = true;
    } else if (arg.startsWith('--screenshot-dir=')) {
      options.screenshotDir = path.resolve(arg.slice(17));
    }
  }

  return options;
}

function startStaticServer() {
  return new Promise((resolve, reject) => {
    const server = http.createServer((req, res) => {
      let reqPath = decodeURI(req.url.split('?')[0]);
      if (reqPath === '/') reqPath = '/index.html';
      const filePath = path.join(ROOT_DIR, reqPath);

      if (!fs.existsSync(filePath) || fs.statSync(filePath).isDirectory()) {
        res.writeHead(404, { 'Content-Type': 'text/plain' });
        res.end('404 Not Found');
        return;
      }

      const ext = path.extname(filePath).toLowerCase();
      const contentType = MIME_TYPES[ext] || 'application/octet-stream';
      res.writeHead(200, {
        'Content-Type': contentType,
        'Cache-Control': 'no-store'
      });
      fs.createReadStream(filePath).pipe(res);
    });

    server.listen(0, '127.0.0.1', () => {
      const port = server.address().port;
      resolve({ server, port });
    });
    server.on('error', reject);
  });
}

function findChromeExecutable() {
  if (process.env.CHROME_PATH && fs.existsSync(process.env.CHROME_PATH)) {
    return process.env.CHROME_PATH;
  }
  const candidates = [
    'google-chrome',
    'google-chrome-stable',
    'chromium',
    'chromium-browser',
    '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
    '/home/akaki/.hermes/tools/chromium-1208/chrome-linux64/chrome'
  ];
  for (const c of candidates) {
    if (c.startsWith('/')) {
      if (fs.existsSync(c)) return c;
    } else {
      try {
        const found = execFileSync('which', [c], { stdio: ['ignore', 'pipe', 'ignore'] }).toString().trim();
        if (found) return found;
      } catch {}
    }
  }
  return 'google-chrome';
}

function startChrome() {
  return new Promise((resolve, reject) => {
    const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'goneba-chrome-'));
    const chromePath = findChromeExecutable();
    const chrome = spawn(chromePath, [
      '--headless=new',
      '--remote-debugging-port=0',
      '--disable-gpu',
      '--no-first-run',
      '--no-default-browser-check',
      '--disable-background-networking',
      '--window-size=375,812',
      `--user-data-dir=${tmpDir}`
    ]);

    let resolved = false;
    let stderrBuf = '';

    chrome.stderr.on('data', async (data) => {
      stderrBuf += data.toString();
      const match = stderrBuf.match(/DevTools listening on ws:\/\/127\.0\.0\.1:(\d+)\/devtools\/browser\/([a-zA-Z0-9-]+)/);
      if (match && !resolved) {
        resolved = true;
        const port = match[1];
        resolve({ chrome, port, tmpDir });
      }
    });

    chrome.on('error', (err) => {
      if (!resolved) reject(err);
    });

    setTimeout(() => {
      if (!resolved) {
        reject(new Error(`Timed out waiting for Chrome DevTools to start. Stderr: ${stderrBuf}`));
      }
    }, 10000);
  });
}

class CDPClient {
  constructor(ws) {
    this.ws = ws;
    this.nextId = 1;
    this.pending = new Map();
    this.eventListeners = new Map();

    ws.onmessage = (event) => {
      const msg = JSON.parse(event.data);
      if (msg.id) {
        const handler = this.pending.get(msg.id);
        if (handler) {
          this.pending.delete(msg.id);
          if (msg.error) {
            handler.reject(new Error(`CDP Error (${msg.id}): ${JSON.stringify(msg.error)}`));
          } else {
            handler.resolve(msg.result);
          }
        }
      } else if (msg.method) {
        const listeners = this.eventListeners.get(msg.method) || [];
        listeners.forEach(fn => fn(msg.params));
      }
    };
  }

  send(method, params = {}) {
    return new Promise((resolve, reject) => {
      const id = this.nextId++;
      this.pending.set(id, { resolve, reject });
      this.ws.send(JSON.stringify({ id, method, params }));
    });
  }

  on(method, listener) {
    if (!this.eventListeners.has(method)) {
      this.eventListeners.set(method, []);
    }
    this.eventListeners.get(method).push(listener);
  }

  async evaluate(expression) {
    const res = await this.send('Runtime.evaluate', {
      expression,
      awaitPromise: true,
      returnByValue: true
    });
    if (res.exceptionDetails) {
      throw new Error(`Evaluation exception: ${JSON.stringify(res.exceptionDetails)}`);
    }
    return res.result ? res.result.value : undefined;
  }
}

async function connectToPage(port) {
  // Create or get page
  const listRes = await fetch(`http://127.0.0.1:${port}/json/list`);
  const list = await listRes.json();
  let page = list.find(p => p.type === 'page');

  if (!page) {
    const newRes = await fetch(`http://127.0.0.1:${port}/json/new?about:blank`, { method: 'PUT' });
    page = await newRes.json();
  }

  const ws = new WebSocket(page.webSocketDebuggerUrl);
  await new Promise((resolve, reject) => {
    ws.onopen = resolve;
    ws.onerror = reject;
  });

  return new CDPClient(ws);
}

function sleep(ms) {
  return new Promise(resolve => setTimeout(resolve, ms));
}

async function run() {
  const options = parseArgs();
  console.log(`Starting test-levels with options:`, JSON.stringify(options, null, 2));

  let staticServer = null;
  let baseUrl = options.base;

  if (!baseUrl) {
    const { server, port } = await startStaticServer();
    staticServer = server;
    baseUrl = `http://127.0.0.1:${port}`;
    console.log(`Local static server started at ${baseUrl}`);
  } else {
    console.log(`Using base URL: ${baseUrl}`);
  }

  const { chrome, port: chromePort, tmpDir } = await startChrome();
  console.log(`Headless Chrome launched on remote debugging port ${chromePort}`);

  const failures = [];
  const exceptions = [];
  const notFounds = [];

  try {
    const cdp = await connectToPage(chromePort);

    // Track errors
    cdp.on('Runtime.exceptionThrown', (params) => {
      const desc = params.exceptionDetails?.exception?.description ||
                   params.exceptionDetails?.text ||
                   JSON.stringify(params.exceptionDetails);
      console.error(`💥 Runtime.exceptionThrown:`, desc);
      exceptions.push(desc);
    });

    cdp.on('Network.responseReceived', (params) => {
      if (params.response?.status === 404) {
        console.error(`❌ 404 Not Found: ${params.response.url}`);
        notFounds.push(params.response.url);
      }
    });

    await cdp.send('Runtime.enable');
    await cdp.send('Page.enable');
    await cdp.send('Network.enable');

    // Emulate iPhone / 375x812 mobile viewport
    await cdp.send('Emulation.setDeviceMetricsOverride', {
      width: 375,
      height: 812,
      deviceScaleFactor: 2,
      mobile: true
    });

    console.log(`Navigating to ${baseUrl}/index.html ...`);
    await cdp.send('Page.navigate', { url: `${baseUrl}/index.html` });

    // Wait for page to load
    await sleep(1500);

    // Initial check: make sure UI loaded
    const pageTitle = await cdp.evaluate('document.title');
    console.log(`Page loaded. Title: "${pageTitle}"`);

    // Run tests for each game and level
    for (const gameId of options.games) {
      for (const level of options.levels) {
        const testLabel = `${gameId} L${level}`;
        const exceptionsBefore = exceptions.length;
        const notFoundsBefore = notFounds.length;

        try {
          // Launch game
          await cdp.evaluate(`
            (async () => {
              const { launchGame } = await import('/js/ui.js');
              await launchGame("${gameId}", ${level}, true);
            })()
          `);

          // Polling loop for countdown and twist cards
          // Up to 4.5 seconds to handle countdown (3s + 1s buffer) and twist card
          const startTime = Date.now();
          let twistDismissed = false;

          while (Date.now() - startTime < 4500) {
            // Check for twist card got-it button
            const clickedTwist = await cdp.evaluate(`
              (() => {
                const tutBtn = document.querySelector('#btn-tut-skip, #btn-close-game-tutorial');
                if (tutBtn && tutBtn.offsetParent !== null) {
                  tutBtn.click();
                }
                const btn = document.querySelector('#btn-got-it, .twist-got-it-btn, .twist-card button, [data-action="got-it"]');
                if (btn && btn.offsetParent !== null) {
                  btn.click();
                  return true;
                }
                return false;
              })()
            `);
            if (clickedTwist && !twistDismissed) {
              twistDismissed = true;
            }

            // Check if countdown overlay is gone and game area has mounted DOM
            const readyState = await cdp.evaluate(`
              (() => {
                const countdown = document.querySelector('.game-countdown-overlay');
                const mountArea = document.getElementById('game-mount-area');
                const hasChildren = mountArea && mountArea.children.length > 0;
                return { countdownActive: !!countdown, mounted: hasChildren };
              })()
            `);

            if (!readyState.countdownActive && readyState.mounted) {
              // Game has mounted!
              break;
            }

            await sleep(250);
          }

          // Optional interaction: tap the first interactive item
          await cdp.evaluate(`
            (() => {
              const area = document.getElementById('game-mount-area');
              if (!area) return;
              const target = area.querySelector('button, .memory-tile, .option-btn, .speed-target, .choice-card, .track-switch');
              if (target) {
                target.click();
              }
            })()
          `);

          await sleep(200);

          // Verify game mount area has content
          const mountStatus = await cdp.evaluate(`
            (() => {
              const area = document.getElementById('game-mount-area');
              return {
                exists: !!area,
                childCount: area ? area.children.length : 0,
                html: area ? area.innerHTML.slice(0, 100) : ''
              };
            })()
          `);

          if (!mountStatus.exists || mountStatus.childCount === 0) {
            throw new Error(`Mount area empty after countdown for ${testLabel}`);
          }

          if (exceptions.length > exceptionsBefore) {
            throw new Error(`Runtime exception occurred during ${testLabel}: ${exceptions.slice(exceptionsBefore).join('; ')}`);
          }
          if (notFounds.length > notFoundsBefore) {
            throw new Error(`404 error during ${testLabel}: ${notFounds.slice(notFoundsBefore).join('; ')}`);
          }

          console.log(`  ✓ [PASS] ${testLabel}${twistDismissed ? ' (twist card handled)' : ''}`);
        } catch (err) {
          console.error(`  ✗ [FAIL] ${testLabel}: ${err.message}`);
          failures.push({ testLabel, error: err.message });
        }
      }
    }

    // Full checks if requested
    if (options.full) {
      console.log(`\n--- Running Full Checks (Formulas & End-of-Game Scoring) ---`);

      // 1. Formula assertions
      const formulaRes = await cdp.evaluate(`
        (async () => {
          const { computeScore } = await import('/js/levels.js');
          const s1 = computeScore(1, 15, 20);
          const s0_1 = computeScore(0, 15, 20);
          const s0_2 = computeScore(0, 1, 0);
          const s0_3 = computeScore(0, 8, 10);
          const sMid = computeScore(0.5, 5, 10);
          return {
            s1, s0_1, s0_2, s0_3, sMid,
            valid: (s1 === 100) && (s0_1 === 0) && (s0_2 === 0) && (s0_3 === 0)
          };
        })()
      `);

      if (!formulaRes || !formulaRes.valid) {
        throw new Error(`Formula assertion failed: ${JSON.stringify(formulaRes)}`);
      }
      console.log(`  ✓ [PASS] Score formula assertions (100 max, 0 on 0 ratio)`);

      // 2. Genuine end-to-end play simulation for memory L13, nback L15, language L15, divided L13
      const fullGamesToTest = [
        { id: 'divided', level: 13 },
        { id: 'nback', level: 15 },
        { id: 'memory', level: 13 },
        { id: 'language', level: 15 }
      ];

      for (const item of fullGamesToTest) {
        const gameRes = await cdp.evaluate(`
          (async () => {
            const mod = await import('/js/games/${item.id}.js');
            const scratch = document.createElement('div');
            document.body.appendChild(scratch);

            return new Promise((resolve) => {
              const params = {
                ...mod.defaultParams(),
                level: ${item.level},
                trials: 1,
                timeLimit: 2
              };
              let finished = false;
              let driverInterval = null;
              let unmount = null;

              const cleanup = () => {
                if (driverInterval) clearInterval(driverInterval);
                if (unmount) unmount();
                if (scratch.parentNode) scratch.remove();
              };

              unmount = mod.mount(scratch, params, (res) => {
                if (finished) return;
                finished = true;
                cleanup();
                resolve({
                  score: res.score,
                  correctRatio: res.correctRatio,
                  hasKeys: res && res.score !== undefined && res.correctRatio !== undefined
                });
              });

              // Drive real DOM clicks so turn-based interactive games complete naturally
              driverInterval = setInterval(() => {
                if (finished) return;
                const tile = scratch.querySelector('.memory-tile:not(.tile-correct):not(.tile-wrong)');
                if (tile) tile.click();
                const anaTile = scratch.querySelector('.anagram-rack .anagram-tile:not(.used)');
                if (anaTile) anaTile.click();
              }, 350);

              setTimeout(() => {
                if (finished) return;
                finished = true;
                cleanup();
                resolve({ timedOut: true, hasKeys: false });
              }, 16000);
            });
          })()
        `);

        if (gameRes.timedOut || !gameRes.hasKeys || gameRes.score < 0 || gameRes.score > 100) {
          throw new Error(`Invalid full-game result for ${item.id} L${item.level}: ${JSON.stringify(gameRes)}`);
        }
        console.log(`  ✓ [PASS] Full game simulation for ${item.id} L${item.level} -> score: ${gameRes.score} ∈ [0, 100]`);
      }
    }

    // Screenshot capture if requested
    if (options.screenshotDir) {
      if (!fs.existsSync(options.screenshotDir)) {
        fs.mkdirSync(options.screenshotDir, { recursive: true });
      }

      // Capture Level Map screenshot
      try {
        await cdp.evaluate(`
          (async () => {
            const { renderLevelMap } = await import('/js/ui.js');
            await renderLevelMap('memory');
          })()
        `);
        await sleep(500);
        const mapShot = await cdp.send('Page.captureScreenshot', { format: 'png' });
        const mapPath = path.join(options.screenshotDir, 'screenshot-level-map.png');
        fs.writeFileSync(mapPath, Buffer.from(mapShot.data, 'base64'));
        console.log(`Saved level map screenshot to ${mapPath}`);
      } catch (e) {
        console.warn('Failed capturing level map screenshot:', e.message);
      }

      // Capture Rail L13 screenshot
      try {
        await cdp.evaluate(`
          (async () => {
            const { launchGame } = await import('/js/ui.js');
            await launchGame('divided', true, 13);
          })()
        `);
        await sleep(400);
        await cdp.evaluate(`
          (() => {
            const btn = document.getElementById('btn-got-it');
            if (btn) btn.click();
          })()
        `);
        await sleep(2200); // Wait for countdown to finish and rail canvas to render
        const railShot = await cdp.send('Page.captureScreenshot', { format: 'png' });
        const railPath = path.join(options.screenshotDir, 'screenshot-rail-l13.png');
        fs.writeFileSync(railPath, Buffer.from(railShot.data, 'base64'));
        console.log(`Saved rail L13 screenshot to ${railPath}`);
      } catch (e) {
        console.warn('Failed capturing rail screenshot:', e.message);
      }
    }

  } finally {
    try {
      chrome.kill('SIGTERM');
      await sleep(300);
      fs.rmSync(tmpDir, { recursive: true, force: true });
    } catch (e) {}

    if (staticServer) {
      staticServer.close();
    }
  }

  console.log(`\n========================================`);
  console.log(`Test Summary:`);
  console.log(`Total tests: ${options.games.length * options.levels.length}`);
  console.log(`Passed: ${options.games.length * options.levels.length - failures.length}`);
  console.log(`Failed: ${failures.length}`);
  console.log(`Exceptions: ${exceptions.length}`);
  console.log(`404s: ${notFounds.length}`);
  console.log(`========================================\n`);

  if (failures.length > 0 || exceptions.length > 0 || notFounds.length > 0) {
    process.exit(1);
  } else {
    console.log(`✅ All tests passed with 0 exceptions and 0 404s!`);
    process.exit(0);
  }
}

run().catch((err) => {
  console.error(`Fatal test harness error:`, err);
  process.exit(1);
});
