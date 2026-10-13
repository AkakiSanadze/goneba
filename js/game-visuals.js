// Vector SVG visual artwork for all 20 cognitive games in „გონება“ (Mind Gym)
// 100% standalone, zero network requests, retina-crisp vectors

export const GAME_THEMES = {
  memory: { primary: '#06b6d4', secondary: '#3b82f6', bg: 'linear-gradient(135deg, #083344 0%, #0e7490 100%)' },
  attention: { primary: '#ef4444', secondary: '#10b981', bg: 'linear-gradient(135deg, #450a0a 0%, #b91c1c 100%)' },
  speed: { primary: '#f59e0b', secondary: '#f97316', bg: 'linear-gradient(135deg, #451a03 0%, #d97706 100%)' },
  logic: { primary: '#8b5cf6', secondary: '#d946ef', bg: 'linear-gradient(135deg, #2e1065 0%, #7c3aed 100%)' },
  spatial: { primary: '#3b82f6', secondary: '#06b6d4', bg: 'linear-gradient(135deg, #172554 0%, #2563eb 100%)' },
  flexibility: { primary: '#ec4899', secondary: '#a855f7', bg: 'linear-gradient(135deg, #500724 0%, #db2777 100%)' },
  math: { primary: '#10b981', secondary: '#84cc16', bg: 'linear-gradient(135deg, #022c22 0%, #059669 100%)' },
  nback: { primary: '#0284c7', secondary: '#6366f1', bg: 'linear-gradient(135deg, #0c2340 0%, #0284c7 100%)' },
  divided: { primary: '#d97706', secondary: '#64748b', bg: 'linear-gradient(135deg, #3f2208 0%, #b45309 100%)' },
  language: { primary: '#f43f5e', secondary: '#fb7185', bg: 'linear-gradient(135deg, #4c0519 0%, #e11d48 100%)' },
  visual_search: { primary: '#0ea5e9', secondary: '#64748b', bg: 'linear-gradient(135deg, #082f49 0%, #0284c7 100%)' },
  memory_faces: { primary: '#a855f7', secondary: '#ec4899', bg: 'linear-gradient(135deg, #3b0764 0%, #9333ea 100%)' },
  inhibition: { primary: '#22c55e', secondary: '#ef4444', bg: 'linear-gradient(135deg, #14532d 0%, #15803d 100%)' },
  spatial_path: { primary: '#14b8a6', secondary: '#eab308', bg: 'linear-gradient(135deg, #042f2e 0%, #0d9488 100%)' },
  estimation: { primary: '#3b82f6', secondary: '#eab308', bg: 'linear-gradient(135deg, #1e1b4b 0%, #312e81 100%)' },
  word_chains: { primary: '#f97316', secondary: '#f59e0b', bg: 'linear-gradient(135deg, #431407 0%, #c2410c 100%)' },
  color_flow: { primary: '#3b82f6', secondary: '#ef4444', bg: 'linear-gradient(135deg, #1e293b 0%, #0f172a 100%)' },
  rhythm_tempo: { primary: '#a855f7', secondary: '#06b6d4', bg: 'linear-gradient(135deg, #311042 0%, #7e22ce 100%)' },
  spatial_folding: { primary: '#6366f1', secondary: '#38bdf8', bg: 'linear-gradient(135deg, #1e1b4b 0%, #4338ca 100%)' },
  prioritizer: { primary: '#ef4444', secondary: '#f59e0b', bg: 'linear-gradient(135deg, #450a0a 0%, #991b1b 100%)' },
  tower: { primary: '#f59e0b', secondary: '#ef4444', bg: 'linear-gradient(135deg, #451a03 0%, #b45309 100%)' },
  raven: { primary: '#8b5cf6', secondary: '#06b6d4', bg: 'linear-gradient(135deg, #1e1b4b 0%, #6d28d9 100%)' },
  mot: { primary: '#0ea5e9', secondary: '#10b981', bg: 'linear-gradient(135deg, #082f49 0%, #0369a1 100%)' },
  codebreaker: { primary: '#ec4899', secondary: '#f59e0b', bg: 'linear-gradient(135deg, #500724 0%, #be185d 100%)' },
  ospan: { primary: '#3b82f6', secondary: '#a855f7', bg: 'linear-gradient(135deg, #172554 0%, #1d4ed8 100%)' },
  syllogism: { primary: '#10b981', secondary: '#6366f1', bg: 'linear-gradient(135deg, #064e3b 0%, #047857 100%)' },
  set_game: { primary: '#f43f5e', secondary: '#eab308', bg: 'linear-gradient(135deg, #4c0519 0%, #be123c 100%)' },
  cube_net: { primary: '#6366f1', secondary: '#14b8a6', bg: 'linear-gradient(135deg, #1e1b4b 0%, #4338ca 100%)' },
  pasat: { primary: '#f97316', secondary: '#3b82f6', bg: 'linear-gradient(135deg, #431407 0%, #c2410c 100%)' },
  simon: { primary: '#22c55e', secondary: '#ef4444', bg: 'linear-gradient(135deg, #14532d 0%, #16a34a 100%)' }
};

