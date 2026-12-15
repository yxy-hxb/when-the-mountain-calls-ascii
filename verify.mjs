import assert from "node:assert/strict";
import { Expedition } from "./game/expedition.js";
import { generatePass, cell, width, hazards, equipment, route, solid } from "./game/terrain.js";
import { incoming, foeAt, pullTargets } from "./game/encounters.js";
import { journey, topology, plan } from "./traverse.mjs";
import { directions, forecast } from "./game/forecast.js";
import { survey } from "./game/survey.js";

function threatened() {
  const game = new Expedition(742803);
  game.place.tiles[cell(6,8)] = ".";
  for (let step = 0; step < 3; step++) game.act(1);
  assert.equal(incoming(game).length,1);
  return game;
}

function combat() {
  const bait = new Expedition(742803);
  for (let step = 0; step < 3; step++) bait.act(1);
  bait.act(".");
  assert.equal(bait.hp,18);
  assert.equal(bait.place.tiles[cell(6,8)],".");
  assert.equal(foeAt(bait.place,cell(6,8)).hp,1);
  bait.act(1);
  assert.equal(bait.kills,1);
  bait.focus = 0;
  bait.recovery = 4;
  bait.at = cell(8,8);
  bait.act(width);
  assert.equal(bait.focus,5);
  assert.equal(bait.recovery,0);
  const wait = threatened();
  wait.act(".");
  assert.equal(wait.hp,14);
  const evade = threatened();
  evade.act(-width);
  assert.equal(evade.evaded,1);
  assert.equal(evade.hp,18);
  const guard = threatened();
  guard.act("b");
  assert.equal(guard.focus,3);
  assert.equal(guard.hp,18);
  assert.equal(guard.recovery,4);
  assert.equal(guard.act("b"),false);
  assert.equal(guard.turn,4);
  guard.act(1);
  assert.equal(guard.kills,1);
  const pierce = threatened();
  incoming(pierce)[0].kind = "v";
  pierce.act("b");
  assert.equal(pierce.hp,16);
  const rope = threatened();
  assert.equal(rope.act("r"),false);
  rope.gear.add("R");
  assert.ok(rope.act("r"));
  assert.equal(foeAt(rope.place,rope.at+1).stun,1);
  assert.equal(rope.focus,2);
  const flare = threatened();
  flare.act("q");
  assert.equal(flare.flares,0);
  assert.equal(flare.place.enemies[0].stun,3);
  assert.equal(flare.act("q"),false);
  const shove = threatened();
  shove.act(".");
  shove.place.tiles[shove.at+2] = "~";
  shove.act("f");
  assert.equal(shove.kills,1);
  assert.equal(shove.hp,14);
  const lost = threatened();
  for (let turn = 0; turn < 30; turn++) lost.act(".");
  assert.equal(lost.outcome,"Lost on the pass");
  const ending = structuredClone(lost);
  for (const action of [1,-width,"h","b","q","f","."]) assert.equal(lost.act(action),false);
  assert.deepEqual(structuredClone(lost),ending);
}

function equipmentGates() {
  for (const index of [2,4,6]) {
    const game = new Expedition(310);
    game.index = index;
    const bridge = game.place.bridges[0];
    game.at = bridge[0]-1;
    assert.equal(game.act(1),false);
    assert.equal(game.turn,0);
    const need = hazards[game.place.gate];
    assert.ok(game.history[0].includes(equipment[need][0]));
    game.gear.add(need);
    assert.ok(game.act(1));
    assert.equal(game.at,bridge[0]);
  }
}

function summit(seed) {
  const game = new Expedition(seed);
  const repeat = generatePass(seed);
  assert.deepEqual(repeat.regions,game.regions);
  game.index = 8;
  const crown = game.place;
  assert.equal(crown.objective,cell(34,game.high ? crown.upper : crown.lower));
  assert.ok(game.clue.includes(game.high ? "north" : "south"));
  assert.equal(!!foeAt(crown,crown.objective),game.quest === 2);
  game.at = crown.decoy-1;
  game.act(1);
  assert.equal(game.hp,13);
  assert.equal(game.homeward,false);
  game.turnBack();
  for (const region of game.regions) {
    assert.ok(region.bridges[region.closed].every(spot => region.tiles[spot] === "~"));
    assert.ok(route(region,region.east,region.west,spot => !solid.includes(region.tiles[spot])));
    assert.ok(region.enemies.every(foe => !solid.includes(region.tiles[foe.at])));
    assert.equal(new Set(region.enemies.map(foe => foe.at)).size,region.enemies.length);
  }
}

function testPreview(game) {
  const snapshot = structuredClone(game);
  const options = forecast(game);
  assert.deepEqual(structuredClone(game),snapshot);
  for (const key of "wasd.bfrhq") {
    const actual = Object.assign(new Expedition(game.seed),structuredClone(snapshot));
    const accepted = actual.act(directions[key] ?? key);
    const option = options.find(row => row.key === key);
    assert.equal(!!option,accepted);
    if (!accepted) continue;
    for (const field of ["hp","focus","herbs","flares"]) assert.equal(option[field],actual[field]);
    if (!actual.hp) assert.equal(option.effect,"Fatal");
    if (actual.homeward !== game.homeward) assert.equal(option.effect,"Avalanche");
  }
  return options;
}

