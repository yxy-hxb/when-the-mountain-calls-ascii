import { equipment, hazards, solid, steps, names } from "./terrain.js";
import { beasts, incoming, adjacent, foeAt, warded, pullTargets, shoveDirections } from "./encounters.js";
import { ink, gold, pale, sage, red, mint, ice, border, box, panel, text, pad, header, drawMap } from "./atlas.js";
import { survey } from "./survey.js";

function journal(game) {
  const area = game.place;
  panel(24,110,842,469,"#101c23");
  box(26,112,838,50,"#192c34");
  text(`REGION ${pad(game.index+1)}/09`,44,138,16,gold);
  text(area.name,203,138,24,pale);
  text(`${1820+315*game.index} m`,670,138,16,sage,"right");
  text(game.homeward ? "<< DESCENT" : "ASCENT >>",846,138,17,game.homeward ? ice : mint,"right");
  drawMap(game);
  panel(882,110,374,611);
  text("EXPEDITION",905,140,16,sage);
  text(game.homeward ? "RETURN" : "OUTBOUND",1232,140,15,gold,"right");
  for (let index = 0; index < 9; index++) {
    const left = 906+index*37;
    const visited = index < game.index || game.homeward;
    const fill = index === game.index ? gold : visited ? "#39655d" : "#233943";
    if (index < 8) box(left+27,180,10,2,visited ? mint : border);
    box(left,167,28,28,fill);
    text(index+1,left+14,182,16,index === game.index ? ink : visited ? mint : sage,"center");
  }
  text(game.homeward ? "QUEST COMPLETE" : "QUEST  /  TRUE CLUE",905,229,14,game.homeward ? mint : gold);
  text(game.title,905,258,21,pale);
  text(game.homeward ? "<  Return to H in region 1" : game.clue,905,291,17,ice);
  text(game.homeward ? `${area.closed ? "South" : "North"} bridge gone / use ${area.closed ? "north" : "south"}` : ["holds the bell. Bring it home.", "holds the seal. Break it there.", "marks the lair. Defeat the wyrm."][game.quest],905,316,15,sage);
  box(905,341,327,1,border);
  for (const [order,label,value,limit,color] of [[0,"HEALTH",game.hp,18,red],[1,"FOCUS",game.focus,5,ice]]) {
    const top = 370 + order*38;
    text(label,905,top,15,pale);
    const unit = 178/limit;
    for (let index = 0; index < limit; index++) box(979+Math.floor(index*unit),top-7,Math.floor(unit)-2,14,index < value ? color : "#2a424b");
    text(`${value}/${limit}`,1232,top,16,color,"right");
  }
  box(905,433,327,1,border);
  text("TRAIL GEAR",905,462,15,sage);
  text(`${game.gear.size}/3`,1232,462,15,sage,"right");
  Object.entries(equipment).forEach(([symbol,[name,effect,terrain]], index) => {
    const top = 500 + index*40;
    const worn = game.gear.has(symbol);
    const active = area.gate === terrain;
    box(905,top-14,28,28,worn ? "#284c45" : "#203642");
    text(symbol,919,top+1,18,worn ? mint : ice,"center");
    text(name,945,top,17,worn ? pale : sage);
    text(worn ? `${terrain} ${effect}` : `In region ${index*2+1}`,1232,top,14,active ? gold : worn ? mint : sage,"right");
  });
  box(905,611,327,1,border);
  text(`[H] Herbs  x${game.herbs}`,905,644,17,mint);
  text(game.atSeal ? "Offer to seal" : "+7 HP",1232,644,15,sage,"right");
  text(`[Q] Flares x${game.flares}`,905,684,17,gold);
  text(`Stun ${game.gear.has("L") ? 9 : 6} tiles`,1232,684,15,sage,"right");
}

