import * as T from '/three.module.js';
// Extract separate wheel groups from single-mesh models using normalized, vehicle-local geometry.
// Preserve the source UVs and normals. A conservative guard rejects uncertain geometry.
export function rigWheels(model){
 model.updateMatrixWorld(true);const bounds=new T.Box3().setFromObject(model),size=bounds.getSize(new T.Vector3());if(size.z<1.5||size.z>2.8||size.y<.6||size.x>size.z*.85)return null;
 const meshes=[];model.traverse(o=>{if(o.isMesh&&!o.isSkinnedMesh&&o.geometry.attributes.position)meshes.push(o)});
 if(meshes.length!==1)return null;const original=meshes[0],source=original.geometry.index?original.geometry.toNonIndexed():original.geometry.clone();source.applyMatrix4(original.matrixWorld);const pos=source.attributes.position;
 let lows=[[],[]],end=[-Infinity,Infinity];for(let i=0;i<pos.count;i++){let y=pos.getY(i),z=pos.getZ(i);if(y>bounds.min.y+size.y*.15)continue;let k=z<0?0:1;lows[k].push(z)}
 if(lows.some(x=>x.length<30)){source.dispose();return null}
 let hubs=lows.map((a,k)=>{a.sort((a,b)=>a-b);let lo=a[Math.floor(a.length*.08)],hi=a[Math.floor(a.length*.92)];return (lo+hi)/2});
 if(hubs[1]-hubs[0]<size.z*.43){source.dispose();return null}
 let radius=Math.min(size.z*.235,size.y*.40),y0=bounds.min.y+radius;
 const bins=[[],[],[]],count=pos.count;for(let i=0;i<count;i+=3){let region=0;for(let j=0;j<2;j++){let z=hubs[j],ok=true;for(let v=i;v<i+3;v++){let dy=pos.getY(v)-y0,dz=pos.getZ(v)-z;if(Math.hypot(dy,dz)>radius*1.075||Math.abs(pos.getX(v))>size.x*.31){ok=false;break}}if(ok){region=j+1;break}}bins[region].push(i,i+1,i+2)}
 if(bins.slice(1).some(b=>b.length<count*.018||b.length>count*.30)||bins[0].length<count*.45){source.dispose();return null}
 function makeGeometry(indices,cy=0,cz=0){let g=new T.BufferGeometry();for(let [name,a] of Object.entries(source.attributes)){let out=new Float32Array(indices.length*a.itemSize);indices.forEach((v,i)=>{for(let j=0;j<a.itemSize;j++)out[i*a.itemSize+j]=a.getComponent(v,j)});g.setAttribute(name,new T.BufferAttribute(out,a.itemSize))}if(cy||cz)g.translate(0,-cy,-cz);g.computeBoundingSphere();return g}
 if(Array.isArray(original.material)){source.dispose();return null}
 const root=new T.Group(),chassis=new T.Mesh(makeGeometry(bins[0]),original.material.clone());chassis.castShadow=chassis.receiveShadow=true;chassis.userData.sharedAsset=true;root.add(chassis);const wheels=[];
 for(let j=0;j<2;j++){let mount=new T.Group(),wheel=new T.Mesh(makeGeometry(bins[j+1],y0,hubs[j]),original.material.clone());wheel.castShadow=wheel.receiveShadow=true;wheel.userData.sharedAsset=true;mount.position.set(0,y0,hubs[j]);mount.add(wheel);root.add(mount);wheels.push({mount,spin:wheel,radius,restY:y0,front:j===1})}
 source.dispose();return {root,chassis,wheels,triangles:bins.map(b=>b.length/3),method:'spatial extraction'}
}
// Suspension travel is authoritative; animation is frame-rate independent.
export function animateRig(model,rider,dt){let u=model.userData,body=u.body;if(!body)return;let f=1-Math.exp(-Math.max(0,dt)*12),lean=rider.lean??-rider.steer*.32;
 body.rotation.z+=(lean-body.rotation.z)*f;body.rotation.x+=((rider.pitch||0)-body.rotation.x)*f;body.position.y+=((rider.heave||0)-body.position.y)*f;
 for(let w of u.wheelRigs||[]){let travel=w.front?(rider.frontTravel??.036):(rider.rearTravel??.036);w.mount.position.y=w.restY+travel-.036;w.mount.rotation.y=w.front?rider.steer*.09:0;w.spin.rotation.x+=(rider.speed*dt)/(w.radius||.44)}
 if(!u.wheelRigs?.length)for(const w of u.wheels||[])w.rotation.x+=rider.speed*dt/.44;
 if(u.rider?.userData.articulate){u.rider.userData.articulate(rider.tuck||0,lean,rider.steer||0)}else if(u.rider){u.rider.rotation.x+=((rider.tuck||0)*.16-u.rider.rotation.x)*f;u.rider.rotation.z+=(-lean*.28-u.rider.rotation.z)*f;u.rider.position.x+=(-lean*.14-u.rider.position.x)*f;u.rider.position.y+=(-(rider.tuck||0)*.07-u.rider.position.y)*f}
}

/** Use the authored wheel nodes instead of cutting triangles on a fused mesh. */
export function authoredWheels(model){
 model.updateMatrixWorld(true);
 const nodes=[model.getObjectByName('wheel_R'),model.getObjectByName('wheel_F')];
 if(nodes.some(n=>!n))return null;
 const wheels=[];
 for(let i=0;i<2;i++){
  let n=nodes[i],b=new T.Box3().setFromObject(n),center=b.getCenter(new T.Vector3()),size=b.getSize(new T.Vector3());
  if(!Number.isFinite(center.y)||Math.max(size.y,size.z)<.1)return null;
  let mount=new T.Group(),spin=new T.Group();mount.position.copy(center);mount.add(spin);model.add(mount);model.updateMatrixWorld(true);spin.attach(n);
  wheels.push({mount,spin,radius:Math.max(size.y,size.z)/2,restY:center.y,front:i===1});
 }
 return {root:model,wheels,method:'authored wheel pivots'};
}
