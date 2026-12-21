// The existing avenue between Chai Corner and Luna Ceramics opens onto the waterfront.
export const harborStart = 31;
export const harborAvenues = [-26, -5, 17.3, 33];
export const harborStreets = [42, 76, 110, 144];
export const harborHalfWidth = 4;
export const harborSite = {
  id:"harbor", name:"Harbor Gardens", color:"#227e87", x:6.15, z:93,
  hint:"Go south between Chai Corner and Luna Ceramics to the observation wheel and marina."
};

export const harborBuildings = [
  [-15.5,54,8,10,14,"MARINA HOTEL"],
  [-15.5,65,8,9,8,"SALT & FIG"],
  [6.15,59,9,16,9,"THE AQUARIUM"],
  [25.15,54,3.8,10,7,"CARDS"],
  [25.15,65,3.8,9,11,"JUICE"],
  [-15.5,93,8,17,18,"PORT HOUSE"],
  [25.15,93,3.8,17,6,"KITES"],
  [-15.5,127,8,14,8,"SAIL CLUB"],
  [25.15,127,3.8,14,12,"PIER 9"]
].map(([x,z,width,depth,height,name])=>({x,z,width,depth,height,name}));

export const harborTrees = [];
export const harborLamps = [];
for (const z of harborStreets) {
  for (const x of [-33,39.5]) {
    harborTrees.push([x,z-7],[x,z+7]);
    if(x!==39.5 || z!==110)harborLamps.push([x,z]);
  }
  for (const x of [-15.5,6.15,25.15]) harborLamps.push([x,z+4.34]);
}
for (const x of [-31,-20,-9,2,13,24,35]) harborTrees.push([x,156]);
for (const x of [2,10]) for (const z of [83,103,119,135]) harborTrees.push([x,z]);

export const harborObstacles = [
  ...[-4.25,4.25].map(offset=>[harborAvenues[2]+offset,34,.095,.095,5]),
  ...harborBuildings.map(b=>[b.x,b.z,b.width/2,b.depth/2,b.height]),
  ...harborTrees.map(([x,z])=>[x,z,.18,.18,3.4,true]),
  ...harborLamps.map(([x,z])=>[x,z,.09,.09,3.5,true]),
  [6.15,93,2.35,4,.58],
  [4.5,93,.185,.22,11],
  [6.15,127,3.1,3.1,.55,true],
  [6.15,127,.68,.68,2.8,true]
];
