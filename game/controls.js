import { width, height, cell, solid, route, distance, hazards } from "./terrain.js";
import { Expedition } from "./expedition.js";
import { foeAt, pullTargets, shoveDirections } from "./encounters.js";
import { board } from "./atlas.js";
import { render } from "./hud.js";
import { directions, forecast } from "./forecast.js";

const bindings = {...directions, arrowup:-width, arrowdown:width, arrowleft:-1, arrowright:1, " ":"."};
const query = new URLSearchParams(location.search).get("seed");
export let game = new Expedition(/^\d{1,6}$/.test(query) ? Number(query) : 742803);
let menu = "", draft = "", hike, options;
addEventListener("blur", () => clearTimeout(hike));
function paint() {
  render(game, menu, draft, options);
  board.setAttribute("aria-label", `[${game.turn}] ${game.place.name}. ${game.hp} HP. ${menu || game.outcome || game.history[0]}`);
}
addEventListener("keydown", event => {
  if (event.altKey || event.ctrlKey || event.metaKey) return;
  const key = event.key.toLowerCase();
  clearTimeout(hike);
  if (key === "escape") menu = "";
  else if (menu === "seed") {
    if (/^\d$/.test(key) && draft.length < 6) draft += key;
    if (key === "backspace") draft = draft.slice(0,-1);
    if (key === "enter") {
      game = new Expedition(draft ? Number(draft) : Math.floor(Math.random()*1000000));
      menu = "";
    }
  } else if (menu === "map") {
    if (key === "m" && !event.repeat) menu = "";
  } else if (!menu && key === "m" && !game.outcome && !event.repeat) menu = "map";
  else if (menu === "shove" || menu === "lasso") {
    const direction = bindings[key];
    const action = menu === "shove" ? "f" : "r";
    if (direction && options.some(row => row.direction === direction) && game.act(action,direction)) menu = "";
  } else if (!game.outcome && menu !== "guide" && (
    (key === "f" && game.focus && shoveDirections(game).length > 1) ||
    (key === "r" && game.focus >= 3 && pullTargets(game).size > 1)
  )) {
    menu = key === "f" ? "shove" : "lasso";
    options = forecast(game,key);
  } else if (key === "p" && !game.outcome && menu !== "guide") {
    if (!event.repeat) {
      menu = menu ? "" : "forecast";
      if (menu) options = forecast(game);
    }
  } else if (menu === "forecast") {
    const action = bindings[key] ?? key;
    if (options.some(row => (directions[row.key] ?? row.key) === action) && game.act(action)) menu = "";
  } else if (key === "?" || key === "/") menu = menu ? "" : "guide";
  else if (menu) return;
  else if (key === "n") { menu = "seed"; draft = ""; }
  else if (key === "r" && game.outcome) game = new Expedition(game.seed);
  else if (!game.outcome) game.act(bindings[key] ?? key);
  event.preventDefault();
  paint();
});

board.addEventListener("click", event => {
  clearTimeout(hike);
  if (menu || game.outcome) return;
  const bounds = board.getBoundingClientRect();
  const across = Math.round(((event.clientX-bounds.left)*1280/bounds.width-46)/21);
  const down = Math.round(((event.clientY-bounds.top)*800/bounds.height-185)/23);
  if (across < 0 || across >= width || down < 0 || down >= height) return;
  const target = cell(across,down), area = game.place;
  const path = route(area, game.at, target, spot => {
    const tile = area.tiles[spot];
    const unsafe = "<>&x".includes(tile) || foeAt(area,spot) || area.enemies.some(foe => foe.intent?.includes(spot));
    return !solid.includes(tile) && (spot === target || !unsafe) && (!hazards[tile] || game.gear.has(hazards[tile]));
  });
  if (!path?.length) return;
  function step() {
    if (!game.act(path.shift()-game.at)) return;
    paint();
    if (path.length && !game.outcome && game.place === area && !area.enemies.some(foe => foe.intent || distance(foe.at,game.at) <= 5)) hike = setTimeout(step,70);
  }
  step();
});
paint();
