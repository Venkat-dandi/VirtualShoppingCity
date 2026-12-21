export const testDrivePark = {
  id:"eastbank",name:"Eastbank Motor Park",color:"#397b75",
  x:92,z:10,radius:42,roadStart:40,roadEnd:58,roadHalfWidth:6,
  hint:"Follow Market Street east to the open practice pad and circular circuit."
};

export function insideTestDrivePark(x,z,margin=0) {
  const p=testDrivePark;
  return (x>=p.roadStart+margin && x<=p.roadEnd-margin && Math.abs(z-p.z)<=p.roadHalfWidth-margin) ||
    Math.hypot(x-p.x,z-p.z)<=p.radius-margin;
}