export function getGameVisualSVG(gameId, size = 64) {
  const theme = GAME_THEMES[gameId] || { primary: '#0a84ff', secondary: '#60a5fa' };
  const p = theme.primary;
  const s = theme.secondary;

  let innerArtwork = '';

  switch (gameId) {
    case 'memory':
      // 3x3 Grid with highlighted glowing tiles
      innerArtwork = `
        <rect x="14" y="14" width="16" height="16" rx="4" fill="${p}" fill-opacity="0.9" />
        <rect x="34" y="14" width="16" height="16" rx="4" fill="#ffffff" fill-opacity="0.15" />
        <rect x="54" y="14" width="16" height="16" rx="4" fill="${s}" fill-opacity="0.9" />
        <rect x="14" y="34" width="16" height="16" rx="4" fill="#ffffff" fill-opacity="0.15" />
        <rect x="34" y="34" width="16" height="16" rx="4" fill="${p}" fill-opacity="0.95" />
        <rect x="54" y="34" width="16" height="16" rx="4" fill="#ffffff" fill-opacity="0.15" />
        <rect x="14" y="54" width="16" height="16" rx="4" fill="${s}" fill-opacity="0.9" />
        <rect x="34" y="54" width="16" height="16" rx="4" fill="#ffffff" fill-opacity="0.15" />
        <rect x="54" y="54" width="16" height="16" rx="4" fill="${p}" fill-opacity="0.9" />
      `;
      break;

    case 'attention':
      // Stroop chromatic split circle with contrasting typographic glyph
      innerArtwork = `
        <circle cx="42" cy="42" r="28" fill="${p}" fill-opacity="0.25" stroke="${p}" stroke-width="2.5" />
        <path d="M42 14 A28 28 0 0 1 42 70 Z" fill="${s}" fill-opacity="0.5" />
        <circle cx="42" cy="42" r="16" fill="#ffffff" fill-opacity="0.9" />
        <text x="42" y="48" font-family="-apple-system, sans-serif" font-size="18" font-weight="900" fill="${p}" text-anchor="middle">A</text>
      `;
      break;

    case 'speed':
      // Concentric speed pulse with energetic lightning bolt
      innerArtwork = `
        <circle cx="42" cy="42" r="28" fill="none" stroke="${s}" stroke-width="2" stroke-dasharray="4,4" opacity="0.6" />
        <circle cx="42" cy="42" r="19" fill="${p}" fill-opacity="0.2" stroke="${p}" stroke-width="2" />
        <path d="M44 18 L28 44 L40 44 L38 66 L56 38 L44 38 Z" fill="#ffffff" filter="drop-shadow(0 2px 4px rgba(0,0,0,0.3))" />
      `;
      break;

    case 'logic':
      // Fibonacci spiral & connected pattern nodes
      innerArtwork = `
        <path d="M22 62 Q 22 22 62 22" fill="none" stroke="${p}" stroke-width="3" stroke-linecap="round" />
        <path d="M22 62 Q 62 62 62 22" fill="none" stroke="${s}" stroke-width="2" stroke-dasharray="3,3" opacity="0.7" />
        <circle cx="22" cy="62" r="5" fill="#ffffff" />
        <circle cx="42" cy="42" r="6" fill="${p}" stroke="#ffffff" stroke-width="2" />
        <circle cx="62" cy="22" r="7" fill="${s}" stroke="#ffffff" stroke-width="2" />
        <line x1="22" y1="62" x2="42" y2="42" stroke="#ffffff" stroke-width="1.5" opacity="0.5" />
        <line x1="42" y1="42" x2="62" y2="22" stroke="#ffffff" stroke-width="1.5" opacity="0.5" />
      `;
      break;

    case 'spatial':
      // Isometric 3D Polyomino with orbital rotation arrow
      innerArtwork = `
        <g transform="translate(42, 40)">
          <!-- Top Face -->
          <polygon points="0,-18 16,-9 0,0 -16,-9" fill="${p}" />
          <!-- Left Face -->
          <polygon points="-16,-9 0,0 0,18 -16,9" fill="${s}" fill-opacity="0.8" />
          <!-- Right Face -->
          <polygon points="0,0 16,-9 16,9 0,18" fill="${p}" fill-opacity="0.6" />
        </g>
        <!-- Rotation Arrow -->
        <path d="M 18 30 A 28 28 0 0 1 66 30" fill="none" stroke="#ffffff" stroke-width="2.5" stroke-linecap="round" />
        <polygon points="66,24 72,32 64,34" fill="#ffffff" />
      `;
      break;

    case 'flexibility':
      // Crossroads task-shift arrows and alternating shapes
      innerArtwork = `
        <path d="M24 58 L54 26" stroke="${p}" stroke-width="4" stroke-linecap="round" />
        <polygon points="56,22 60,32 50,30" fill="${p}" />
        <path d="M24 26 L54 58" stroke="${s}" stroke-width="4" stroke-linecap="round" />
        <polygon points="56,62 50,54 60,52" fill="${s}" />
        <circle cx="24" cy="26" r="6" fill="#ffffff" />
        <rect x="18" y="52" width="12" height="12" rx="2" fill="#ffffff" />
      `;
      break;

    case 'math':
      // Chalkboard comparison duel with arithmetic glyphs
      innerArtwork = `
        <rect x="18" y="24" width="20" height="20" rx="6" fill="${p}" fill-opacity="0.9" />
        <text x="28" y="38" font-family="-apple-system, sans-serif" font-size="14" font-weight="900" fill="#ffffff" text-anchor="middle">+</text>
        <rect x="46" y="40" width="20" height="20" rx="6" fill="${s}" fill-opacity="0.9" />
        <text x="56" y="54" font-family="-apple-system, sans-serif" font-size="14" font-weight="900" fill="#ffffff" text-anchor="middle">×</text>
        <path d="M46 28 L38 36 L46 44" fill="none" stroke="#ffffff" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" />
      `;
      break;

    case 'nback':
      // Acoustic echo soundwave with repeating memory pulse
      innerArtwork = `
        <circle cx="42" cy="42" r="10" fill="${p}" />
        <path d="M26 42 A 16 16 0 0 1 58 42 A 16 16 0 0 1 26 42" fill="none" stroke="${s}" stroke-width="2.5" />
        <path d="M16 42 A 26 26 0 0 1 68 42 A 26 26 0 0 1 16 42" fill="none" stroke="#ffffff" stroke-width="2" stroke-dasharray="4,4" opacity="0.7" />
        <text x="42" y="46" font-family="-apple-system, sans-serif" font-size="12" font-weight="900" fill="#ffffff" text-anchor="middle">2B</text>
      `;
      break;

    case 'divided':
      // Split railway rails with signal switch
      innerArtwork = `
        <path d="M20 66 L38 42 L66 42" fill="none" stroke="#ffffff" stroke-width="3" stroke-linecap="round" />
        <path d="M38 42 L66 22" fill="none" stroke="${p}" stroke-width="3" stroke-linecap="round" />
        <circle cx="38" cy="42" r="5" fill="${s}" stroke="#ffffff" stroke-width="2" />
        <rect x="52" y="37" width="12" height="10" rx="3" fill="${p}" />
        <rect x="52" y="17" width="12" height="10" rx="3" fill="${s}" />
      `;
      break;

    case 'language':
      // Scrambled & assembled Georgian letter tiles
      innerArtwork = `
        <rect x="18" y="20" width="22" height="22" rx="6" fill="${p}" />
        <text x="29" y="36" font-family="-apple-system, sans-serif" font-size="14" font-weight="900" fill="#ffffff" text-anchor="middle">ა</text>
        <rect x="44" y="24" width="22" height="22" rx="6" fill="${s}" />
        <text x="55" y="40" font-family="-apple-system, sans-serif" font-size="14" font-weight="900" fill="#ffffff" text-anchor="middle">ბ</text>
        <rect x="30" y="44" width="24" height="22" rx="6" fill="#ffffff" />
        <text x="42" y="60" font-family="-apple-system, sans-serif" font-size="15" font-weight="900" fill="${p}" text-anchor="middle">გ</text>
      `;
      break;

    case 'visual_search':
      // Spotlight highlighting target arrow among flankers
      innerArtwork = `
        <circle cx="42" cy="42" r="22" fill="${p}" fill-opacity="0.3" stroke="${p}" stroke-width="2" />
        <path d="M24 42 L30 42" stroke="#ffffff" stroke-width="3" stroke-linecap="round" opacity="0.4" />
        <path d="M54 42 L60 42" stroke="#ffffff" stroke-width="3" stroke-linecap="round" opacity="0.4" />
        <!-- Center Target Arrow -->
        <path d="M34 42 L48 42 M42 36 L48 42 L42 48" fill="none" stroke="#ffffff" stroke-width="4" stroke-linecap="round" stroke-linejoin="round" />
      `;
      break;

    case 'memory_faces':
      // Face profile silhouette with memory badge
      innerArtwork = `
        <circle cx="42" cy="30" r="12" fill="#ffffff" fill-opacity="0.9" />
        <path d="M22 62 C22 48 30 46 42 46 C54 46 62 48 62 62 Z" fill="#ffffff" fill-opacity="0.85" />
        <circle cx="56" cy="24" r="8" fill="${p}" stroke="#ffffff" stroke-width="2" />
        <path d="M53 24 L55 26 L59 22" fill="none" stroke="#ffffff" stroke-width="1.8" stroke-linecap="round" />
      `;
      break;

    case 'inhibition':
      // Traffic beacon Go (check) & No-Go (cross)
      innerArtwork = `
        <circle cx="30" cy="42" r="16" fill="${p}" />
        <path d="M24 42 L28 46 L36 38" fill="none" stroke="#ffffff" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" />
        <circle cx="54" cy="42" r="16" fill="${s}" />
        <path d="M48 36 L60 48 M60 36 L48 48" fill="none" stroke="#ffffff" stroke-width="2.5" stroke-linecap="round" />
      `;
      break;

    case 'spatial_path':
      // Labyrinth pathway with connected checkpoints
      innerArtwork = `
        <path d="M20 62 L20 34 L42 34 L42 50 L64 50 L64 22" fill="none" stroke="#ffffff" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" />
        <circle cx="20" cy="62" r="5" fill="${s}" />
        <circle cx="42" cy="34" r="5" fill="${s}" />
        <circle cx="64" cy="22" r="7" fill="${p}" stroke="#ffffff" stroke-width="2" />
      `;
      break;

    case 'estimation':
      // Cluster of distinct dots (ANS approximate number sense)
      innerArtwork = `
        <circle cx="26" cy="30" r="6" fill="${p}" />
        <circle cx="36" cy="24" r="5" fill="${p}" />
        <circle cx="28" cy="44" r="7" fill="${p}" />
        <circle cx="38" cy="38" r="6" fill="${p}" />
        
        <circle cx="56" cy="32" r="7" fill="${s}" />
        <circle cx="50" cy="46" r="6" fill="${s}" />
        <circle cx="60" cy="44" r="5" fill="${s}" />
        <circle cx="54" cy="58" r="8" fill="${s}" />
      `;
      break;

    case 'word_chains':
      // Categorized sorting boxes with tags
      innerArtwork = `
        <rect x="18" y="24" width="22" height="24" rx="4" fill="${p}" fill-opacity="0.8" />
        <rect x="44" y="24" width="22" height="24" rx="4" fill="${s}" fill-opacity="0.8" />
        <rect x="22" y="16" width="14" height="8" rx="2" fill="#ffffff" />
        <rect x="48" y="16" width="14" height="8" rx="2" fill="#ffffff" />
        <path d="M42 56 L42 66" stroke="#ffffff" stroke-width="3" stroke-linecap="round" />
        <circle cx="42" cy="56" r="3" fill="#ffffff" />
      `;
      break;

    case 'color_flow':
      // Flowing pipeline and color routing valves
      innerArtwork = `
        <path d="M42 16 L42 38" stroke="#ffffff" stroke-width="4" stroke-linecap="round" />
        <path d="M42 38 L24 60" stroke="${p}" stroke-width="4" stroke-linecap="round" />
        <path d="M42 38 L60 60" stroke="${s}" stroke-width="4" stroke-linecap="round" />
        <circle cx="42" cy="38" r="7" fill="#ffffff" />
        <circle cx="24" cy="60" r="5" fill="${p}" />
        <circle cx="60" cy="60" r="5" fill="${s}" />
      `;
      break;

    case 'rhythm_tempo':
      // Pulsing rhythm metronome rings
      innerArtwork = `
        <circle cx="42" cy="42" r="26" fill="none" stroke="${s}" stroke-width="1.8" opacity="0.4" />
        <circle cx="42" cy="42" r="18" fill="none" stroke="${p}" stroke-width="2.5" opacity="0.7" />
        <circle cx="42" cy="42" r="10" fill="#ffffff" />
        <path d="M42 42 L58 24" stroke="#ffffff" stroke-width="3" stroke-linecap="round" />
      `;
      break;

    case 'spatial_folding':
      // Folded origami sheet with symmetric punched hole
      innerArtwork = `
        <polygon points="20,20 64,20 64,64 20,64" fill="${p}" fill-opacity="0.4" stroke="#ffffff" stroke-width="1.5" />
        <polygon points="20,20 64,64 20,64" fill="${s}" fill-opacity="0.6" />
        <line x1="20" y1="20" x2="64" y2="64" stroke="#ffffff" stroke-width="2.5" stroke-dasharray="4,3" />
        <circle cx="34" cy="48" r="4.5" fill="#ffffff" />
        <circle cx="48" cy="34" r="4.5" fill="#ffffff" stroke="${p}" stroke-width="1.5" />
      `;
      break;

    case 'prioritizer':
      // Multi-column pressure bars with gauge warning
      innerArtwork = `
        <rect x="22" y="24" width="10" height="38" rx="5" fill="rgba(255,255,255,0.15)" />
        <rect x="22" y="44" width="10" height="18" rx="5" fill="${p}" />
        
        <rect x="37" y="24" width="10" height="38" rx="5" fill="rgba(255,255,255,0.15)" />
        <rect x="37" y="32" width="10" height="30" rx="5" fill="${s}" />
        
        <rect x="52" y="24" width="10" height="38" rx="5" fill="rgba(255,255,255,0.15)" />
        <rect x="52" y="26" width="10" height="36" rx="5" fill="${p}" />
        
        <circle cx="57" cy="20" r="3" fill="#ffffff" />
      `;
      break;

    case 'tower':
      // Tower of London 3 pegs with stacked colored rings
      innerArtwork = `
        <line x1="16" y1="62" x2="68" y2="62" stroke="#ffffff" stroke-width="3" stroke-linecap="round" />
        <line x1="25" y1="30" x2="25" y2="62" stroke="rgba(255,255,255,0.4)" stroke-width="3" stroke-linecap="round" />
        <line x1="42" y1="22" x2="42" y2="62" stroke="rgba(255,255,255,0.4)" stroke-width="3" stroke-linecap="round" />
        <line x1="59" y1="38" x2="59" y2="62" stroke="rgba(255,255,255,0.4)" stroke-width="3" stroke-linecap="round" />
        <rect x="17" y="52" width="16" height="8" rx="4" fill="${p}" />
        <rect x="19" y="42" width="12" height="8" rx="4" fill="${s}" />
        <rect x="34" y="52" width="16" height="8" rx="4" fill="#3b82f6" />
      `;
      break;

    case 'raven':
      // 3x3 Progressive matrix with geometric mystery symbol
      innerArtwork = `
        <rect x="18" y="18" width="13" height="13" rx="3" fill="${p}" />
        <circle cx="42" cy="24.5" r="6" fill="${s}" />
        <polygon points="66,19 72,30 60,30" fill="#38bdf8" />
        
        <circle cx="24.5" cy="42" r="6" fill="${s}" />
        <polygon points="42,37 48,48 36,48" fill="#38bdf8" />
        <rect x="60" y="36" width="13" height="13" rx="3" fill="${p}" />
        
        <polygon points="24.5,55 30.5,66 18.5,66" fill="#38bdf8" />
        <rect x="36" y="54" width="13" height="13" rx="3" fill="${p}" />
        <rect x="59" y="53" width="15" height="15" rx="4" fill="none" stroke="#ffffff" stroke-dasharray="3,2" stroke-width="1.5" />
        <text x="66.5" y="65" font-family="-apple-system, sans-serif" font-size="12" font-weight="900" fill="#ffffff" text-anchor="middle">?</text>
      `;
      break;

    case 'mot':
      // Multiple Object Tracking: orbits with bouncing balls & radar ping
      innerArtwork = `
        <circle cx="42" cy="42" r="28" fill="none" stroke="rgba(255,255,255,0.15)" stroke-width="1.5" stroke-dasharray="4,4" />
        <circle cx="42" cy="42" r="16" fill="none" stroke="rgba(255,255,255,0.2)" stroke-width="1" />
        <circle cx="28" cy="26" r="6.5" fill="${p}" />
        <circle cx="28" cy="26" r="10" fill="none" stroke="${p}" stroke-width="1.5" opacity="0.7" />
        <circle cx="58" cy="34" r="5.5" fill="${s}" />
        <circle cx="58" cy="34" r="9" fill="none" stroke="${s}" stroke-width="1.5" opacity="0.7" />
        <circle cx="42" cy="58" r="5.5" fill="#ffffff" fill-opacity="0.8" />
        <circle cx="24" cy="52" r="4.5" fill="#ffffff" fill-opacity="0.4" />
        <circle cx="60" cy="54" r="4.5" fill="#ffffff" fill-opacity="0.4" />
      `;
      break;

    case 'codebreaker':
      // Mastermind code pegs row + key pegs feedback
      innerArtwork = `
        <rect x="16" y="24" width="52" height="20" rx="10" fill="rgba(255,255,255,0.12)" />
        <circle cx="24" cy="34" r="6" fill="${p}" />
        <circle cx="36" cy="34" r="6" fill="${s}" />
        <circle cx="48" cy="34" r="6" fill="#10b981" />
        <circle cx="60" cy="34" r="6" fill="#3b82f6" />
        
        <rect x="16" y="50" width="52" height="16" rx="8" fill="rgba(255,255,255,0.08)" />
        <circle cx="26" cy="58" r="3.5" fill="#ffffff" />
        <circle cx="36" cy="58" r="3.5" fill="#ffffff" />
        <circle cx="46" cy="58" r="3.5" fill="#ef4444" />
        <circle cx="56" cy="58" r="3" fill="none" stroke="rgba(255,255,255,0.3)" stroke-width="1.5" />
      `;
      break;

    case 'ospan':
      // Operation span: equation banner + letter recall bubbles
      innerArtwork = `
        <rect x="14" y="20" width="56" height="18" rx="6" fill="${p}" fill-opacity="0.85" />
        <text x="42" y="33" font-family="-apple-system, sans-serif" font-size="11" font-weight="800" fill="#ffffff" text-anchor="middle">3×2-1=5 ✓</text>
        
        <circle cx="26" cy="54" r="11" fill="${s}" />
        <text x="26" y="60" font-family="-apple-system, sans-serif" font-size="14" font-weight="900" fill="#ffffff" text-anchor="middle">B</text>
        <circle cx="58" cy="54" r="11" fill="rgba(255,255,255,0.2)" stroke="#ffffff" stroke-width="1.5" />
        <text x="58" y="60" font-family="-apple-system, sans-serif" font-size="14" font-weight="900" fill="#ffffff" text-anchor="middle">K</text>
      `;
      break;

    case 'syllogism':
      // Balance scale beam comparing symbols with greater/lesser logic
      innerArtwork = `
        <line x1="42" y1="24" x2="42" y2="60" stroke="#ffffff" stroke-width="3" stroke-linecap="round" />
        <polygon points="42,20 45,26 39,26" fill="#ffffff" />
        <line x1="18" y1="36" x2="66" y2="30" stroke="${p}" stroke-width="3" stroke-linecap="round" />
        
        <line x1="20" y1="36" x2="20" y2="48" stroke="rgba(255,255,255,0.4)" stroke-width="1.5" />
        <rect x="13" y="48" width="14" height="14" rx="4" fill="${s}" />
        <text x="20" y="59" font-family="-apple-system, sans-serif" font-size="10" font-weight="900" fill="#ffffff" text-anchor="middle">A</text>
        
        <line x1="64" y1="30" x2="64" y2="42" stroke="rgba(255,255,255,0.4)" stroke-width="1.5" />
        <circle cx="64" cy="48" r="7" fill="${p}" />
        <text x="64" y="52" font-family="-apple-system, sans-serif" font-size="10" font-weight="900" fill="#ffffff" text-anchor="middle">B</text>
        
        <line x1="26" y1="64" x2="58" y2="64" stroke="#ffffff" stroke-width="3" stroke-linecap="round" />
      `;
      break;

    case 'set_game':
      // Triplet / SET cards with shapes and patterns
      innerArtwork = `
        <rect x="14" y="24" width="16" height="36" rx="4" fill="rgba(255,255,255,0.9)" />
        <ellipse cx="22" cy="42" rx="4" ry="8" fill="${p}" />
        
        <rect x="34" y="24" width="16" height="36" rx="4" fill="rgba(255,255,255,0.9)" />
        <ellipse cx="42" cy="36" rx="4" ry="6" fill="${p}" fill-opacity="0.4" stroke="${p}" stroke-width="1.5" />
        <ellipse cx="42" cy="48" rx="4" ry="6" fill="${p}" fill-opacity="0.4" stroke="${p}" stroke-width="1.5" />
        
        <rect x="54" y="24" width="16" height="36" rx="4" fill="rgba(255,255,255,0.9)" />
        <ellipse cx="62" cy="33" rx="4" ry="4" fill="none" stroke="${p}" stroke-width="1.5" />
        <ellipse cx="62" cy="42" rx="4" ry="4" fill="none" stroke="${p}" stroke-width="1.5" />
        <ellipse cx="62" cy="51" rx="4" ry="4" fill="none" stroke="${p}" stroke-width="1.5" />
      `;
      break;

    case 'cube_net':
      // Unfolded Latin-cross cube net with face markings
      innerArtwork = `
        <rect x="28" y="16" width="14" height="14" rx="2" fill="${p}" fill-opacity="0.8" stroke="#ffffff" stroke-width="1" />
        <rect x="14" y="30" width="14" height="14" rx="2" fill="${s}" fill-opacity="0.8" stroke="#ffffff" stroke-width="1" />
        <rect x="28" y="30" width="14" height="14" rx="2" fill="#ffffff" stroke="#ffffff" stroke-width="1" />
        <text x="35" y="41" font-family="-apple-system, sans-serif" font-size="9" font-weight="900" fill="${p}" text-anchor="middle">★</text>
        <rect x="42" y="30" width="14" height="14" rx="2" fill="${s}" fill-opacity="0.8" stroke="#ffffff" stroke-width="1" />
        <rect x="56" y="30" width="14" height="14" rx="2" fill="${p}" fill-opacity="0.8" stroke="#ffffff" stroke-width="1" />
        <rect x="28" y="44" width="14" height="14" rx="2" fill="${p}" fill-opacity="0.8" stroke="#ffffff" stroke-width="1" />
      `;
      break;

    case 'pasat':
      // Streaming chained numbers with addition operator bubble
      innerArtwork = `
        <circle cx="26" cy="34" r="12" fill="rgba(255,255,255,0.2)" stroke="#ffffff" stroke-width="1.5" />
        <text x="26" y="40" font-family="-apple-system, sans-serif" font-size="16" font-weight="900" fill="#ffffff" text-anchor="middle">4</text>
        
        <circle cx="42" cy="24" r="7" fill="${p}" />
        <text x="42" y="28.5" font-family="-apple-system, sans-serif" font-size="12" font-weight="900" fill="#ffffff" text-anchor="middle">+</text>
        
        <circle cx="58" cy="34" r="12" fill="rgba(255,255,255,0.2)" stroke="#ffffff" stroke-width="1.5" />
        <text x="58" y="40" font-family="-apple-system, sans-serif" font-size="16" font-weight="900" fill="#ffffff" text-anchor="middle">7</text>
        
        <rect x="24" y="52" width="36" height="18" rx="9" fill="${s}" />
        <text x="42" y="65" font-family="-apple-system, sans-serif" font-size="13" font-weight="900" fill="#ffffff" text-anchor="middle">= 11</text>
      `;
      break;

    case 'simon':
      // Circular 4-quadrant electronic memory disc with illuminated pad
      innerArtwork = `
        <circle cx="42" cy="42" r="28" fill="#1e293b" stroke="#ffffff" stroke-width="2" />
        <path d="M42 16 A26 26 0 0 1 68 42 L52 42 A10 10 0 0 0 42 32 Z" fill="#ef4444" fill-opacity="0.9" />
        <path d="M68 42 A26 26 0 0 1 42 68 L42 52 A10 10 0 0 0 52 42 Z" fill="#3b82f6" fill-opacity="0.6" />
        <path d="M42 68 A26 26 0 0 1 16 42 L32 42 A10 10 0 0 0 42 52 Z" fill="#eab308" fill-opacity="0.6" />
        <path d="M16 42 A26 26 0 0 1 42 16 L42 32 A10 10 0 0 0 32 42 Z" fill="#22c55e" fill-opacity="0.6" />
        <circle cx="42" cy="42" r="9" fill="#0f172a" stroke="#ffffff" stroke-width="1.5" />
        <circle cx="42" cy="42" r="3" fill="#ffffff" />
      `;
      break;

    default:
      innerArtwork = `
        <circle cx="42" cy="42" r="22" fill="${p}" fill-opacity="0.4" />
        <text x="42" y="48" font-family="-apple-system, sans-serif" font-size="20" fill="#ffffff" text-anchor="middle">🧠</text>
      `;
  }

  return `
    <svg class="game-visual-svg" width="${size}" height="${size}" viewBox="0 0 84 84" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
      <defs>
        <radialGradient id="bg-grad-${gameId}" cx="42" cy="42" r="42" gradientUnits="userSpaceOnUse">
          <stop stop-color="${p}" stop-opacity="0.32" />
          <stop offset="1" stop-color="${s}" stop-opacity="0.08" />
        </radialGradient>
      </defs>
      <rect width="84" height="84" rx="20" fill="url(#bg-grad-${gameId})" />
      <rect width="84" height="84" rx="20" stroke="rgba(255, 255, 255, 0.12)" stroke-width="1.5" />
      ${innerArtwork}
    </svg>
  `;
}
