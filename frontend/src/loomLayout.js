// Metres relative to Loom Studio's existing street entrance. The rear wall
// steps inward to leave the northern avenue clear.
export const loomRooms=[
  {left:-3.52,right:4.15,back:-4.8,front:3},
  {left:-3.52,right:2.6,back:-8.8,front:-4.8}
];
export const loomRail=[-2.05,-.35,1.35].map((x,i)=>({
  x,z:-6.68,id:"clay-tee",color:["Clay","Indigo","Moss"][i]
}));
export const loomTote={x:3.13,z:-1.75,id:"indigo-tote"};

export function insideLoom(x,z){
  return loomRooms.some(r=>x>r.left && x<r.right && z>r.back && z<=r.front);
}
