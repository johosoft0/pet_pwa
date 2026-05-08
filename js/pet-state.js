// pet-state.js — PebblePet game logic (port of pet_state.c)

export const STAT_MAX = 100;
export const STAT_START = 70;
const FEED_AMT = 25, PLAY_AMT = 20, HEAL_AMT = 30;
const SLEEP_START = 21, SLEEP_END = 7;
const DIRT_THRESHOLD = 2 * 24 * 60;

export function createPet() {
  return {
    hunger: STAT_START, happiness: STAT_START, health: STAT_START,
    ageDays: 0, lastTick: Date.now(),
    mood: 'HAPPY', anim: 'IDLE', animTicks: 0,
    isAlive: true, idleCounter: 0, isSleeping: false,
    name: '', species: 'Sugar Gldr',
    bgSprite: 'BG_CAGE1', fgSprite: null,
    dirtMinutes: 0, isDirty: false,
  };
}

function clamp(v) { return Math.max(0, Math.min(STAT_MAX, v)); }

export function calcMood(pet) {
  if (!pet.isAlive) return 'DEAD';
  if (pet.health < 30) return 'SICK';
  if (pet.hunger < 30) return 'HUNGRY';
  if (pet.happiness < 30) return 'SAD';
  if (pet.hunger > 60 && pet.happiness > 60 && pet.health > 60) return 'HAPPY';
  return 'CONTENT';
}

export function moodIdle(pet) {
  if (pet.health < 20) return 'DYING';
  if (pet.happiness < 30) return 'CRANKY';
  if (pet.hunger > 80 && pet.happiness > 80 && pet.health > 80) return 'HAPPY';
  return 'IDLE';
}

export function checkSleep(pet) {
  if (!pet.isAlive) return;
  const h = new Date().getHours();
  const should = h >= SLEEP_START || h < SLEEP_END;
  if (should && !pet.isSleeping) {
    pet.isSleeping = true; pet.anim = 'SLEEP'; pet.animTicks = 0; pet.idleCounter = 0;
  } else if (!should && pet.isSleeping) {
    pet.isSleeping = false; pet.anim = moodIdle(pet); pet.animTicks = 0; pet.idleCounter = 0;
  }
  pet.bgSprite = should ? 'BG_CAGE2' : 'BG_CAGE1';
}

export function minuteTick(pet) {
  if (!pet.isAlive) return;
  checkSleep(pet);
  const min = new Date().getMinutes();

  if (pet.isSleeping) {
    if (min % 6 === 0) pet.hunger = clamp(pet.hunger - 1);
    if (min % 6 === 3 && pet.health < STAT_MAX) pet.health = clamp(pet.health + 1);
  } else {
    if (min % 3 === 0) {
      pet.hunger = clamp(pet.hunger - 1);
      pet.happiness = clamp(pet.happiness - 1);
      if (pet.hunger < 20 || pet.happiness < 20) pet.health = clamp(pet.health - 1);
    }
    if (min % 6 === 0 && pet.hunger > 70 && pet.happiness > 70 && pet.health < STAT_MAX)
      pet.health = clamp(pet.health + 1);
  }

  // Dirt accumulation
  if (!pet.isSleeping || min % 2 === 0) pet.dirtMinutes++;
  if (pet.dirtMinutes >= DIRT_THRESHOLD && !pet.isDirty) { pet.isDirty = true; pet.fgSprite = 'DIRT'; }
  if (pet.isDirty && min % 6 === 0) pet.happiness = clamp(pet.happiness - 1);

  // Age
  const d = new Date();
  if (d.getHours() === 0 && d.getMinutes() === 0) pet.ageDays++;

  // Death
  if (pet.health <= 0) { pet.isAlive = false; pet.anim = 'DEAD'; pet.mood = 'DEAD'; return; }

  // Over-cap happiness decay
  if (pet.happiness > STAT_MAX) pet.happiness--;

  pet.mood = calcMood(pet);
}

