import React,{useMemo} from "react";
import {TrimeshCollider} from "@react-three/rapier";
import {BoxGeometry,Matrix4,Quaternion,Euler,Vector3} from "three";

// One fixed triangle tree per group keeps the same collision surfaces without
// registering hundreds of individual React components and physics handles.
export default function MallFixtures({boxes}){
  const args=useMemo(()=>{
    const cube=new BoxGeometry(2,2,2);
    const src=cube.attributes.position,indices=cube.index.array;
    const xyz=new Float32Array(boxes.length*src.count*3);
    const faces=new Uint32Array(boxes.length*indices.length);
    const matrix=new Matrix4(),point=new Vector3(),rot=new Quaternion(),size=new Vector3(),euler=new Euler();
    boxes.forEach(({args,half,position,angle=0,rotation},i)=>{
      rot.setFromEuler(euler.set(...(rotation??[0,angle,0])));
      matrix.compose(point.fromArray(position),rot,size.fromArray(half??args));
      const start=src.count*i;
      for(let j=0;j<src.count;j++)point.fromBufferAttribute(src,j).applyMatrix4(matrix).toArray(xyz,(start+j)*3);
      for(let j=0;j<indices.length;j++)faces[i*indices.length+j]=indices[j]+start;
    });
    cube.dispose();
    if(!xyz.every(Number.isFinite))throw Error('Invalid mall fixture transform');
    return [xyz,faces];
  },[boxes]);
  return <TrimeshCollider args={args}/>;
}
