import {newRoofRun,stepRoofRun} from "../src/rooftopRelay.js";

export function createRoofRace(broadcast){
  const runners=new Map();
  function standings(){
    return [...runners.values()].filter(r=>r.run.best).map(r=>({id:r.id,name:r.name,ms:r.run.best}))
      .sort((a,b)=>a.ms-b.ms || a.name.localeCompare(b.name));
  }
  return {
    standings,
    pose(client, pose, now=performance.now()){
      let runner=runners.get(client.id);
      if(!runner){runner={id:client.id,name:client.name,run:newRoofRun()};runners.set(client.id,runner);}
      const previous=runner.run.best;
      if(stepRoofRun(runner.run,pose,now)==="finish" && runner.run.best!==previous)
        broadcast("roof-standings",standings());
    },
    remove(client){
      const listed=runners.get(client.id)?.run.best;
      runners.delete(client.id);
      if(listed)broadcast("roof-standings",standings());
    }
  };
}
