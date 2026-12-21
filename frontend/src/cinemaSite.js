export const cinemaSite={id:"cinema",name:"Meridian Picture Palace",x:-70,z:-21,hint:"Through the north gate of Westworks Market."};
export const cinemaGround={minX:-93,maxX:-47,minZ:-36,maxZ:-5};
export const cinemaRooms=["Screen 1","Screen 2","Screen 3"];
export function cinemaZone(x,y,z){
  if(y>7 || Math.abs(x-cinemaSite.x)>21 || z<cinemaSite.z-13 || z>cinemaSite.z+13)return null;
  if(z>cinemaSite.z+6)return cinemaSite.name;
  return cinemaRooms[Math.min(2,Math.floor((x-cinemaSite.x+21)/14))];
}
