// ui.js — Touch UI: menu, naming, treat game, status display

import * as Pet from './pet-state.js';

const CHARSET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789 ';
const GAME_DUR = 40, GAME_ZONE = 6;

// ═══ State ═══
let mode = 'STATUS'; // STATUS | MENU | NAMING | GAME
let nameChars = [0,0,0,0,0,0];
let gameActive = false, gameTreatX = 0, gameDir = 1, gameTicks = 0, gameResult = 0;
let onAction = null, onNameDone = null, onRevive = null;

export function setCallbacks(cb) {
  onAction = cb.onAction;
  onNameDone = cb.onNameDone;
  onRevive = cb.onRevive;
}

export function getMode() { return mode; }
export function isGameActive() { return gameActive; }
export function getGameFG() {
  if (gameActive && !gameResult) return { name: 'TREAT', offsetX: gameTreatX - 24 };
  return null;
}

// ═══ Menu ═══
export function openMenu() { if (mode === 'STATUS') mode = 'MENU'; }
export function closeMenu() { mode = 'STATUS'; }

export function menuAction(act) {
  mode = 'STATUS';
  if (act === 'treat') { startGame(); return; }
  if (onAction) onAction(act);
}

// ═══ Naming ═══
export function startNaming() {
  mode = 'NAMING';
  nameChars = [0,0,0,0,0,0];
  renderNameBoxes();
}

function renderNameBoxes() {
  const cont = document.getElementById('nameBoxes');
  if (!cont) return;
  cont.innerHTML = '';
  for (let i = 0; i < 6; i++) {
    const box = document.createElement('div');
    box.className = 'name-box';
    box.textContent = CHARSET[nameChars[i]];
    box.onclick = ((idx) => () => {
      nameChars[idx] = (nameChars[idx] + 1) % CHARSET.length;
      renderNameBoxes();
    })(i);
    cont.appendChild(box);
  }
}

export function finishNaming() {
  let name = nameChars.map(i => CHARSET[i]).join('').trimEnd();
  if (!name || /^A+$/.test(name)) name = 'Suggie';
  mode = 'STATUS';
  if (onNameDone) onNameDone(name);
}

// ═══ Dead ═══
export function handleDeadTap() {
  if (onRevive) onRevive();
}

// ═══ Treat Game ═══
function startGame() {
  if (gameActive) return;
  gameActive = true; gameTreatX = 2; gameDir = 1; gameTicks = GAME_DUR; gameResult = 0;
  mode = 'GAME';
}

export function gameTick() {
  if (!gameActive || gameResult) return;
  if (gameTicks <= 0) { gameResult = 2; endGameDelayed(); return; }
  gameTicks--;
  const speed = gameTicks > 30 ? 9 : (gameTicks > 15 ? 5 : 2);
  gameTreatX += gameDir * speed;
  if (gameTreatX >= 45) { gameTreatX = 45; gameDir = -1; }
  if (gameTreatX <= 2) { gameTreatX = 2; gameDir = 1; }
}

export function gameGrab(pet) {
  if (!gameActive || gameResult) return;
  const dist = Math.abs(gameTreatX - 24);
  if (dist <= GAME_ZONE) {
    gameResult = 1;
    Pet.treatSuccess(pet, gameTicks);
  } else {
    gameResult = 2;
    Pet.treatFail(pet);
  }
  endGameDelayed();
}

function endGameDelayed() {
  setTimeout(() => { gameActive = false; gameResult = 0; mode = 'STATUS'; }, 1500);
}

// ═══ Status bar update ═══
export function updateStatus(pet) {
  const $ = id => document.getElementById(id);
  $('petName').textContent = pet.name || '???';
  $('petSpecies').textContent = pet.species;

  const mb = $('moodBadge');
  const colors = { HAPPY:'#44cc66', CONTENT:'#888', HUNGRY:'#ddaa00', SAD:'#5588cc', SICK:'#ff4466', DEAD:'#666' };
  mb.textContent = pet.mood;
  mb.style.background = colors[pet.mood] || '#666';
  mb.style.color = pet.mood === 'CONTENT' ? '#ccc' : '#000';

  const setBar = (id, val) => {
    const pct = Math.min(100, Math.max(0, val));
    const el = $(id);
    el.style.width = pct + '%';
    el.style.background = pct > 60 ? 'var(--hg)' : pct > 30 ? 'var(--acc)' : 'var(--hp)';
  };
  setBar('barHunger', pet.hunger);
  setBar('barHappy', Math.min(100, pet.happiness));
  setBar('barHealth', pet.health);

  // Clock
  const d = new Date();
  let h = d.getHours() % 12 || 12;
  const m = String(d.getMinutes()).padStart(2, '0');
  const ap = d.getHours() >= 12 ? 'PM' : 'AM';
  $('clock').textContent = `${h}:${m} ${ap}`;

  // Overlays
  $('deadOverlay').classList.toggle('show', !pet.isAlive);
  $('namingOverlay').classList.toggle('show', mode === 'NAMING');
  $('menuOverlay').classList.toggle('show', mode === 'MENU');

  // Game info
  const gi = $('gameInfo');
  if (gameActive) {
    gi.classList.add('show');
    if (gameResult === 1) gi.textContent = 'YUM! Got it!';
    else if (gameResult === 2) gi.textContent = 'Missed it!';
    else {
      const spd = gameTicks > 30 ? 'FAST!' : gameTicks > 15 ? 'slowing...' : 'easy now';
      gi.textContent = `${spd} · Tap pet to grab!`;
    }
  } else { gi.classList.remove('show'); }
}
