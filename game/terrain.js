export const width = 39, height = 17;
export const steps = [1, width, -1, -width];
export const cell = (column, row) => row * width + column;
export const column = position => position % width;
export const row = position => Math.floor(position / width);
export const distance = (first, second) => Math.abs(column(first) - column(second)) + Math.abs(row(first) - row(second));
export const names = ["Juniper Vale", "Stag Crossing", "Glasswater", "Split Spire", "Crow Hollow", "Pale Tarn", "Ember Shelf", "Ghost Stair", "Crown of Ice"];
export const equipment = {
  U: ["Crampons", "Cross ice", "*"],
  R: ["Silk rope", "Span rifts", "|"],
  L: ["Sun lamp", "Pierce fog", "%"]
};
export const quests = ["Recover the Sun Bell", "Break the Ash Curse", "Drive out the Wyrm"];
export const hazards = {"*":"U", "|":"R", "%":"L"};
export const solid = "#A/\\~";

function dice(seed) {
  let value = seed >>> 0;
  return limit => {
    value = (Math.imul(value, 1664525) + 1013904223) >>> 0;
    return Math.floor(value / 4294967296 * limit);
  };
}

export function route(region, start, end, accepts) {
  const queue = [start], previous = new Map([[start, null]]);
  for (let index = 0; index < queue.length; index++) {
    const here = queue[index];
    if (here === end) {
      const result = [];
      for (let cursor = end; cursor !== start; cursor = previous.get(cursor)) result.push(cursor);
      return result.reverse();
    }
    for (const stride of steps) {
      const next = here + stride;
      if (!previous.has(next) && region.tiles[next] && distance(here, next) === 1 && accepts(next)) {
        queue.push(next);
        previous.set(next, here);
      }
    }
  }
  return null;
}

export function generatePass(seed) {
  const roll = dice(seed ^ 78173);
  const quest = seed % 3;
  const high = roll(2) === 1;
  const regions = names.map((name, index) => {
    const tiles = [], items = {}, enemies = [], tracks = new Set();
    const west = cell(2, 8), east = cell(36, 8);
    const upper = 4 + roll(3), lower = 10 + roll(3);
    const river = 17 + roll(5);
    const gate = ["=", "=", "*", "*", "|", "|", "%", "%", "%"][index];
    const bridges = [[], []];
    const bend = Array.from({length:height}, (_, line) => river + Math.round(Math.sin(line * .58 + index) * 1.5));
    for (let line = 0; line < height; line++) {
      for (let across = 0; across < width; across++) {
        const rim = Math.min(line, height - 1 - line, across, width - 1 - across);
        const stone = index > 5 || (line < 8) === (across < river);
        const rock = ["/", "#", "\\", "#"][roll(4)];
        const trees = stone ? rock : "A";
        const clump = Math.sin(across * .65 + line * .25) + Math.cos(line + index);
        let tile = rim < 1 + roll(3) || clump > 1.1 || roll(19) === 0 ? trees : ".";
        if (Math.abs(across - bend[line]) <= 1) tile = "~";
        tiles.push(tile);
      }
    }
    const carve = (across, line, value = ".") => {
      if (Math.abs(across - bend[line]) > 1) tiles[cell(across, line)] = value;
    };
    for (const [lane, line] of [upper, lower].entries()) {
      const left = 5 + roll(7), right = 27 + roll(6);
      for (let across = left; across <= right; across++) {
        carve(across, line, ":");
        carve(across, line + (lane ? -1 : 1));
      }
      for (let across = bend[line] - 1; across <= bend[line] + 1; across++) {
        const span = cell(across, line);
        bridges[lane].push(span);
        tiles[span] = gate;
      }
      for (let vertical = Math.min(8, line); vertical <= Math.max(8, line); vertical++) {
        carve(left, vertical, ":");
        carve(right, vertical, ":");
        carve(34, vertical);
      }
      for (let across = 31; across <= 35; across++) carve(across, line);
    }
    for (let across = 2; across <= 36; across++) carve(across, 8, ":");
    for (let line = upper; line <= lower; line++) {
      carve(8, line);
      carve(26, line);
    }
    for (const line of [7, 9]) for (let across = 3; across <= 12; across++) carve(across, line);
    tiles[west] = index ? "<" : "H";
    if (index < 8) tiles[east] = ">";
    const objective = cell(34, high ? upper : lower);
    const decoy = cell(34, high ? lower : upper);
    if (index === 8) {
      tiles[objective] = "&";
      tiles[decoy] = "&";
    }
    const kit = ["U", "", "R", "", "L"][index];
    const traps = [cell(6,8), cell(28 + index%3, index%2 ? upper : lower)];
    const spring = cell(8, index%2 ? 7 : 9);
    for (const spot of traps) tiles[spot] = "x";
    tiles[spring] = "o";
    if (kit) items[cell(8, upper)] = kit;
    items[cell(8, lower)] = "+";
    items[cell(26, 8)] = index % 2 ? "+" : "!";
    const add = (at, kind) => enemies.push({at, kind, hp: kind === "D" ? 9 : kind === "w" ? 3 : 4, stun:0, intent:null});
    add(cell(11, 8), index % 3 === 2 ? "w" : "M");
    add(cell(27, roll(2) ? upper : lower), index % 2 ? "M" : "w");
    if (index > 2) add(cell(32, 8), "v");
    if (index === 8 && quest === 2) add(objective, "D");
    return {index, name, tiles, tracks, items, enemies, bridges, west, east, objective, decoy, gate, upper, lower};
  });
  return {regions, quest, high};
}
