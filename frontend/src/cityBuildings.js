import { blocks } from "./cityExpansion.js";
import { basketballCourt } from "./basketballCourt.js";

const names = [
  "Atlas Print", "Blue Finch", "Amber Loom", "Marigold House",
  "Cast & Kiln", "Northlight", "Rookery", "Paper Moon",
  "Rialto", "Studio Nine", "The Bindery", "Tern House",
  "Juniper Hall", "The Lantern", "Eastman Works", "Honeycomb",
  "Foundry Loft", "Bell House", "Silk & Spool", "Foxglove",
  "Ember Hall", "The Lyric", "Pine Street Press", "Lark House",
  "Fern Lodge", "Beacon Rooms", "Iris House", "Brass & Reed",
  "The Gables", "Willow End"
];

// Each deep block is divided by two through-passages. The narrower north
// parcels have one pair of buildings and a passage between them.
export function divideBuildingPlots(plots) {
  const buildings = [];
  for (const block of plots.filter(plot => !plot.activity)) {
    const width = (block.width - 2.8) / 2;
    const depth = block.row === 3 ? block.depth : (block.depth - 2.8) / 2;
    for (const facing of block.row === 3 ? [1] : [-1, 1]) {
      for (const side of [-1, 1]) {
        const index = buildings.length;
        const style = (index + block.row + block.col) % 4;
        const floors = 1 + (index * 5 + block.col) % 3;
        buildings.push({
          id: block.id + "-" + facing + "-" + side, blockId: block.id,
          name: names[index % names.length], index, style, floors, width, depth, facing,
          x: block.x + side * (width / 2 + 1.4),
          z: block.z + (block.row === 3 ? 0 : facing * (depth / 2 + 1.4)),
          height: 3.18 + floors * 1.95
        });
      }
    }
  }
  return buildings;
}

// Allocate original plot indices before removing the buildings replaced by the court.
export const cityBuildings = divideBuildingPlots(blocks).filter(building => building.blockId !== basketballCourt.blockId);
