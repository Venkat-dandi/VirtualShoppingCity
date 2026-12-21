import {avenues, crossStreets} from "./cityExpansion.js";
import {harborAvenues, harborStreets} from "./harbor.js";

// Clockwise, right-hand traffic. The coordinates describe lane centres. A route
// consists of four straights joined by tangent quarter circles, in metres.
function circuit(left, right, top, bottom, radius, cruise, fleet) {
  const width = right-left-2*radius, depth = bottom-top-2*radius;
  const corner = Math.PI*radius/2;
  const length = 2*(width+depth)+4*corner;
  const sections = [
    [left+radius, top, 1, 0, width],
    [right, top+radius, 0, 1, depth],
    [right-radius, bottom, -1, 0, width],
    [left, bottom-radius, 0, -1, depth]
  ];
  // One reusable timetable per circuit. Slow down before bends and accelerate
  // on exit, keeping free-flowing vehicles in sync for late joiners.
  const route={sections, length, radius, corner, cruise, fleet};
  const bend=Math.sqrt(3.2*radius);
  const probe={route,distance:0};
  const stops=[0];
  while (probe.distance<length) {
    sample(probe);
    probe.distance+=Math.min(cruise,Math.sqrt(bend*bend+5*probe.straightLeft))/30;
    stops.push(probe.distance);
  }
  route.period=(stops.length-2+(length-stops.at(-2))/(stops.at(-1)-stops.at(-2)))/30;
  route.position=time=>{
    const frame=time%route.period*30;
    const index=Math.floor(frame);
    return stops[index]+(stops[index+1]-stops[index])*(frame-index);
  };
  return route;
}

const [west, middle, main, east] = avenues;
const [first, second, third, fourth] = crossStreets;
const [port, marina, , quay] = harborAvenues;
const [north, park, , south] = harborStreets;
const connector=circuit(main-1.15, main+1.15, -9, north-2, 1.15, 5.7, ["bike","bike"]);
const circuits = [
  // Give the two shared vehicles parked along the centre line ample space.
  circuit(-44, 49, 7.85, 12.15, 2.15, 5.2, ["car","bike","car","bike","car"]),
  circuit(west+1.1, middle-1.1, fourth+1.2, first-1.2, 3.1, 5, ["car","bike","bus","car"]),
  circuit(middle+1.1, main-1.1, third+1.2, first-1.2, 3, 4.5, ["bike","car","bike"]),
  circuit(main+1.1, east-1.1, fourth+1.2, second-1.2, 3.1, 5.3, ["car","bike","car"]),
  // The avenue linking Market Street with the southern district.
  connector,
  circuit(port+1.8, marina-1.8, north+1.8, south-1.8, 5, 7, ["bus","car","car","bike","car"]),
  circuit(marina+1.8, quay-1.8, north+1.8, park-1.8, 5, 6.1, ["bike","bus","car"]),
  circuit(marina+1.8, quay-1.8, park+1.8, south-1.8, 5, 7.2, ["car","bus","bike","car"])
];

const palette = ["#b13d30","#3a8299","#e9bc56","#9a6587","#e7dfc9","#395879","#64a994"];
const sizes = {bike:[.4,1], car:[.78,1.73], bus:[.91,3.05]};
const playerSizes = {bus:[1.18,3.45],bike:[.39,1.1], car:[.96,1.96]};

function sample(vehicle) {
  const {sections, corner, radius, length} = vehicle.route;
  let distance=vehicle.distance%length;
  for (const [x,z,dx,dz,straight] of sections) {
    if (distance>straight+corner) {
      distance-=straight+corner;
      continue;
    }
    const angle=Math.max(0,distance-straight)/radius;
    const along=Math.min(distance,straight)+radius*Math.sin(angle);
    const across=radius*(1-Math.cos(angle));
    vehicle.x=x+along*dx-across*dz;
    vehicle.z=z+along*dz+across*dx;
    vehicle.dx=dx*Math.cos(angle)-dz*Math.sin(angle);
    vehicle.dz=dz*Math.cos(angle)+dx*Math.sin(angle);
    vehicle.straightLeft=Math.max(0,Math.min(distance,straight-distance));
    vehicle.turn=Math.max(0,1-Math.max(0,straight-distance)/2);
    return;
  }
}

export function createTraffic(seconds) {
  const fleet=[];
  for (const route of circuits) {
    route.fleet.forEach((kind,index)=>{
      const [width,halfLength]=sizes[kind];
      const time=(seconds+route.period*index/route.fleet.length)%route.period;
      const vehicle={kind,route,width,halfLength,color:palette[fleet.length%palette.length],
        distance:route.position(time),time,delay:0,pace:1,lean:0};
      sample(vehicle);
      fleet.push(vehicle);
    });
  }
  return fleet;
}

function clearance(v, other, width, length) {
  const dx=other.x-v.x, dz=other.z-v.z;
  const ahead=dx*v.dx+dz*v.dz;
  if (ahead<=0 || ahead>16 || Math.abs(dx*v.dz-dz*v.dx)>v.width+width+.18) return Infinity;
  return ahead-v.halfLength-length;
}

export function advanceTraffic(fleet, dt, player, peers) {
  for (const v of fleet) {
    const route=v.route;
    let gap=Infinity;
    if (!player.riding && player.y<2.6) gap=clearance(v,player,.32,.32);
    for (const vehicle of player.vehicles ?? []) {
      if (vehicle.height>2.5) continue;
      const [width,length]=playerSizes[vehicle.kind];
      const alignment=Math.abs(v.dx*Math.sin(vehicle.yaw)+v.dz*Math.cos(vehicle.yaw));
      const cross=Math.sqrt(Math.max(0,1-alignment*alignment));
      gap=Math.min(gap,clearance(v,vehicle,width*alignment+length*cross,length*alignment+width*cross));
    }
    for (const friend of peers.values()) {
      if (friend.pose?.y<2.6) gap=Math.min(gap,clearance(v,friend.pose,.32,.32));
    }
    for (const other of fleet) {
      if (other===v) continue;
      if (v.route===other.route) {
        const ahead=(other.distance-v.distance+route.length)%route.length;
        gap=Math.min(gap,ahead-v.halfLength-other.halfLength);
      } else if (route===connector && other.route===circuits[0]) {
        // The two-wheelers yield at the Market Street intersection.
        gap=Math.min(gap,clearance(v,other,other.halfLength+3,other.width));
      }
    }
    const target=Math.min(1+Math.min(.2,v.delay),Math.max(0,(gap-1)*1.4/route.cruise));
    v.pace+=Math.max(-6*dt/route.cruise,Math.min(2.8*dt/route.cruise,target-v.pace));
    const elapsed=Math.min(v.pace*dt,v.delay+dt,Math.max(0,gap-.45)/route.cruise);
    v.delay=(v.delay+dt-elapsed)%route.period;
    v.time=(v.time+elapsed)%route.period;
    v.distance=route.position(v.time);
    v.lean+=(v.turn*v.pace*.18-v.lean)*(1-Math.exp(-6*dt));
    sample(v);
  }
}
