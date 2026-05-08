// app.js — PebblePet PWA main entry point

import * as Pet from './pet-state.js';
import * as Renderer from './renderer.js';
import * as UI from './ui.js';

let pet = Pet.createPet();
let frameCounter = 0;

// ═══ Persistence ═══
function save() {
  try { localStorage.setItem('pebblepet', JSON.stringify(pet)); } catch(e) {}
}

function load() {
  try {
    const s = localStorage.getItem('pebblepet');
    if (!s) return false;
    Object.assign(pet, JSON.parse(s));
    Pet.offlineCatchup(pet);
    pet.animTicks = 0; pet.idleCounter = 0;
    pet.mood = Pet.calcMood(pet);
    return true;
  } catch(e) { return false; }
}

// ═══ Sprite loading ═══
async function loadSprites() {
  const resp = await fetch('sprites.json');
  return resp.json();
}

// ═══ Main loop ═══
function tick() {
  frameCounter++;
  Pet.animTick(pet);
  UI.gameTick();

  const gameFG = UI.getGameFG();
  Renderer.draw(
    pet, frameCounter,
    gameFG ? gameFG.name : null,
    gameFG ? gameFG.offsetX : 0
  );
  UI.updateStatus(pet);
}

function minuteLoop() {
  Pet.minuteTick(pet);
  pet.lastTick = Date.now();
  save();
}

// ═══ Event wiring ═══
function wireEvents() {
  // Menu buttons
  document.getElementById('btnMenu').onclick = () => UI.openMenu();
  document.getElementById('btnTreat').onclick = () => UI.menuAction('treat');

  document.querySelectorAll('.menu-btn[data-action]').forEach(btn => {
    btn.onclick = () => UI.menuAction(btn.dataset.action);
  });
  document.getElementById('btnMenuCancel').onclick = () => UI.closeMenu();

  // Naming
  document.getElementById('btnNameDone').onclick = () => UI.finishNaming();

  // Dead tap
  document.getElementById('deadOverlay').onclick = () => {
    if (!pet.isAlive) {
      Pet.revive(pet);
      UI.startNaming();
    }
  };

  // Game grab — tap pet canvas
  document.getElementById('petCanvas').onclick = () => {
    if (UI.isGameActive()) UI.gameGrab(pet);
  };

  // Resize
  const onResize = () => {
    const area = document.getElementById('petArea');
    Renderer.resize(area.clientWidth - 16, area.clientHeight - 16);
  };
  window.addEventListener('resize', onResize);
  onResize();
}

// ═══ Init ═══
export async function init() {
  const spriteData = await loadSprites();
  Renderer.init(document.getElementById('petCanvas'), spriteData);

  UI.setCallbacks({
    onAction: (act) => {
      const fn = { feed: Pet.feed, play: Pet.play, heal: Pet.heal, wash: Pet.wash };
      if (fn[act]) fn[act](pet);
      save();
    },
    onNameDone: (name) => {
      pet.name = name;
      save();
    },
    onRevive: () => {
      Pet.revive(pet);
      UI.startNaming();
    }
  });

  const existed = load();
  Pet.checkSleep(pet);

  if (!existed || !pet.name) {
    UI.startNaming();
  }

  wireEvents();

  // Resize canvas
  const area = document.getElementById('petArea');
  Renderer.resize(area.clientWidth - 16, area.clientHeight - 16);

  // Start loops
  setInterval(tick, 500);       // 2fps animation (matches Pebble)
  setInterval(minuteLoop, 60000); // stat decay

  // Initial render
  tick();
}

init();
