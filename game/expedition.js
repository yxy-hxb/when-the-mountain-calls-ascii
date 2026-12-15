import { generatePass, hazards, equipment, solid, steps, quests, distance, cell } from "./terrain.js";
import { adjacent, enemyTurn, foeAt, hit, hurt, shove, lasso } from "./encounters.js";

export class Expedition {
  constructor(seed) {
    this.seed = seed;
    Object.assign(this, generatePass(seed));
    this.title = quests[this.quest];
    this.index = 0;
    this.highest = 0;
    this.at = this.place.west;
    this.hp = 18;
    this.focus = 5;
    this.herbs = 2;
    this.flares = 1;
    this.recovery = 0;
    this.chant = 0;
    this.gear = new Set();
    this.turn = this.kills = this.evaded = this.back = 0;
    this.homeward = false;
    this.outcome = "";
    this.history = ["Lure M onto x. Find U above the trail. Climb at >.", "x Snare / -2 HP     o Spring / full focus     + Herb     ! Flare"];
  }
  get place() { return this.regions[this.index]; }
  get atSeal() {
    return this.index === 8 && this.quest === 1 && !this.homeward && this.at === this.place.objective;
  }
  get clue() { return `The ${this.high ? "north" : "south"} & in region 9`; }
  log(message) {
    this.history.unshift(message);
    this.history.length = Math.min(5, this.history.length);
  }
  turnBack() {
    if (this.homeward) return;
    this.homeward = true;
    for (const area of this.regions) {
      area.closed = (area.index + this.seed) % 2;
      if (area === this.place && area.bridges[area.closed].includes(this.at)) area.closed = 1-area.closed;
      for (const spot of area.bridges[area.closed]) area.tiles[spot] = "~";
      for (const enemy of area.enemies) {
        if (area.bridges[area.closed].includes(enemy.at)) enemy.hp = 0;
        enemy.intent = null;
      }
      area.enemies = area.enemies.filter(enemy => enemy.hp > 0);
      const post = cell(8, area.closed ? area.upper : area.lower);
      if (!foeAt(area, post)) area.enemies.push({kind:"w", hp:3, at:post, intent:null, stun:0});
      if (area.index === 8) area.tiles[area.objective] = area.tiles[area.decoy] = ".";
    }
    this.log("Avalanche! One bridge per region fell.");
  }
  arrive(direction) {
    this.index += direction;
    this.highest = Math.max(this.highest,this.index);
    this.at = direction > 0 ? this.place.west : this.place.east;
    if (this.homeward && direction < 0) this.back++;
    this.log(this.homeward ? `Slide took the ${this.place.closed ? "south" : "north"} bridge.` : `Entered ${this.place.name}.`);
  }
  collect() {
    const item = this.place.items[this.at];
    if (!item) return;
    if (item === "+") this.herbs++;
    else if (item === "!") this.flares++;
    else this.gear.add(item);
    delete this.place.items[this.at];
    this.log(item === "+" ? "Alpine herb  +1" : item === "!" ? "Signal flare  +1" : `Found ${equipment[item][0]} / ${equipment[item][1]}`);
  }
  walk(stride) {
    const spot = this.at + stride;
    const region = this.place;
    const tile = region.tiles[spot];
    if (!tile || solid.includes(tile)) return false;
    const target = foeAt(region, spot);
    if (target) {
      hit(this, target, target.stun ? 4 : 2);
      return true;
    }
    if (hazards[tile] && !this.gear.has(hazards[tile])) {
      this.log(`Need ${equipment[hazards[tile]][0]} from region ${"URL".indexOf(hazards[tile]) * 2 + 1}.`);
      return false;
    }
    region.tracks.add(this.at);
    this.at = spot;
    this.focus = Math.min(5, this.focus + 1);
    this.collect();
    if (tile === "x") {
      region.tiles[spot] = ".";
      hurt(this,2,"Trail snare");
    }
    if (tile === "o") {
      region.tiles[spot] = ".";
      this.focus = 5;
      this.recovery = 0;
      this.log("Spring water. Full focus and brace ready.");
    }
    if (tile === ">") this.arrive(1);
    if (tile === "<") this.arrive(-1);
    if (tile === "H" && this.homeward) this.outcome = "Home before dawn";
    if (tile === "&") {
      if (spot === region.decoy) {
        hurt(this, 5, "False shrine");
        region.tiles[spot] = ".";
      } else if (this.quest === 0) this.turnBack();
      else if (this.quest === 1) this.log("Ash seal. Offer an herb, burn a flare or chant.");
      else this.log("Drive out the Wyrm to lift the storm.");
    }
    return true;
  }
  act(action, direction) {
    if (this.outcome) return false;
    if (this.atSeal && action === "h" && this.herbs) {
      this.herbs--;
      this.turnBack();
      this.log("Herbs absorb the curse. The seal breaks.");
    } else if (this.atSeal && action === ".") {
      this.chant++;
      if (this.chant === 3) {
        this.turnBack();
        this.log("Three verses sung. The seal breaks.");
      }
    } else if (steps.includes(action)) {
      if (!this.walk(action)) return false;
    } else if (action === "b" && this.focus >= 2 && !this.recovery) {
      this.focus -= 2;
      this.recovery = 5;
    } else if (action === "r") {
      if (!lasso(this,direction)) return false;
    } else if (action === "f" && this.focus) {
      const target = direction === undefined ? adjacent(this) : steps.includes(direction) && foeAt(this.place,this.at+direction);
      if (!target) return false;
      this.focus--;
      shove(this, target);
    } else if (action === "h" && this.herbs && this.hp < 18) {
      this.herbs--;
      this.hp = Math.min(18, this.hp + 7);
      this.log("Herb used. Warmth returns.");
    } else if (action === "q" && this.flares) {
      this.flares--;
      if (this.atSeal) this.turnBack();
      for (const foe of this.place.enemies) if (distance(this.at, foe.at) <= (this.gear.has("L") ? 9 : 6)) {
        foe.intent = null;
        foe.stun = 4;
      }
      this.log("Flare! Nearby foes stunned for 3 turns.");
    } else if (action === ".") this.focus = Math.min(5, this.focus + 2);
    else return false;
    if (!this.atSeal || action !== ".") this.chant = 0;
    this.turn++;
    this.recovery = Math.max(0, this.recovery-1);
    if (!this.outcome) enemyTurn(this, action === "b");
    return true;
  }
}
