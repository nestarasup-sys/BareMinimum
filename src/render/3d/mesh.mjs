// Convex procedural meshes; right-handed space, camera looking along -Z.
const sub = (a,b) => a.map((v,i) => v-b[i]);
const dot = (a,b) => a.reduce((sum,v,i) => sum+v*b[i],0);
const cross = (a,b) => [a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const unit = a => { const l=Math.hypot(...a); return a.map(v=>v/l); };
const mean = points => points[0].map((_,i)=>points.reduce((sum,p)=>sum+p[i],0)/points.length);
export const SHAPES=Object.freeze(['cube','octahedron','prism']);
export function createMesh(shape) {
  if(shape==='cube') return {vertices:[[-1,-1,-1],[1,-1,-1],[1,1,-1],[-1,1,-1],[-1,-1,1],[1,-1,1],[1,1,1],[-1,1,1]],faces:[[0,1,2,3],[4,5,6,7],[0,1,5,4],[1,2,6,5],[2,3,7,6],[3,0,4,7]]};
  if(shape==='octahedron') return {vertices:[[1.5,0,0],[0,0,1.5],[-1.5,0,0],[0,0,-1.5],[0,1.5,0],[0,-1.5,0]],faces:Array.from({length:4},(_,i)=>[[4,i,(i+1)%4],[5,i,(i+1)%4]]).flat()};
  if(shape==='prism') {
    const vertices=Array.from({length:12},(_,i)=>{const a=(i%6)*Math.PI/3;return [1.15*Math.cos(a),i<6?-1:1,1.15*Math.sin(a)];});
    return {vertices,faces:[[0,1,2,3,4,5],[6,7,8,9,10,11],...Array.from({length:6},(_,i)=>[i,(i+1)%6,(i+1)%6+6,i+6])]};
  }
  throw new RangeError('Unsupported 3D shape');
}
export function rotatePoint([x,y,z],yaw,pitch) {
  const c=Math.cos(yaw),s=Math.sin(yaw),cp=Math.cos(pitch),sp=Math.sin(pitch);
  const X=x*c+z*s,Z=-x*s+z*c;
  return [X,y*cp-Z*sp,y*sp+Z*cp];
}
export function projectPoint([x,y,z],distance,focal) {
  const depth=distance-z;
  if(!(depth>0.1)) throw new RangeError('Point behind near plane');
  return [focal*x/depth,-focal*y/depth];
}
export function visibleFaces(mesh,{yaw,pitch,distance=6,focal=4.5,targetY=0}) {
  const vertices=mesh.vertices.map(v=>rotatePoint(v,yaw,pitch));
  const light=unit([-0.5,0.8,1]);
  const offset=rotatePoint([0,targetY,0],yaw,pitch);
  const camera=[offset[0],offset[1],distance+offset[2]];
  return mesh.faces.map((indices,index)=>{
    const points=indices.map(i=>vertices[i]),center=mean(points);
    let normal=unit(cross(sub(points[1],points[0]),sub(points[2],points[0])));
    if(dot(normal,center)<0) normal=normal.map(v=>-v);
    const visible=dot(normal,sub(camera,center))>1e-9;
    const shade=0.24+0.76*Math.max(0,dot(normal,light));
    return {index,visible,depth:camera[2]-center[2],shade,points:points.map(p=>projectPoint(sub(p,offset),distance,focal))};
  }).filter(f=>f.visible).sort((a,b)=>b.depth-a.depth||a.index-b.index);
}
