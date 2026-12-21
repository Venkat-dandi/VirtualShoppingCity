export const mallSite={
  id:"solara",name:"Solara Galleria",x:100,z:110,color:"#166369",
  hint:"Follow the third Harbor Gardens cross street east. Walk through the gold canopy. Food court upstairs."
};
export const plaza={minX:42,maxX:145,minZ:66,maxZ:154};
export function mallZone(p){
  return p.x>plaza.minX && p.z>=plaza.minZ && p.z<=plaza.maxZ;
}

export const arcadeSite={id:"solara-arcade",name:"Pulse Arcade",level:0,x:mallSite.x-33,z:mallSite.z+2.8};
export function byArcade(p){
  return p.y<2.5 && Math.abs(p.x-arcadeSite.x)<3.2 && Math.abs(p.z-arcadeSite.z)<1.6;
}