function choices(game) {
  const threats = incoming(game);
  const target = adjacent(game);
  const foe = threats[0] ?? target;
  const alert = threats.length > 0;
  panel(24,595,842,126,alert ? "#2a1e25" : "#101f28", alert ? "#b66256" : border);
  if (game.atSeal) {
    text("&  BREAK THE ASH SEAL",45,622,19,gold);
    text(alert ? "INCOMING STRIKE" : "CHOOSE AN OFFERING",844,622,17,alert ? red : sage,"right");
    text("[H] Give herb",45,662,18,game.herbs ? mint : sage);
    text("Break seal / no heal",45,692,15,pale);
    text("[Q] Burn flare",317,662,18,game.flares ? gold : sage);
    text("Break seal + stun",317,692,15,pale);
    text(`[.] Chant  ${game.chant}/3`,585,662,18,ice);
    text("Wait 3 turns in a row",585,692,15,pale);
    return;
  }
  if (foe) {
    const spec = beasts[foe.kind];
    const caught = enemy => !warded(enemy) && enemy.intent.slice(0,enemy.intent.indexOf(game.at)).some(spot => game.place.tiles[spot] === "x");
    const damage = threats.reduce((sum, enemy) => sum+(caught(enemy) ? 0 : beasts[enemy.kind].damage),0);
    const bait = alert && damage === 0;
    text(`${foe.kind}  ${spec.name.toUpperCase()}  /  ${foe.hp} HP`,45,622,19,red);
    text(bait ? "CHARGE NEXT TURN  /  SNARE IN PATH" : alert ? `${threats.length > 1 ? "CROSSFIRE" : spec.move.toUpperCase()} NEXT TURN   -${damage} HP` : foe.stun ? `STUNNED  ${foe.stun}T` : "IN REACH",844,622,18,alert ? red : mint,"right");
    const sidestep = steps.filter(stride => {
      const next = game.at + stride;
      return game.place.tiles[next] !== "x" && !solid.includes(game.place.tiles[next]) && !foeAt(game.place,next) && !threats.some(enemy => enemy.intent.includes(next)) && (!hazards[game.place.tiles[next]] || game.gear.has(hazards[game.place.tiles[next]]));
    });
    const dodge = sidestep.map(stride => ["D","S","A","W"][steps.indexOf(stride)]).join("/");
    const immune = threats.some(warded);
    const pulls = pullTargets(game).size;
    const brace = immune ? "Pierces guard" : game.recovery ? `Recover ${game.recovery} turns` : `Block + hit ${game.gear.has("U") ? 3 : 2} / -2 FP`;
    const actions = [
      alert ? [dodge ? `[${dodge}] Evade` : "No safe step", "Leave the red lane"] : ["[MOVE] Strike", `Deal ${foe.stun ? 4 : 2} damage`],
      bait ? ["[.] Bait into x", "Snare hits 3 + stun"] : ["[B] Brace", brace,game.focus >= 2 && alert && !game.recovery && !immune],
      target ? ["[F] Shove", shoveDirections(game).length > 1 ? "Pick a foe / -1 FP" : "Push + stun / -1 FP", game.focus > 0] : pulls ? ["[R] Lasso", pulls > 1 ? "Pick a foe / -3 FP" : "Pull + stun / -3 FP",game.focus >= 3] : ["[Q] Flare", "Stun 3 turns / -1 !", game.flares > 0]
    ];
    actions.forEach(([label,detail,ready], index) => {
      const left = 45+index*271;
      if (index) box(left-16,650,1,51,border);
      text(label,left,663,18,ready === false ? sage : gold);
      text(detail,left,691,15,ready === false ? sage : pale);
    });
  } else {
    text(game.homeward ? "AVALANCHE  /  RETURN TRAIL" : "TRAIL LOG",45,624,16,game.homeward ? ice : gold);
    text(`FOES DOWN  ${pad(game.kills)}`,842,624,15,sage,"right");
    text(game.history[0],45,659,19,pale);
    text(game.history[1] ?? "@ You    > Climb    + Herb    ! Flare    ~ River    = Bridge",45,693,16,sage);
  }
}

function preview(game, options, aiming) {
  const top = 400 - (174 + options.length*40)/2;
  box(0,0,1280,800,"#07101bc4");
  panel(25,top,840,174+options.length*40,"#101f28",ice);
  text(aiming ? `${aiming.toUpperCase()} DIRECTION` : "NEXT TURN",50,top+36,24,ice);
  text("AFTER YOUR MOVE AND ALL ENEMY ACTIONS",839,top+36,15,sage,"right");
  const columns = [50,108,326,397,481,565,655];
  ["KEY","ACTION","HP","FOCUS","HERBS","FLARES","RESULT"].forEach((label,index) => text(label,columns[index],top+79,15,sage));
  for (const [index,row] of options.entries()) {
    const line = top+116+index*40;
    if (index%2 === 0) box(43,line-18,804,36,"#192c34");
    const key = aiming ? row.key.slice(-1) : row.key;
    const values = [`[${key.toUpperCase()}]`,row.name,row.hp,row.focus,row.herbs,row.flares,row.effect];
    const before = [null,null,game.hp,game.focus,game.herbs,game.flares,null];
    values.forEach((value,column) => {
      let color = pale;
      if (column === 0) color = gold;
      else if (column === 6) color = row.hp ? ice : red;
      else if (typeof value === "number" && value !== before[column]) color = value < before[column] ? red : mint;
      text(value,columns[column],line,column === 6 ? 15 : 17,color);
    });
  }
  const hint = aiming ? `Choose a direction to ${aiming}.   [ESC] Cancel without spending a turn` : "Choose a listed key to act.   [P / ESC] Cancel without spending a turn";
  text(hint,50,top+140+options.length*40,16,gold);
}

