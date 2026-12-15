import assert from "node:assert/strict";
import { Expedition } from "./game/expedition.js";
import { solid, steps, route, hazards, generatePass, distance } from "./game/terrain.js";
import { adjacent, incoming, warded, foeAt, pullTargets } from "./game/encounters.js";

export function plan(game) {
  const area = game.place;
  const danger = incoming(game);
  if (game.atSeal) return danger.length && game.flares ? "q" : ".";
  if (danger.length === 1 && !warded(danger[0]) && danger[0].intent.slice(0,danger[0].intent.indexOf(game.at)).some(spot => area.tiles[spot] === "x")) return ".";
  if (danger.length && !game.recovery && game.focus >= 2 && !danger.some(warded)) return "b";
  if (danger.length && !adjacent(game) && game.focus >= 3 && pullTargets(game).size) return "r";
  if (danger.length) {
    const dodge = steps.find(stride => {
      const next = game.at+stride;
      return ".:".includes(area.tiles[next]) && !foeAt(area,next) && !danger.some(foe => foe.intent.includes(next));
    });
    if (dodge) return dodge;
  }
  if (danger.length && game.flares) return "q";
  if (game.hp <= 11 && game.herbs && !danger.length) return "h";
  const target = adjacent(game);
  if (target) return target.at - game.at;
  const kit = Object.keys(area.items).find(spot => "URL".includes(area.items[spot]));
  const goal = game.homeward ? area.west : kit ? Number(kit) : game.index !== 8 ? area.east : game.quest === 2 ? area.enemies.find(foe => foe.kind === "D").at : area.objective;
  const path = route(area,game.at,goal, spot => {
    const tile = area.tiles[spot];
    return !solid.includes(tile) && (spot === goal || !"<>&".includes(tile)) && (!hazards[tile] || game.gear.has(hazards[tile]));
  });
  assert.ok(path?.length, `Blocked at ${game.seed} turn ${game.turn} in ${area.name} from ${game.at} to ${goal}`);
  return path[0] - game.at;
}

export function journey(seed) {
  const game = new Expedition(seed), keys = [];
  const stages = {};
  const visits = new Set();
  while (!game.outcome && game.turn < 1200) {
    visits.add(game.index);
    if (game.index === 4 && incoming(game).length && game.gear.size === 3) stages.pass ??= game.turn;
    if (game.index === 8 && !game.homeward && distance(game.at,game.place.objective) <= 4) {
      stages.crown ??= game.turn;
      if (incoming(game).some(warded) && adjacent(game)) stages.duel ??= game.turn;
    }
    if (game.index === 6 && game.homeward && game.place.bridges[1-game.place.closed].includes(game.at)) stages.return ??= game.turn;
    const action = plan(game);
    let key = steps.includes(action) ? "dsaw"[steps.indexOf(action)] : action;
    if (action === "r") {
      const pulls = pullTargets(game);
      if (pulls.size > 1) key += "dsaw"[steps.indexOf(pulls.keys().next().value)];
    }
    keys.push(key);
    assert.ok(game.act(action), `Invalid move ${action} in ${game.place.name}`);
    assert.ok(!game.place.enemies.some(foe => foe.at === game.at));
  }
  assert.equal(visits.size,9);
  assert.equal(game.gear.size,3);
  assert.equal(game.outcome,"Home before dawn",`Seed ${seed} / ${game.turn} / ${game.cause}`);
  assert.equal(game.back,8);
  assert.equal(game.act(1),false);
  return {keys,stages,turn:game.turn,hp:game.hp,kills:game.kills};
}

export function topology(seed) {
  const pass = generatePass(seed);
  const collected = new Set();
  for (const area of pass.regions) {
    const passable = spot => {
      const tile = area.tiles[spot];
      return !solid.includes(tile) && (!hazards[tile] || collected.has(hazards[tile]));
    };
    for (const [spot,item] of Object.entries(area.items)) {
      if (!"URL".includes(item)) continue;
      assert.ok(route(area,area.west,Number(spot),passable), `Unreachable ${item} in ${area.name} on seed ${seed}`);
      collected.add(item);
    }
    for (const blocked of area.bridges) {
      const open = spot => passable(spot) && !blocked.includes(spot);
      const departure = area.index === 8 ? area.objective : area.east;
      const homeward = spot => open(spot) && spot !== area.decoy && spot !== area.east;
      assert.ok(route(area,departure,area.west,homeward), `No return through ${area.name} on seed ${seed}`);
      for (const goal of [area.east,...Object.keys(area.items).map(Number),...area.index === 8 ? [area.objective, area.decoy] : []]) {
        assert.ok(route(area,area.west,goal,open), `Broken pass ${area.name} on seed ${seed}`);
      }
    }
    if (area.index >= 2) assert.equal(route(area,area.west,area.east,spot => !solid.includes(area.tiles[spot]) && !hazards[area.tiles[spot]]),null);
  }
  assert.deepEqual([...collected],["U","R","L"]);
}
