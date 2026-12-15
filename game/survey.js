import { equipment, hazards } from "./terrain.js";

export function survey(game) {
  return game.regions.map(area => {
    if (area.index > game.highest) return null;
    const requirement = hazards[area.gate];
    const items = Object.values(area.items);
    const gear = items.find(item => equipment[item]);
    return {
      name:area.name,
      bridges:area.bridges.map((_,lane) => lane === area.closed ? "Lost" : "Open"),
      crossing:requirement ? equipment[requirement][0] : "Timber",
      blocked:!!requirement && !game.gear.has(requirement),
      supplies:items.filter(item => item === "+" || item === "!").sort().join(" ") || "-",
      gear:gear ? equipment[gear][0] : "-",
      spring:area.tiles.includes("o")
    };
  });
}
