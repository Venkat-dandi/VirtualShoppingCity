import {plaza} from "./mallSite.js";
import {cinemaGround} from "./cinemaSite.js";
import { cityBounds } from "./cityExpansion.js";
import {testDrivePark as park,insideTestDrivePark} from "./testDrivePark.js";
import {insideWestMarket,westLane,westMarket} from "./westMarket.js";

export const playerRadius = .26;
export const playerSpawn = [0, .98, 8.2];
const margin = playerRadius + .01;
const clamp = (value, min, max) => Math.max(Math.fround(min + margin), Math.min(Math.fround(max - margin), value));

// Apply after contact resolution, including airborne movement and knockback.
export function containPlayer(body, movement) {
  const p = body.translation(), v = body.linvel();
  if (p.y < -1 || !Number.isFinite(p.x) || !Number.isFinite(p.y) || !Number.isFinite(p.z) ||
      !Number.isFinite(v.x) || !Number.isFinite(v.y) || !Number.isFinite(v.z)) {
    const [x,y,z] = playerSpawn;
    body.setTranslation({x,y,z}, true);
    body.setLinvel({x:0,y:0,z:0}, true);
    movement.x = movement.z = 0;
    return true;
  }
  if(p.x>=cinemaGround.minX+margin && p.x<=cinemaGround.maxX-margin && p.z>=cinemaGround.minZ+margin && p.z<=cinemaGround.maxZ-margin)return false;
  if(insideTestDrivePark(p.x,p.z,margin) || insideWestMarket(p.x,p.z,margin))return false;
  // The promenade crosses the former east boundary through a 14 m opening.
  if(p.x>plaza.minX-margin && p.z>plaza.minZ-3 && p.z<plaza.maxZ+3){
    const gateway=Math.abs(p.z-110)<7-margin;
    if(p.x<=plaza.maxX-margin && p.z>=plaza.minZ+margin && p.z<=plaza.maxZ-margin &&
        (gateway || p.x>=plaza.minX+margin))return false;
  }
  let x = clamp(p.x, cityBounds.minX, cityBounds.maxX);
  let z = clamp(p.z, cityBounds.minZ, cityBounds.maxZ);
  // Outside the original city, constrain walkers to the gateway or the round
  // pad. A high-speed departure over the old wall still lands on its city side.
  const fromX=p.x-v.x/60, fromZ=p.z-v.z/60;
  if(fromX>plaza.minX && fromZ>plaza.minZ-3 && fromZ<plaza.maxZ+3){
    x=clamp(p.x,plaza.minX,plaza.maxX);
    z=clamp(p.z,plaza.minZ,plaza.maxZ);
  }
  if(fromX<cityBounds.minX || (fromZ>=westLane.minZ && fromZ<=westLane.maxZ)){
    for(const bounds of [westLane,westMarket,cinemaGround]){
      const wx=clamp(p.x,bounds.minX,bounds.maxX),wz=clamp(p.z,bounds.minZ,bounds.maxZ);
      if(Math.hypot(p.x-wx,p.z-wz)<Math.hypot(p.x-x,p.z-z)){x=wx;z=wz;}
    }
  }
  const crossedWall=fromX<=cityBounds.maxX && fromX>=cityBounds.minX &&
    fromZ>=cityBounds.minZ && fromZ<=cityBounds.maxZ && Math.abs(fromZ-park.z)>park.roadHalfWidth;
  if(p.x>cityBounds.maxX-margin && !crossedWall){
    const gx=clamp(p.x,park.roadStart,park.roadEnd), gz=clamp(p.z,park.z-park.roadHalfWidth,park.z+park.roadHalfWidth);
    if(Math.hypot(p.x-gx,p.z-gz)<Math.hypot(p.x-x,p.z-z)){x=gx;z=gz;}
    const dx=p.x-park.x,dz=p.z-park.z,r=Math.hypot(dx,dz);
    if(r-(park.radius-margin)<Math.hypot(p.x-x,p.z-z)){
      const nx=dx/r,nz=dz/r;
      body.setTranslation({x:park.x+nx*(park.radius-margin-.0001),y:p.y,z:park.z+nz*(park.radius-margin-.0001)},true);
      const outward=Math.max(0,v.x*nx+v.z*nz);
      body.setLinvel({x:v.x-outward*nx,y:v.y,z:v.z-outward*nz},true);
      const attempted=Math.max(0,movement.x*nx+movement.z*nz);
      movement.x-=attempted*nx;movement.z-=attempted*nz;
      return false;
    }
  }
  if (x !== p.x || z !== p.z) {
    const stopX = (p.x-x)*v.x > 0, stopZ = (p.z-z)*v.z > 0;
    body.setTranslation({x,y:p.y,z}, true);
    body.setLinvel({x:stopX ? 0 : v.x, y:v.y, z:stopZ ? 0 : v.z}, true);
    if (stopX) movement.x = 0;
    if (stopZ) movement.z = 0;
  }
  return false;
}
