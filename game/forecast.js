import { steps, width } from "./terrain.js";
import { adjacent, beasts, foeAt, incoming, pullTargets, shoveDirections } from "./encounters.js";

export const directions = {d:1, s:width, a:-1, w:-width};

function actionName(game, action) {
  if (steps.includes(action)) {
    const target = foeAt(game.place,game.at+action);
    if (target) return `Strike ${beasts[target.kind].name}`;
    return ["Move east","Move south","Move west","Move north"][steps.indexOf(action)];
  }
  if (game.atSeal) {
    if (action === "h") return "Offer herb";
    if (action === "q") return "Burn flare";
    if (action === ".") return `Chant ${game.chant+1}/3`;
  }
  return {".":"Wait", b:"Brace", f:"Shove", r:"Lasso", h:"Heal", q:"Flare"}[action];
}

function consequence(game, next) {
  if (next.outcome) return next.hp ? "Return to camp" : "Fatal";
  if (next.homeward !== game.homeward) return "Avalanche";
  if (next.index !== game.index) return next.place.name;
  if (incoming(next).length) return "Strike incoming";
  if (next.at !== game.at) {
    const tile = game.place.tiles[next.at];
    if (tile === "x") return "Trail snare";
    if (tile === "o") return "Brace restored";
    if (tile === "&" && next.at === game.place.decoy) return "False shrine";
    if (next.atSeal) return "Ash seal";
  }
  if (next.chant > game.chant) return `Verse ${next.chant}/3`;
  if (next.kills > game.kills) return `${next.kills-game.kills} down`;
  if (next.gear.size > game.gear.size) return "Gear acquired";
  if (next.herbs > game.herbs) return "+1 herb";
  if (next.flares > game.flares) return "+1 flare";
  const stunned = next.place.enemies.filter(foe => foe.stun);
  if (stunned.length > 1) return `${stunned.length} stunned`;
  if (stunned.length) return `${stunned[0].kind} ${stunned[0].hp} HP / stun ${stunned[0].stun}`;
  if (next.hp < game.hp) return "Took damage";
  if (adjacent(next)) return "Foe in reach";
  return "Clear";
}

export function forecast(game, aim = "") {
  const rows = [];
  const pulls = pullTargets(game);
  const keys = aim ? [] : [..."wasd.bhq"].map(key => [key]);
  for (const [action,targets] of [["r",[...pulls.keys()]],["f",shoveDirections(game)]]) {
    if (aim && aim !== action) continue;
    if (targets.length > 1 || aim) {
      for (const [key,stride] of Object.entries(directions)) {
        if (targets.includes(stride)) keys.push([action,stride,`${action}+${key}`]);
      }
    } else if (targets.length) keys.push([action]);
  }
  for (const [key,direction,label = key] of keys) {
    const action = directions[key] ?? key;
    const next = Object.assign(Object.create(Object.getPrototypeOf(game)),structuredClone(game));
    if (!next.act(action, direction)) continue;
    let name = actionName(game,action);
    if (direction) {
      const target = key === "r" ? pulls.get(direction) : foeAt(game.place,game.at+direction);
      name += ` ${beasts[target.kind].name}`;
    }
    rows.push({key:label, direction, name, hp:next.hp, focus:next.focus,
      herbs:next.herbs, flares:next.flares, effect:consequence(game,next)});
  }
  return rows;
}
