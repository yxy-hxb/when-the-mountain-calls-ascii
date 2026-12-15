import { column, row, width, height, hazards, equipment } from "./terrain.js";

export const ink = "#0b141c", gold = "#ffcf78", pale = "#f1e8cf", sage = "#95b4b0";
export const mint = "#8bdfb3", red = "#ff8670", ice = "#8ed5ef", border = "#37505a";
export const board = document.querySelector("canvas");
export const pen = board.getContext("2d", {alpha:false});
export const pad = number => String(number).padStart(2,"0");
export const center = spot => [46 + column(spot) * 21, 185 + row(spot) * 23];

export function box(left, top, wide, tall, color) {
  pen.fillStyle = color;
  pen.fillRect(left, top, wide, tall);
}
export function text(words, left, top, size = 16, color = pale, align = "left", weight = 600) {
  pen.font = `${weight} ${size}px "DejaVu Sans Mono", monospace`;
  pen.textAlign = align;
  pen.textBaseline = "middle";
  pen.fillStyle = color;
  pen.fillText(words, left, top);
}
export function panel(left, top, wide, tall, fill = "#101f28", edge = border) {
  box(left, top, wide, tall, edge);
  box(left+1, top+1, wide-2, tall-2, fill);
  for (const across of [left, left+wide-5]) for (const down of [top,top+tall-5]) box(across,down,5,5,"#728b88");
}

function noise(index) {
  const hash = Math.sin(index * 23.147 + 3.89) * 872.344;
  return hash - Math.floor(hash);
}

const print = {
  R:[30,17,17,30,20,18,17], I:[31,4,4,4,4,4,31], M:[17,27,21,21,17,17,17],
  E:[31,16,16,30,16,16,31], F:[31,16,16,30,16,16,16], A:[14,17,17,31,17,17,17], L:[16,16,16,16,16,16,31]
};
function logo() {
  Array.from("RIMEFALL").forEach((letter, index) => {
    for (const [line, bits] of print[letter].entries()) {
      for (let bit = 0; bit < 5; bit++) if (bits & (16 >> bit)) {
        box(25 + index * 34 + bit * 5, 20 + line * 6, 5, 8, "#7a4939");
        box(25 + index * 34 + bit * 5, 18 + line * 6, 5, 6, line < 4 ? pale : gold);
      }
    }
  });
  text("W H E N   T H E   M O U N T A I N   C A L L S", 26, 82, 10, sage);
}

function skyline(homeward) {
  const sky = pen.createLinearGradient(0,0,0,105);
  sky.addColorStop(0,"#101b2c");
  sky.addColorStop(.5, homeward ? "#3f4462" : "#484459");
  sky.addColorStop(1,homeward ? "#7085ac" : "#e58962");
  box(300,0,700,105,sky);
  for (let star = 0; star < 63; star++) {
    text(star%9 === 0 ? "+" : ".", 300+Math.floor(700*noise(star)), Math.floor(noise(star+421)*61), 11, "#b4abb0");
  }
  for (let line = -7; line <= 7; line++) {
    const half = Math.floor(Math.sqrt(56-line*line))*4;
    box(733-half, 49+line*4, half*2, 4, homeward ? ice : line < 0 ? "#ffe79c" : "#ffaf68");
  }
  for (const [peak, start, scale, tint, shade, cap] of [
    [424,36,1.6,"#776078","#453d58","#e7a782"], [839,27,1.7,"#74566b","#413e59","#ebb28a"],
    [538,29,1.75,"#506071","#28384b","#edb897"], [639,6,1.66,"#536376","#233548","#ffe0ae"],
    [790,55,2.05,"#344654","#152838","#c58d77"], [486,59,2.1,"#354653","#192937","#c58d77"]]) {
    for (let down = 0; down + start < 105; down += 5) {
      const span = Math.round(down*scale/5);
      for (let step = -span; step <= span; step++) {
        const across = peak+step*5, top = start+down;
        const fleck = noise(across+top);
        const sunlit = step < Math.sin(down*.16)*down/10;
        const snow = down < 14 + Math.sin(step*1.5)*7 + fleck*8;
        box(across, top, 5, 5, snow ? (sunlit ? cap : "#82919a") : sunlit ? tint : shade);
        if (fleck > .62) text(sunlit ? "/" : "\\", across+2, top+3, 8, snow ? pale : sunlit ? "#82909a" : tint, "center");
      }
    }
  }
  for (let tree = 0; tree < 94; tree++) {
    const across = 300+tree*8, top = Math.floor(98-noise(tree+93)*15-Math.abs(tree-44)*.49);
    box(across,top+8,8,103-top,ink);
    text("A",across+4,top+5,14,ink,"center");
  }
  const fade = pen.createLinearGradient(300,0,1000,0);
  fade.addColorStop(0,ink);
  fade.addColorStop(.2,"#0b141c00");
  fade.addColorStop(.8,"#0b141c00");
  fade.addColorStop(1,ink);
  box(300,0,700,106,fade);
}

