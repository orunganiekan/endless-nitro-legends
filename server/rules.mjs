// What a believable score looks like. These numbers mirror the game in src/game/racer.ts and
// src/game/cars.ts: if the game's speeds, coin rate or multipliers change, change them here too.

export const MAX_LEVEL = 10;
export const CAR_SPEED = { 1: 0, 2: 55, 3: 100, 4: 150, 5: 210, 6: 280 };

/** A run shorter than this cannot have a score worth posting (the car starts with 1.4 s of grace). */
export const MIN_RUN_SECONDS = 3;
/** Longest run we accept, in seconds. A ticket older than this is refused. */
export const MAX_RUN_SECONDS = 15 * 60;

/** The most a run of `seconds` could score for this car and level, assuming a season pass and boost the whole way. */
export function maxScore(car, level, seconds) {
  const topSpeed = (250 + CAR_SPEED[car] + level * 12 + 260) * 1.45;
  const distance = topSpeed * seconds;
  // Coins: at most 6 every 2.2 s at 14 points, plus a pick-up every 7 s at up to 20. Rounded up.
  const bonus = 45 * seconds + 100;
  const mult = 1 + level * 0.1 + 0.25;
  return Math.floor((distance * 0.9 + bonus) * mult);
}

export function cleanName(raw) {
  // eslint-disable-next-line no-control-regex
  const name = String(raw ?? "").replace(/[\u0000-\u001f\u007f<>]/g, "").replace(/\s+/g, " ").trim().slice(0, 20);
  return name;
}

/** The key two spellings of the same racer share: case, spaces and the short "0x12…ab" form ignored. */
export function racerKey(name) {
  return name.toLowerCase().replace(/[\s…\.]/g, "");
}

/** Returns null when the claim is believable, or a short reason when it is not. */
export function checkRun({ score, car, level, seconds }) {
  if (!Number.isInteger(score) || score <= 0) return "This run had no score to post.";
  if (!Number.isInteger(car) || !(car in CAR_SPEED)) return "Unknown car.";
  if (!Number.isInteger(level) || level < 0 || level > MAX_LEVEL) return "Unknown level.";
  if (seconds < MIN_RUN_SECONDS) return "That run was too short to post.";
  if (seconds > MAX_RUN_SECONDS) return "That run is too old to post. Race again and post right away.";
  if (score > maxScore(car, level, seconds)) return "That score is higher than this run could have earned.";
  return null;
}
