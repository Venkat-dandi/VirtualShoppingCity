export const dapDurationMs=1250;

export function dapDistance(source,target){
  if(!source || !target || [source,target].some(p=>p.action==="sit" || p.action==="jump")
    || Math.abs(source.y-target.y)>.35)return Infinity;
  const distance=Math.hypot(target.x-source.x,target.z-source.z);
  return distance<=1.25 ? distance : Infinity;
}

export function dapPlayers(a,b){
  const dx=b.pose.x-a.pose.x,dz=b.pose.z-a.pose.z;
  const distance=Math.hypot(dx,dz);
  const yaw=distance>.02 ? Math.atan2(-dx,-dz) : a.pose.yaw;
  const x=(a.pose.x+b.pose.x)/2,z=(a.pose.z+b.pose.z)/2;
  // Bring the two raised hands into reach, including when spawn positions overlap.
  return [a,b].map((player,i)=>{
    const side=i===0 ? .47 : -.47;
    return {id:player.id,x:x+side*Math.sin(yaw),y:player.pose.y,z:z+side*Math.cos(yaw),
      yaw:i===0 ? yaw : Math.atan2(-Math.sin(yaw),-Math.cos(yaw))};
  });
}