export function animTick(pet) {
  if (!pet.isAlive) return;

  // Countdown temporary animations
  if (pet.animTicks > 0) {
    pet.animTicks--;
    if (pet.animTicks === 0) {
      pet.anim = pet.isSleeping ? 'SLEEP' : moodIdle(pet);
      pet.idleCounter = 0;
    }
    return;
  }

  if (pet.isSleeping) return;

  // Mood-based idle variant
  const target = moodIdle(pet);
  if (['IDLE', 'CRANKY', 'DYING', 'HAPPY'].includes(pet.anim) && pet.anim !== target)
    pet.anim = target;

  // Idle → run cycle
  if (['IDLE', 'CRANKY', 'DYING', 'HAPPY'].includes(pet.anim)) {
    pet.idleCounter++;
    if (pet.idleCounter >= 30) { pet.anim = 'RUN'; pet.animTicks = 30; pet.idleCounter = 0; }
  }
}

// Actions
export function feed(pet) {
  if (!pet.isAlive) return;
  if (pet.isSleeping) { pet.isSleeping = false; pet.happiness = clamp(pet.happiness - 5); }
  pet.hunger = clamp(pet.hunger + FEED_AMT);
  pet.anim = 'EAT'; pet.animTicks = 16;
  pet.mood = calcMood(pet);
}

export function play(pet) {
  if (!pet.isAlive) return;
  if (pet.isSleeping) { pet.isSleeping = false; pet.happiness = clamp(pet.happiness - 5); }
  pet.happiness = clamp(pet.happiness + PLAY_AMT);
  pet.anim = 'PLAY'; pet.animTicks = 24;
  pet.mood = calcMood(pet);
}

export function heal(pet) {
  if (!pet.isAlive) return;
  pet.health = clamp(pet.health + HEAL_AMT);
  pet.happiness = clamp(pet.happiness - 10);
  pet.anim = 'SLEEP'; pet.animTicks = 10;
  pet.mood = calcMood(pet);
}

export function wash(pet) {
  if (!pet.isAlive) return;
  if (pet.isSleeping) { pet.isSleeping = false; pet.happiness = clamp(pet.happiness - 5); }
  pet.dirtMinutes = 0; pet.isDirty = false; pet.fgSprite = null;
  pet.happiness = clamp(pet.happiness + 10);
  pet.anim = 'BATH'; pet.animTicks = 20;
  pet.mood = calcMood(pet);
}

export function treatSuccess(pet, ticksLeft) {
  if (!pet.isAlive) return;
  const pct = 10 + (ticksLeft * 40) / 40;
  let bonus = Math.round(pet.happiness * pct / 100);
  if (bonus < 15) bonus = 15;
  pet.happiness = Math.min(150, pet.happiness + bonus);
  pet.anim = 'EAT'; pet.animTicks = 16;
  pet.mood = calcMood(pet);
}

export function treatFail(pet) {
  if (!pet.isAlive) return;
  pet.happiness = Math.floor(pet.happiness / 2);
  pet.anim = 'CRANKY'; pet.animTicks = 16;
  pet.mood = calcMood(pet);
}

export function offlineCatchup(pet) {
  const elapsed = Math.floor((Date.now() - pet.lastTick) / 60000);
  if (elapsed <= 0 || !pet.isAlive) return;
  const mins = Math.min(360, elapsed);
  const ticks = Math.floor(mins / 3);
  pet.hunger = clamp(pet.hunger - ticks);
  pet.happiness = clamp(pet.happiness - ticks);
  if (pet.hunger < 20 || pet.happiness < 20) pet.health = clamp(pet.health - Math.floor(ticks / 3));
  pet.dirtMinutes += mins;
  if (pet.dirtMinutes >= DIRT_THRESHOLD && !pet.isDirty) { pet.isDirty = true; pet.fgSprite = 'DIRT'; }
  if (pet.health <= 0) { pet.isAlive = false; pet.anim = 'DEAD'; pet.mood = 'DEAD'; }
  pet.lastTick = Date.now();
}

export function revive(pet) {
  Object.assign(pet, createPet());
  pet.hunger = 50; pet.happiness = 30; pet.health = 30;
}
