// renderer.js — Dot-matrix canvas renderer with layered compositing

const COLS = 48, ROWS = 40;

const MOOD_BG = {
  HAPPY: '#0a1a2a', CONTENT: '#0a1a14', HUNGRY: '#1a1a0a',
  SAD: '#121215', SICK: '#1a0a0a', DEAD: '#0a0a0a'
};

let sprites = [], spriteIdx = {}, palette = [];
let canvas, ctx;
let dotSize = 2, dotPitch = 3;

export function init(cv, spriteData) {
  canvas = cv;
  ctx = cv.getContext('2d');
  palette = spriteData.palette;
  sprites = spriteData.sprites.map(s => ({
    name: s.name, layer: s.layer, nf: s.nf,
    frames: s.frames.map(hex => {
      const f = [];
      for (let r = 0; r < ROWS; r++) {
        f[r] = [];
        for (let c = 0; c < COLS; c++) f[r][c] = parseInt(hex[r * COLS + c], 16);
      }
      return f;
    })
  }));
  sprites.forEach((s, i) => spriteIdx[s.name] = i);
}

export function resize(containerW, containerH) {
  dotPitch = Math.max(2, Math.min(Math.floor(containerW / COLS), Math.floor(containerH / ROWS)));
  dotSize = Math.max(1, dotPitch - 1);
  canvas.width = COLS * dotPitch;
  canvas.height = ROWS * dotPitch;
  canvas.style.width = canvas.width + 'px';
  canvas.style.height = canvas.height + 'px';
}

function idx(name) { return spriteIdx[name] ?? -1; }

export function draw(pet, frameCounter, fgOverride, fgOffsetX) {
  const bgCol = MOOD_BG[pet.mood] || MOOD_BG.HAPPY;
  ctx.fillStyle = bgCol;
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  // Build composite buffer
  const buf = [];
  for (let r = 0; r < ROWS; r++) buf[r] = new Uint8Array(COLS);

  // BG layer
  const bgI = idx(pet.bgSprite);
  if (bgI >= 0) {
    const f = sprites[bgI].frames[0];
    for (let r = 0; r < ROWS; r++)
      for (let c = 0; c < COLS; c++) if (f[r][c]) buf[r][c] = f[r][c];
  }

  // Pet layer
  let petI = idx(pet.anim);
  if (petI < 0) petI = idx('IDLE');
  if (petI >= 0) {
    const s = sprites[petI];
    const fi = frameCounter % s.nf;
    const f = s.frames[fi];
    for (let r = 0; r < ROWS; r++)
      for (let c = 0; c < COLS; c++) if (f[r][c]) buf[r][c] = f[r][c];
  }

  // FG layer
  const fgName = fgOverride || pet.fgSprite;
  const fgOx = fgOffsetX || 0;
  const fgI = idx(fgName);
  if (fgI >= 0) {
    const f = sprites[fgI].frames[0];
    for (let r = 0; r < ROWS; r++)
      for (let c = 0; c < COLS; c++) {
        const sc = c - fgOx;
        if (sc >= 0 && sc < COLS && f[r][sc]) buf[r][c] = f[r][sc];
      }
  }

  // Render dots
  for (let r = 0; r < ROWS; r++) {
    const py = r * dotPitch;
    for (let c = 0; c < COLS; c++) {
      const px = c * dotPitch;
      const v = buf[r][c];
      if (v === 0) {
        ctx.fillStyle = 'rgba(255,255,255,.03)';
        ctx.fillRect(px + Math.floor(dotPitch / 3), py + Math.floor(dotPitch / 3), 1, 1);
      } else {
        ctx.fillStyle = palette[v] || '#ff00ff';
        ctx.fillRect(px, py, dotSize, dotSize);
      }
    }
  }
}