function trailMap(game) {
  box(0,0,1280,800,"#07101bc4");
  panel(160,80,960,640,"#101f28",ice);
  text("TRAIL SURVEY",193,126,27,ice);
  text(game.homeward ? "<  RETURN TO JUNIPER VALE" : "CLIMB TO THE CROWN  >",1085,126,17,gold,"right");
  const columns = [193,253,439,531,628,800,907,995];
  ["NO.","REGION","NORTH","SOUTH","CROSSING","PACKS","SPRING","GEAR"].forEach((label,index) => text(label,columns[index],180,15,sage));
  survey(game).forEach((region,index) => {
    const line = 221+index*44, current = index === game.index;
    if (current || index%2 === 0) box(182,line-20,914,40,current ? "#31403a" : "#192c34");
    text(current ? "@" : pad(index+1),columns[0],line,18,current ? gold : sage);
    if (!region) return text("Unexplored",columns[1],line,17,sage);
    text(region.name,columns[1],line,17,current ? gold : pale);
    region.bridges.forEach((state,lane) => text(state,columns[2+lane],line,16,state === "Lost" ? red : mint));
    text(region.blocked ? `Need ${region.crossing}` : region.crossing,columns[4],line,16,region.blocked ? red : pale);
    text(region.supplies,columns[5],line,17,gold);
    text(region.spring ? "o" : "-",columns[6],line,17,mint);
    text(region.gear,columns[7],line,16,ice);
  });
  box(190,606,900,1,border);
  text("@ You    + Herb    ! Flare    o Spring    ]~[ Broken bridge",193,642,17,pale);
  text("[M / ESC] Back to the pass",193,684,17,gold);
  text("No turns spent",1085,684,16,sage,"right");
}

function overlay(title, rows, footer, color) {
  box(0,0,1280,800,"#07101bc4");
  const tall = 180 + rows.length*36, top = 400-tall/2;
  panel(263,top,754,tall,"#101f28",color);
  text(title,640,top+54,32,color,"center");
  box(310,top+92,660,1,border);
  rows.forEach((line,index) => text(line,640,top+125+36*index,18,pale,"center"));
  text(footer,640,top+tall-35,17,gold,"center");
}

export function render(game, menu, draft, options) {
  box(0,0,1280,800,ink);
  header(game);
  journal(game);
  choices(game);
  text("[WASD / ARROWS] Move & strike   [.] Wait   [B] Brace   [F] Shove   [P] Preview   [M] Map   [?] Guide   [N] New seed",26,750,16,pale);
  text("RIMEFALL  /  Original ASCII art & design by Pass Studio",26,782,13,sage);
  text("TURN-BASED   +   PERMADEATH",1254,782,13,sage,"right");
  if (menu === "forecast" || menu === "shove" || menu === "lasso") preview(game, options, menu === "forecast" ? "" : menu);
  else if (menu === "map") trailMap(game);
  else if (menu === "guide") overlay("Field guide", [
    "P previews the next turn. Escape cancels at no cost.",
    "Move on dots. Bump a foe for 2 damage, 4 if stunned.",
    "Red arrows strike next turn. Sidestep to bait a miss.",
    "B counters rams and wolves. U adds 1 damage. Rest 4 turns.",
    "Crows and wyrms pierce guard. R pulls one attacker for 3 FP.",
    "With multiple targets, aim R or F using a direction key.",
    "F shoves. If surrounded, pick a direction. Walls deal 3.",
    "Move for 1 focus or wait for 2. Q stuns in 6 steps, L in 9.",
    "H heals 7. Walk onto + herbs, ! flares and U R L gear.",
    "U crosses * ice. R spans | rifts. L clears % fog.",
    "x snares hurt you for 2 or stun a foe for 3 damage.",
    "o springs restore focus and clear brace recovery.",
    "Use > east to ascend and < west to return to camp H.",
    "Click a tile to hike. Danger interrupts your route.",
    "M ram    w wolf    v crow    D wyrm    & shrine"
  ], "[ESC] Back to the pass", mint);
  else if (menu === "seed") overlay("New expedition", ["Enter 1-6 digits or leave blank for a random pass.",`Seed   ${draft}_`,"Starting ends your current run."], "[ENTER] Start       [ESC] Cancel", ice);
  else if (game.outcome) overlay(game.outcome.toUpperCase(), [
    `${game.hp ? "VICTORY" : "PERMADEATH"}   /   ${game.title}`,
    game.hp ? "Nine regions crossed. The valley lights burn again." : `${game.cause} at ${names[game.index]} / region ${game.index+1}`,
    `Seed ${game.seed}   /   ${game.turn} turns   /   ${game.hp} HP left`,
    `${game.kills} foes down   /   ${game.evaded} dodges   /   ${game.gear.size} gear`
  ], "[R] Replay this seed      [N] New expedition", game.hp ? mint : red);
}
