import {Frustum, Matrix4, Sphere} from "three";

// Instanced characters share one draw per material, so Three cannot reject
// individual people or cars. Test a padded sphere before building their poses.
export function ambientView(){
  const frustum=new Frustum(), projection=new Matrix4(), bounds=new Sphere();
  return {
    update(camera){
      camera.updateMatrixWorld();
      frustum.setFromProjectionMatrix(projection.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse));
    },
    sees(x,z,radius){
      bounds.center.set(x,1,z);
      bounds.radius=radius;
      return frustum.intersectsSphere(bounds);
    }
  };
}