function previewCases() {
  const trail = new Expedition(742803);
  trail.place.enemies = [];
  trail.at = cell(5,8);
  const trap = testPreview(trail).find(row => row.key === "d");
  assert.equal(trap.effect,"Trail snare");
  assert.equal(trap.hp,16);
  trail.at = cell(8,8);
  trail.recovery = 4;
  trail.focus = 0;
  const spring = testPreview(trail).find(row => row.key === "s");
  assert.equal(spring.effect,"Brace restored");
  assert.equal(spring.focus,5);
  trail.index = 8;
  trail.at = trail.place.decoy-1;
  trail.place.enemies = [];
  assert.equal(testPreview(trail).find(row => row.key === "d").effect,"False shrine");
  const game = threatened();
  game.hp = 4;
  game.gear.add("R");
  const options = testPreview(game);
  assert.equal(options.find(row => row.key === ".").effect,"Fatal");
  assert.equal(options.find(row => row.key === "b").hp,4);
  assert.equal(options.find(row => row.key === "r").focus,2);
  game.act("r");
  assert.ok(testPreview(game).some(row => row.key === "f"));
  game.at = game.place.east-1;
  assert.equal(testPreview(game).find(row => row.key === "d").effect,game.regions[1].name);
  game.outcome = "Lost on the pass";
  assert.deepEqual(forecast(game),[]);
}

function testSeal() {
  for (const offering of ["h","q","."]) {
    const game = new Expedition(742804);
    game.index = 8;
    game.at = game.place.objective-1;
    game.place.enemies = [];
    assert.equal(testPreview(game).find(row => row.key === "d").effect,"Ash seal");
    assert.ok(game.act(1));
    assert.ok(game.atSeal);
    if (offering === ".") {
      game.herbs = game.flares = 0;
      assert.equal(testPreview(game).find(row => row.key === ".").effect,"Verse 1/3");
      game.act(".");
      game.act(-1);
      assert.equal(game.chant,0);
      game.act(1);
      game.act(".");
      game.act(".");
      assert.equal(game.homeward,false);
    }
    testPreview(game);
    game.act(offering);
    assert.ok(game.homeward);
    assert.equal(game.atSeal,false);
    assert.equal(game.chant,0);
    if (offering === "h") assert.equal(game.herbs,1);
    if (offering === "q") assert.equal(game.flares,0);
  }
}

function testShoveTerrain() {
  for (const stride of Object.values(directions)) {
    for (const terrain of ["~","#","x",".","foe",">"]) {
      const game = new Expedition(0);
      game.at = cell(8,8);
      const next = game.at+stride, landing = next+stride;
      game.place.tiles[next] = ".";
      game.place.tiles[landing] = terrain === "foe" ? "." : terrain;
      const ram = {kind:"M",at:next,hp:4,intent:[game.at],stun:0};
      game.place.enemies = [ram];
      if (terrain === "foe") game.place.enemies.push({kind:"w",at:landing,hp:3,intent:null,stun:0});
      const [option] = forecast(game,"f");
      assert.equal(option.direction,stride);
      assert.equal(option.hp,18);
      assert.equal(option.focus,4);
      assert.ok(game.act("f",stride));
      assert.equal(game.focus,option.focus);
      assert.equal(game.hp,option.hp);
      assert.equal(game.kills,Number(["foe","x","~"].includes(terrain)));
      assert.equal(ram.at,[".","x"].includes(terrain) ? landing : next);
      assert.equal(ram.hp,terrain === "." ? 3 : ["~","x"].includes(terrain) ? 0 : 1);
      if (terrain === "x") assert.equal(game.place.tiles[landing],".");
    }
  }
}

function testSurrounded() {
  const game = new Expedition(2);
  while (game.turn < 385) assert.ok(game.act(plan(game)));
  const snapshot = structuredClone(game);
  const choices = forecast(game,"f");
  assert.deepEqual(choices.map(row => [row.key,row.hp,row.focus]), [["f+d",14,2],["f+s",15,2]]);
  assert.deepEqual(choices,forecast(game).filter(row => row.direction));
  for (const direction of [-1,-width,2,0]) assert.equal(game.act("f",direction),false);
  assert.deepEqual(structuredClone(game),snapshot);
  for (const row of choices) {
    const branch = Object.assign(new Expedition(2),structuredClone(snapshot));
    assert.ok(branch.act("f",row.direction));
    assert.equal(branch.turn,386);
    assert.equal(branch.hp,row.hp);
    assert.equal(branch.focus,row.focus);
    assert.equal(foeAt(branch.place,branch.at+2*row.direction).stun,1);
  }
  game.focus = 0;
  assert.deepEqual(forecast(game,"f"),[]);
  assert.equal(game.act("f",1),false);
}

