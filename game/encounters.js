import { distance, route, solid, steps } from "./terrain.js";

export const beasts = {
  M: {name:"Crag ram", damage:4, range:5, move:"Charge"},
  w: {name:"Snow wolf", damage:3, range:2, move:"Pounce"},
  v: {name:"Ash crow", damage:2, range:6, move:"Screech"},
  D: {name:"Frost wyrm", damage:6, range:5, move:"Ice breath"}
};
export const foeAt = (region, at) => region.enemies.find(foe => foe.hp > 0 && foe.at === at);
export const incoming = game => game.place.enemies.filter(foe => foe.intent?.includes(game.at));
export const warded = foe => foe.kind === "v" || foe.kind === "D";
const portal = (region, spot) => "H<>".includes(region.tiles[spot]);

function chargeLine(region, foe, target) {
  const spec = beasts[foe.kind];
  if (distance(target, foe.at) > spec.range) return null;
  const stride = (target - foe.at) / distance(foe.at, target);
  if (!steps.includes(stride)) return null;
  const line = [];
  for (let index = 1; index <= spec.range; index++) {
    const next = foe.at + index * stride;
    if (!region.tiles[next] || solid.includes(region.tiles[next]) || distance(next, foe.at) !== index) break;
    line.push(next);
  }
  return line.includes(target) ? line : null;
}

export function hurt(game, amount, reason) {
  game.hp = Math.max(0, game.hp - amount);
  game.log(`${reason}  -${amount} HP`);
  if (!game.hp) {
    game.cause = reason;
    game.outcome = "Lost on the pass";
  }
}

export function hit(game, foe, power) {
  foe.hp -= power;
  if (foe.hp <= 0) {
    game.kills++;
    game.log(`${beasts[foe.kind].name} vanquished.`);
    if (foe.kind === "D") game.turnBack();
  } else game.log(`${beasts[foe.kind].name}  -${power} HP`);
}

function snared(game, foe) {
  if (game.place.tiles[foe.at] !== "x") return false;
  game.place.tiles[foe.at] = ".";
  foe.stun = 2;
  foe.intent = null;
  hit(game, foe, 3);
  game.log(`${beasts[foe.kind].name} caught in a snare!`);
  return true;
}

export function shove(game, foe) {
  const landing = 2 * foe.at - game.at;
  const tile = game.place.tiles[landing];
  const other = foeAt(game.place, landing);
  foe.intent = null;
  foe.stun = 2;
  if (tile === "~" && foe.kind !== "D") {
    hit(game, foe, foe.hp);
    game.log("The torrent takes your foe!");
  } else if (other || solid.includes(tile) || portal(game.place, landing)) {
    hit(game, foe, 3);
    if (other) hit(game, other, 3);
  } else {
    foe.at = landing;
    hit(game, foe, 1);
    if (foe.hp > 0) snared(game,foe);
  }
}

function resolve(game, foe, guard) {
  const spec = beasts[foe.kind];
  const line = foe.intent;
  foe.intent = null;
  const rush = foe.kind === "M" || foe.kind === "w";
  for (const next of line) {
    if (next === game.at) {
      if (guard && !warded(foe)) {
        hit(game, foe, game.gear.has("U") ? 3 : 2);
        foe.stun = 1;
        game.log("Counter! You held your ground.");
      } else hurt(game, spec.damage, spec.name + " / " + spec.move);
      return;
    }
    const other = foeAt(game.place, next);
    if (other) {
      hit(game, other, spec.damage);
      foe.stun = 1;
      game.log("Crossfire! They hit each other.");
      return;
    }
    if (rush && !portal(game.place, next)) {
      foe.at = next;
      if (snared(game,foe)) return;
    }
  }
  foe.stun = rush ? 2 : 1;
  game.evaded++;
  game.log(`${spec.move} missed. ${spec.name} exposed!`);
}

export function enemyTurn(game, guard) {
  const region = game.place;
  for (const foe of region.enemies) {
    if (foe.hp <= 0 || game.outcome) continue;
    if (foe.stun) {
      foe.stun--;
      continue;
    }
    if (foe.intent) {
      resolve(game, foe, guard);
      continue;
    }
    if (distance(game.at, foe.at) > (foe.kind === "M" ? 7 : 8)) continue;
    foe.intent = chargeLine(region, foe, game.at);
    if (foe.intent) continue;
    const path = route(region, foe.at, game.at, next => !solid.includes(region.tiles[next]) && !foeAt(region, next) && (next === game.at || !portal(region,next)));
    if (path?.length > 1 && path.length <= 12) {
      foe.at = path[0];
      snared(game,foe);
    }
  }
  region.enemies = region.enemies.filter(foe => foe.hp > 0);
}

export function adjacent(game) {
  return game.place.enemies.find(foe => distance(foe.at, game.at) === 1);
}

export function shoveDirections(game) {
  return steps.filter(stride => foeAt(game.place,game.at+stride));
}

export function pullTargets(game) {
  const targets = new Map();
  if (!game.gear.has("R")) return targets;
  for (const enemy of incoming(game)) {
    const range = distance(enemy.at, game.at);
    if (range < 2) continue;
    const direction = (enemy.at-game.at) / range;
    const near = game.at + direction;
    if (!steps.includes(direction) || portal(game.place,near) || foeAt(game.place,near)) continue;
    const current = targets.get(direction);
    if (!current || range < distance(current.at,game.at)) targets.set(direction,enemy);
  }
  return targets;
}

export function lasso(game, direction) {
  if (game.focus < 3) return false;
  const targets = pullTargets(game);
  const stride = direction === undefined ? targets.keys().next().value : direction;
  const foe = targets.get(stride);
  if (!foe) return false;
  game.focus -= 3;
  foe.at = game.at + stride;
  foe.stun = 2;
  foe.intent = null;
  snared(game,foe);
  game.log("Rope tight! Foe pulled within reach.");
  return true;
}