const mastheads = [];
export function header(game) {
  const variant = Number(game.homeward);
  if (!mastheads[variant]) {
    skyline(game.homeward);
    logo();
    mastheads[variant] = pen.getImageData(0,0,1000,106);
  } else pen.putImageData(mastheads[variant],0,0);
  text("SEED",1022,31,14,sage);
  text(String(game.seed).padStart(6,"0"),1021,61,22,gold);
  box(1130,24,1,47,border);
  text("TURN",1160,31,14,sage);
  text(String(game.turn).padStart(4,"0"),1159,61,22,pale);
}

function glyph(spot, symbol, color, fill, size = 20) {
  const [across, down] = center(spot);
  if (fill) box(across-10,down-11,21,23,fill);
  text(symbol, across, down, size, color, "center", 700);
}

export function drawMap(game) {
  const area = game.place;
  const woods = game.homeward ? ["#638898", "#476975"] : ["#508c75", "#396955"];
  const threats = new Set(area.enemies.flatMap(foe => foe.intent ?? []));
  for (let spot = 0; spot < width*height; spot++) {
    const tile = area.tiles[spot], speck = noise(spot+game.seed);
    if (tile === "A") glyph(spot, "A", woods[Number(speck>.56)], "#10272a",18);
    else if ("#/\\".includes(tile)) glyph(spot,tile,speck>.54 ? "#526879" : "#3d5367", "#172533",18);
    else if (tile === "~") glyph(spot,"~",speck>.45 ? "#5eafd1" : "#397ea6", "#102e44",19);
    else if (tile === "=") glyph(spot,"=",gold,"#493b2a");
    else if (hazards[tile]) glyph(spot,tile,game.gear.has(hazards[tile]) ? mint : red, "#223943");
    else if (tile === "&") glyph(spot,"&",gold,"#51412a",22);
    else if (tile === "x") glyph(spot,"x",red,"#42252b");
    else if (tile === "o") glyph(spot,"o",mint,"#204842");
    else if ("<>H".includes(tile)) glyph(spot,tile,ink, tile === ">" !== game.homeward ? gold : sage,21);
    else if (area.tracks.has(spot)) glyph(spot, ":", "#c69961",null,15);
    else glyph(spot, tile === ":" ? "." : speck>.95 ? "," : ".", tile === ":" ? "#857b60" : "#425458",null,16);
  }
  if (game.homeward) {
    const [west,water,east] = area.bridges[area.closed];
    glyph(west,"]",red,"#3e2a30");
    glyph(water,"~",ice,"#102e44");
    glyph(east,"[",red,"#3e2a30");
  }
  for (const [place,item] of Object.entries(area.items)) {
    const color = equipment[item] ? ice : item === "+" ? mint : gold;
    glyph(Number(place),item,color,"#213a3d");
  }
  for (const foe of area.enemies) {
    if (foe.intent) {
      const stride = foe.intent[0] - foe.at;
      const arrow = stride === width ? "v" : stride === -width ? "^" : stride > 0 ? ">" : "<";
      for (const next of foe.intent) {
        const snare = area.tiles[next] === "x";
        glyph(next,snare ? "x" : arrow,snare ? gold : red,"#51292c",snare ? 21 : 17);
      }
    }
  }
  for (const foe of area.enemies) {
    glyph(foe.at,foe.kind,foe.stun ? sage : red,foe.stun ? "#25373a" : "#42252b",21);
    if (foe.stun) {
      const [across,down] = center(foe.at);
      text("*", across+9,down-10,13,gold,"center");
    }
  }
  const [across,down] = center(game.at);
  const glow = pen.createRadialGradient(across,down,10,across,down,65);
  glow.addColorStop(0,"#ffbf5350");
  glow.addColorStop(1,"#ffbf5300");
  box(across-65,down-65,130,130,glow);
  box(across-13,down-14,27,29,threats.has(game.at) ? red : "#a9783f");
  box(across-11,down-12,23,25,ink);
  glyph(game.at,"@",ink,gold,21);
}