function testSurvey() {
  const game = new Expedition(742803);
  const initial = survey(game);
  assert.equal(initial.filter(Boolean).length,1);
  assert.equal(initial[0].gear,"Crampons");
  assert.equal(initial[0].supplies,"! +");
  assert.equal(initial[0].spring,true);
  game.arrive(1);
  game.arrive(1);
  assert.ok(survey(game)[2].blocked);
  game.arrive(-1);
  game.arrive(-1);
  assert.equal(survey(game).filter(Boolean).length,3);
  game.at = cell(8,game.place.upper);
  game.collect();
  assert.equal(survey(game)[0].gear,"-");
  assert.equal(survey(game)[2].blocked,false);
  game.at = cell(8,8);
  game.act(width);
  assert.equal(survey(game)[0].spring,false);
  game.at = cell(8,game.place.lower);
  game.collect();
  assert.equal(survey(game)[0].supplies,"!");
  while (game.index < 8) game.arrive(1);
  game.turnBack();
  for (const [index,area] of survey(game).entries()) {
    const closed = game.regions[index].closed;
    assert.equal(area.bridges[closed],"Lost");
    assert.equal(area.bridges[1-closed],"Open");
  }
}

function testPullLandings() {
  for (const stride of Object.values(directions)) {
    for (const landing of [".","x","o","H","<",">","foe"]) {
      const game = new Expedition(8);
      game.gear.add("R");
      game.at = cell(8,8);
      const near = game.at + stride;
      const source = near + stride;
      game.place.tiles[near] = landing === "foe" ? "." : landing;
      game.place.tiles[source] = ".";
      const enemy = {kind:"v",at:source,hp:4,intent:[near,game.at],stun:0};
      game.place.enemies = [enemy];
      if (landing === "foe") game.place.enemies.push({kind:"w",at:near,hp:3,intent:null,stun:0});
      const snapshot = structuredClone(game);
      const expected = [".","x","o"].includes(landing);
      const options = forecast(game,"r");
      assert.equal(options.length,Number(expected));
      assert.equal(game.act("r",stride),expected);
      if (!expected) {
        assert.deepEqual(structuredClone(game),snapshot);
        continue;
      }
      assert.equal(options[0].direction,stride);
      assert.equal(enemy.at,near);
      assert.equal(enemy.hp,landing === "x" ? 1 : 4);
      assert.equal(enemy.stun,1);
      assert.equal(game.place.tiles[near],landing === "o" ? "o" : ".");
      assert.equal(game.hp,18);
      assert.equal(game.focus,2);
      assert.equal(game.turn,1);
    }
  }
}

function testLasso() {
  const game = new Expedition(8);
  while (game.turn < 390) assert.ok(game.act(plan(game)));
  const snapshot = structuredClone(game);
  const choices = forecast(game,"r");
  assert.deepEqual(choices.map(row => [row.key,row.name,row.hp,row.focus]), [
    ["r+d","Lasso Frost wyrm",16,2], ["r+s","Lasso Ash crow",12,2]
  ]);
  assert.deepEqual(choices,forecast(game).filter(row => row.key.startsWith("r+")));
  for (const direction of [-1,-width,2,0]) assert.equal(game.act("r",direction),false);
  assert.deepEqual(structuredClone(game),snapshot);
  for (const row of choices) {
    const branch = Object.assign(new Expedition(8),structuredClone(snapshot));
    assert.ok(branch.act("r",row.direction));
    assert.equal(branch.turn,391);
    assert.equal(branch.hp,row.hp);
    assert.equal(branch.focus,row.focus);
    assert.equal(foeAt(branch.place,branch.at+row.direction).stun,1);
  }
  game.focus = 2;
  assert.deepEqual(forecast(game,"r"),[]);
  assert.equal(game.act("r",1),false);
  game.focus = 5;
  game.place.tiles[game.at+width] = "<";
  assert.deepEqual([...pullTargets(game).keys()],[1]);
  assert.equal(game.act("r",width),false);
  game.place.enemies.push({at:game.at+1,kind:"w",hp:3,intent:null,stun:0});
  assert.equal(pullTargets(game).size,0);
  assert.equal(game.act("r"),false);
  assert.equal(game.focus,5);
}

testPullLandings();
testLasso();
testSurvey();
testShoveTerrain();
testSurrounded();
previewCases();
testSeal();
combat();
equipmentGates();
const start = Number(process.argv[2] ?? 0);
const count = Number(process.argv[3] ?? 12);
assert.ok(Number.isSafeInteger(start) && start >= 0 && Number.isSafeInteger(count) && count > 0 && start+count <= 1000000);
for (let seed = start; seed < start+count; seed++) {
  topology(seed);
  summit(seed);
}
console.log(`Verified ${count*9} regions, ${count*18} bridge failures, ${count} clues, gear and combat`);
const turns = [];
for (let offset = 0; offset < 3; offset++) turns.push(journey((start+offset)%1000000).turn);
console.log("Three full journeys",turns);
