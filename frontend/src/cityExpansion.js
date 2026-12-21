// Metres, in the same coordinates as Market Street. North is negative Z.
export const cityBounds = {minX:-36, maxX:42, minZ:-100, maxZ:161};
export const northEntrance = -5;
export const avenues = [-27, -5, 17.3, 36];
export const crossStreets = [-12, -37, -62, -87];
export const avenueHalfWidth = 2.3;
export const streetHalfWidth = 2.8;

export const northDistricts = [
  {name:"Station Quarter", x:-16, z:-24.5, color:"#997054", minZ:-37, maxZ:northEntrance},
  {name:"Garden Ward", x:6.15, z:-49.5, color:"#64877b", minZ:-62, maxZ:-37},
  {name:"Observatory Heights", x:26.65, z:-74.5, color:"#767797", minZ:cityBounds.minZ, maxZ:-62}
];

export function northDistrictAt(x,z) {
  if (x < cityBounds.minX || x > cityBounds.maxX || z >= northEntrance) return null;
  return northDistricts.find(district => z >= district.minZ && z < district.maxZ)?.name ?? null;
}

export const blocks = crossStreets.flatMap((south, row) =>
  avenues.slice(0,-1).map((west, col) => {
    const east = avenues[col+1];
    const north = crossStreets[row+1] ?? cityBounds.minZ;
    const atEdge = row === crossStreets.length-1;
    return {
      id:`north-${row}-${col}`, row, col, x:(west+east)/2,
      z:atEdge ? -95 : (south+north)/2,
      width:east-west-8, depth:atEdge ? 7 : south-north-8, activity:row===col
    };
  })
);

// Fixtures sit in the paved setback between the building lots and the kerb.
export const northLamps = crossStreets.flatMap(z =>
  avenues.map(x => [x-avenueHalfWidth-.85, z+streetHalfWidth+.72]));
export const northTrees = blocks.flatMap(block => {
  const avenue = avenues[block.col+1];
  return [[avenue-avenueHalfWidth-.86, block.z+block.depth*.26],
    [avenues[block.col]+avenueHalfWidth+.84, block.z-block.depth*.26]];
});
