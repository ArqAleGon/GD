import * as THREE from 'three';
const systems={EAAB:'Acueducto y alcantarillado',ETB:'Telecomunicaciones',ENEL:'Energía eléctrica',VANTI:'Gas',TELEFONICA:'Telecomunicaciones'};
export function installTARHover({camera,canvas,app,world,active}){
 const tip=document.createElement('aside');tip.id='tarHover';tip.hidden=true;tip.setAttribute('role','tooltip');app.append(tip);
 const ray=new THREE.Raycaster(),pointer=new THREE.Vector2(),plane=new THREE.Plane(new THREE.Vector3(0,1,0),.30),target=new THREE.Vector3();let objects=[],last=0,frame=0,event=null,hovered=null;
 const hide=()=>{tip.hidden=true;hovered=null;};
 function setLayers(features,catalog){
  for(const o of objects)o.geometry.dispose();objects=[];const bins=new Map();
  for(const f of features){const key=f.properties.operator+':'+f.properties.layer;if(!bins.has(key))bins.set(key,{lines:[],lineFeatures:[],points:[],pointFeatures:[]});const b=bins.get(key),g=f.geometry;
   if(g.type==='Point'){b.points.push(...world(g.coordinates));b.pointFeatures.push(f);}
   else for(const path of g.type==='LineString'?[g.coordinates]:g.type==='MultiLineString'?g.coordinates:[])for(let i=1;i<path.length;i++){b.lines.push(...world(path[i-1]),...world(path[i]));b.lineFeatures.push(f);}
  }
  for(const [key,b] of bins)for(const kind of ['lines','points'])if(b[kind].length){const geometry=new THREE.BufferGeometry();geometry.setAttribute('position',new THREE.Float32BufferAttribute(b[kind],3));geometry.computeBoundingSphere();const o=kind==='lines'?new THREE.LineSegments(geometry):new THREE.Points(geometry);o.userData={key,features:kind==='lines'?b.lineFeatures:b.pointFeatures,kind};o.updateMatrixWorld();objects.push(o);}
  const crsByKey=new Map(catalog.layers.map(l=>[l.operator+':'+l.name,l.crs]));for(const o of objects)o.userData.crs=crsByKey.get(o.userData.key);
 }
 function screen(v,r){const p=v.clone().project(camera);return {x:(p.x+1)*r.width/2+r.left,y:(1-p.y)*r.height/2+r.top,z:p.z};}
 function inspect(e){
  const visible=active();if(!visible||e.buttons||e.pointerType==='touch'){hide();return;}
  const r=canvas.getBoundingClientRect();pointer.set((e.clientX-r.left)/r.width*2-1,1-(e.clientY-r.top)/r.height*2);camera.updateMatrixWorld();ray.setFromCamera(pointer,camera);
  if(!ray.ray.intersectPlane(plane,target)){hide();return;}
  const distance=camera.position.distanceTo(target),threshold=Math.max(.0001,2*distance*Math.tan(THREE.MathUtils.degToRad(camera.fov/2))/r.height*10/camera.zoom);
  ray.params.Line.threshold=threshold;ray.params.Points.threshold=threshold;
  const hits=ray.intersectObjects(objects.filter(o=>visible.has(o.userData.key)),false);let best=null,bestDistance=8;
  for(const h of hits){const o=h.object,attr=o.geometry.attributes.position,a=new THREE.Vector3().fromBufferAttribute(attr,h.index),b=o.userData.kind==='lines'?new THREE.Vector3().fromBufferAttribute(attr,h.index+1):a.clone(),sa=screen(a,r),sb=screen(b,r);if(sa.z<-1||sa.z>1||sb.z<-1||sb.z>1)continue;
   const dx=sb.x-sa.x,dy=sb.y-sa.y,t=THREE.MathUtils.clamp(((e.clientX-sa.x)*dx+(e.clientY-sa.y)*dy)/(dx*dx+dy*dy||1),0,1),d=Math.hypot(e.clientX-sa.x-t*dx,e.clientY-sa.y-t*dy);
   if(d<bestDistance){bestDistance=d;const point=new THREE.Vector3();ray.ray.distanceSqToSegment(a,b,undefined,point);best={f:o.userData.features[o.userData.kind==='lines'?h.index/2:h.index],point,crs:o.userData.crs};}
  }
  if(!best){hide();return;}const p=best.f.properties,v=best.point,lon=(v.x/.32+600)/1200*.143986819-74.204367469,lat=4.664899642-(v.z/.32+613.39/2)/613.39*.073600119;
  const crs=p.sourceCRS||(p.operator==='EAAB'?'ESRI:102233 · MAGNA Ciudad Bogotá':best.crs||'No informado');
  tip.replaceChildren();const title=document.createElement('strong');title.textContent=p.operator+' · '+systems[p.operator];tip.append(title);
  const dl=document.createElement('dl');for(const [name,value] of [['Identidad',p.id||best.f.id],['ID de origen',p.fid],['Capa / sistema',p.cadLayer||p.layer],['Posición WGS84',`${lat.toFixed(7)}°, ${lon.toFixed(7)}° (lat., lon.)`],['Referencia de origen',crs],['Posicionamiento',p.coordinateReference||'Referencia de la geodatabase de origen'],['Fuente',p.source]]){const dt=document.createElement('dt'),dd=document.createElement('dd');dt.textContent=name;dd.textContent=String(value??'No informado');dl.append(dt,dd);}tip.append(dl);const note=document.createElement('small');note.textContent='Coordenadas del punto señalado sobre el trazado en planta. No representan profundidad.';tip.append(note);tip.dataset.featureId=best.f.id;tip.hidden=false;hovered=best.f.id;
  const box=tip.getBoundingClientRect();tip.style.left=Math.max(8,Math.min(e.clientX+16,innerWidth-box.width-8))+'px';tip.style.top=Math.max(8,Math.min(e.clientY+16,innerHeight-box.height-8))+'px';
 }
 function tick(now){frame=0;if(now-last<70){frame=requestAnimationFrame(tick);return;}last=now;if(event)inspect(event);}
 canvas.addEventListener('pointermove',e=>{event=e;if(!frame)frame=requestAnimationFrame(tick);});for(const name of ['pointerleave','pointerdown','wheel'])canvas.addEventListener(name,()=>{event=null;hide();},{passive:true});
 document.addEventListener('pointerdown',hide);document.addEventListener('mockupscenechange',hide);window.addEventListener('resize',hide);document.addEventListener('keydown',e=>{if(e.key==='Escape')hide();});
 return {setLayers,hide};
}
