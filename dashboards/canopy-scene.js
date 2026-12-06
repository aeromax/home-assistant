import * as THREE from 'https://cdn.jsdelivr.net/npm/three@0.169.0/build/three.module.min.js';
const $=s=>document.querySelector(s), $$=s=>[...document.querySelectorAll(s)];
const rand=(a=1,b=0)=>b+Math.random()*(a-b), clamp=(v,a,b)=>Math.max(a,Math.min(b,v)), mix=(a,b,t)=>a+(b-a)*t;
const srgb=c=>new THREE.Color(c);
let seed=20341; function random(){seed=(seed*1664525+1013904223)>>>0;return seed/4294967296;}
function r(a,b){return a+(b-a)*random()}
const PI=Math.PI;
// Every tunable color/value in one place. Seasonal entries pick spring/summer/autumn/winter; a `snow` key wins while it snows.
// Open the page with ?tune for live pickers; "Copy" puts the edited palette on the clipboard to paste back here.
const PALETTE={
 exposure:1.69,
 density:.5, // foliage amount: fraction of the original leaf count (leaves grow to keep coverage). Higher = fuller but slower.
 // Feature tree only: leaf size (1 = normal) and fullness (fraction of leaves shown) per season. Both apply live.
 // Spring = small buds plus blossoms, winter = a few big leaves hanging on.
 foliage:{spring:{size:.42,fullness:.55},summer:{size:1,fullness:1},autumn:{size:1,fullness:.8},winter:{size:1.7,fullness:.035}},
 nightLight:.45, // light level at full night relative to evening
 // Sky gradient stops, as height above the horizon (0 = horizon, 1 = straight up). horizon→mid blends from horizonFrom to midAt,
 // mid→top from topFrom to topAt; glowAt is the warm band just above the horizon.
 skyStops:{horizonFrom:-0.5,midAt:-0.27,topFrom:-0.05,topAt:0.32,glowAt:0.15},
 bark:'#55423a',
 sky:{evening:{top:'#00408f',mid:'#ffbe4d',horizon:'#f46d25'},night:{top:'#02060d',mid:'#08121c',horizon:'#1c2027'},dawn:{top:'#cce0ff',mid:'#f29f63',horizon:'#ff8c66'},day:{top:'#38a5ff',mid:'#94c1d4',horizon:'#e9dbc1'},dusk:{top:'#889fce',mid:'#ffae00',horizon:'#e9a573'},storm:{top:'#857c51',mid:'#5f5b44',horizon:'#667482'},overcastDay:{top:'#b0bfc9',mid:'#c4c9cf',horizon:'#ffffff'},overcastNight:{top:'#162434',mid:'#4a5e6b',horizon:'#7f7f7d'},overcastDark:{top:'#070b10',mid:'#141c22',horizon:'#262a2c'}},
 light:{rimNight:'#ffbe88',rimDay:'#fbeccb',rimGolden:'#fda863',moonNight:'#b3d1ff',moonDay:'#fff0d8',fogFog:'#788b8c',fogDay:'#c4eff8',fogEvening:'#405463',fogNight:'#0d151c'},
 house:{siding:'#3b3a4b',sidingEdge:'#3f3e56',trim:'#e7e6df',shutter:'#050506',door:'#e6e6e6',stone:'#6b6b6b',brick:'#6f3b2f',asphalt:'#383d3d',glassDay:'#546875',glassLit:'#7a6b56'},
 ground:{spring:'#7ca773',summer:'#638a57',autumn:'#9d815d',winter:'#b6866d'},
 lawn:{spring:'#71894d',summer:'#567344',autumn:'#6d774b',winter:'#785636',snow:'#c6d1cd'},
 tree:{spring:'#83bb3e',summer:'#3f7a2e',winter:'#7b5532'}, // autumn uses fallTree
 blossom:'#f7dde4',
 // Cloud colors: fair = cumulus/alto/cirrus, overcast = stratus, rain = nimbostratus, storm = cumulonimbus (dimmed by time of day in code).
 clouds:{fair:'#ffffff',overcast:'#c3cbd0',rain:'#8f999f',storm:'#596169'},
 // Autumn: every leaf picks one of these (feature tree, its fallen/falling leaves, and the background woods).
 fallTree:['#e8471c','#d6301e','#f07a1a','#c9261a','#f29a22','#b8241a'],
 fallWoodland:['#b8441e','#c9731f','#8f3a1c','#d49a2a','#7a4a22','#a85a24','#c25a2a'],
 woodland:{spring:'#33472c',summer:'#223228',winter:'#223228'}, // autumn uses fallWoodland
 maple:{spring:'#994d59',summer:'#74434d',autumn:'#91452f',winter:'#74434d'},
 mapleTrunk:{spring:'#75382f',summer:'#75382f',autumn:'#943f29',winter:'#5d4640'},
 hedge:{spring:'#304b35',summer:'#304b35',autumn:'#304b35',winter:'#435449'},
 hydrangea:{spring:'#3f6946',summer:'#3f6946',autumn:'#63734a',winter:'#3f6946'},
 shrub:{spring:'#0e410c',summer:'#354c34',autumn:'#354c34',winter:'#526154'},
 bloom:{spring:'#ff2ef8',summer:'#9a94b5',autumn:'#9b7c79',winter:'#7e7969'},
 flowers:{spring:'#9aabd4',summer:'#9aabd4',autumn:'#99858e',winter:'#9aabd4'},
 accents:{gold:'#a5b64f',grass:'#8ea753',pink:'#b964a4',purple:'#9a80be'},
 mulch:{spring:'#420000',summer:'#420000',autumn:'#420000',winter:'#420000',snow:'#420000'},
};
const TUNE=new URLSearchParams(location.search).has('tune');
const mergePalette=(to,from)=>{for(const k in from)k in to&&(typeof to[k]==='object'?mergePalette(to[k],from[k]):(to[k]=from[k]));};
if(TUNE)try{mergePalette(PALETTE,JSON.parse(localStorage.getItem('canopyPalette')||'{}'));}catch{}
const seasonal=o=>(state.weather==='snow'&&o.snow)||o[state.season];
const today=new Date();
const localParts=new Intl.DateTimeFormat('en-US',{timeZone:'America/New_York',month:'numeric',hour:'numeric',minute:'numeric',hourCycle:'h23'}).formatToParts(today);
const localValue=key=>Number(localParts.find(p=>p.type===key).value);
const month=localValue('month')-1,hour=localValue('hour')+localValue('minute')/60;
// December decorations: on in December (home clock); ?holiday=1 / ?holiday=0 forces on / off.
const holidayParam=new URLSearchParams(location.search).get('holiday'),holidayOn=holidayParam==='1'||(holidayParam!=='0'&&month===11);
const naturalSeason=month>=2&&month<=4?'spring':month>=5&&month<=7?'summer':month>=8&&month<=10?'autumn':'winter';
const naturalPhase=hour<6?'night':hour<8?'dawn':hour<17?'day':hour<19?'dusk':hour<20?'evening':'night'; // fallback until sun.sun arrives
const state={season:naturalSeason,phase:naturalPhase,weather:'clear',wind:28,windDir:270,haze:0,cloud:0.18,cloudLayers:[],gustMph:0,precip:.65,temperature:65,windMph:9,location:'Trumbull, Connecticut',synced:false,dragging:false};
const canvas=$('#scene');
const renderer=new THREE.WebGLRenderer({canvas,antialias:true,alpha:false,powerPreference:'high-performance'});
// Render 1:1 with the screen's physical pixels (1080x1920 on the Cozyla) so nothing is upscaled.
// MSAA is close to free on tiled mobile GPUs; pixel count is the real cost. ?res=.75 renders smaller if needed.
renderer.setPixelRatio(Number(new URLSearchParams(location.search).get('res')) || devicePixelRatio);
renderer.setSize(innerWidth,innerHeight,false);
renderer.outputColorSpace=THREE.SRGBColorSpace;
renderer.toneMapping=THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure=PALETTE.exposure;
renderer.shadowMap.enabled=true;
renderer.shadowMap.type=THREE.PCFSoftShadowMap;
renderer.shadowMap.autoUpdate=false; // shadows only re-render when conditions change (updateEnvironment)
const scene=new THREE.Scene();scene.fog=new THREE.FogExp2(0x293b49,.008);
const camera=new THREE.PerspectiveCamera(40,innerWidth/innerHeight,.1,300);
let orbit=0,targetOrbit=0, orbitY=0,targetOrbitY=0, zoom=1, targetZoom=1;
let clock=new THREE.Clock(), t=0;
const cameraFocus=new THREE.Vector3(2,2.7,-7), targetFocus=cameraFocus.clone();
function positionCamera(dt=1/60){const dist=(innerWidth<innerHeight?50:26.5)*zoom;cameraFocus.lerp(targetFocus,1-Math.exp(-dt*6));camera.position.set(cameraFocus.x+Math.sin(orbit+.19)*dist,5.8+orbitY,cameraFocus.z+Math.cos(orbit+.19)*dist);camera.lookAt(cameraFocus)}
positionCamera();

// Sky is a true panoramic gradient shader, not a flat background image.
const skyUniform={uTop:{value:srgb('#0b1930')},uMid:{value:srgb('#244354')},uHorizon:{value:srgb('#a07870')},uTime:{value:0},uCloud:{value:.18},uStops:{value:new THREE.Vector4()},uGlow:{value:0}};
const skyMat=new THREE.ShaderMaterial({side:THREE.BackSide,depthWrite:false,uniforms:skyUniform,vertexShader:`varying vec3 vDir; void main(){vDir=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);}`,fragmentShader:`varying vec3 vDir;uniform vec3 uTop,uMid,uHorizon;uniform float uTime,uCloud,uGlow;uniform vec4 uStops;void main(){float y=normalize(vDir).y;float a=smoothstep(uStops.x,uStops.y,y);vec3 c=mix(uHorizon,uMid,a);c=mix(c,uTop,smoothstep(uStops.z,uStops.w,y));float glow=exp(-pow((y-uGlow)*8.0,2.0));c+=vec3(.044,.027,.013)*glow*(1.0-uCloud*.6);gl_FragColor=vec4(c,1.0);}`});
const sky=new THREE.Mesh(new THREE.SphereGeometry(160,48,30),skyMat);scene.add(sky);
const skylight=new THREE.HemisphereLight(0xbed6f1,0x3b2e28,1.4);scene.add(skylight);
const moonlight=new THREE.DirectionalLight(0xb3d3f5,2.0);moonlight.position.set(-8,18,10);moonlight.castShadow=true;moonlight.shadow.mapSize.set(2048,2048);moonlight.shadow.camera.left=-16;moonlight.shadow.camera.right=16;moonlight.shadow.camera.top=17;moonlight.shadow.camera.bottom=-15;moonlight.shadow.normalBias=.027;moonlight.shadow.bias=-.0002;scene.add(moonlight);
const rimlight=new THREE.DirectionalLight(0xffba70,3.3);rimlight.position.set(9,11,-10);scene.add(rimlight);
const fillLight=new THREE.DirectionalLight(0xf5e6c4,.6);fillLight.position.set(2,10,12);scene.add(fillLight);

// Rolling terrain with muted variation and shadowing.
const groundGeo=new THREE.PlaneGeometry(100,100,110,110);groundGeo.rotateX(-PI/2);
const gc=groundGeo.attributes.position, terrainColors=[];
for(let i=0;i<gc.count;i++){
 const x=gc.getX(i),z=gc.getZ(i),dist=Math.sqrt(x*x+z*z);
 let y=-.29+.10*Math.sin(x*.27)*Math.cos(z*.24)+.08*Math.sin(x*.7+z*.15)+.05*Math.sin(z*.89);
 y-=Math.max(0,dist-12)*.018;
 // Blend the raised front lawn into the meadow and cut the garage approach.
 const smooth=(a,b,v)=>{const q=clamp((v-a)/(b-a),0,1);return q*q*(3-2*q);};
 const lawnGrade=1.93*Math.pow(clamp((5-z)/10,0,1),.78)-.38;
 const lawnWeight=smooth(-10,-6,x)*(1-smooth(4.1,4.5,x))*smooth(-9,-5.8,z)*(1-smooth(4.5,7,z));
 y=mix(y,Math.max(y,lawnGrade),lawnWeight);
 if(x>4.22&&x<9.95&&z>-6.2&&z<10.5)y=Math.min(y,-.46);
 if(x>-5.5&&x<9.5&&z>-14.2&&z<-6)y=Math.min(y,-.46);
 gc.setY(i,y);
 const n=(Math.sin(x*.91)*Math.cos(z*.68)+Math.sin(x*.17+z*.5))*.045;
 const c=new THREE.Color('#506044').offsetHSL(0,0,n);terrainColors.push(c.r,c.g,c.b)
}
groundGeo.setAttribute('color',new THREE.Float32BufferAttribute(terrainColors,3));groundGeo.computeVertexNormals();
const groundMat=new THREE.MeshStandardMaterial({vertexColors:true,roughness:1,metalness:0});
const ground=new THREE.Mesh(groundGeo,groundMat);ground.receiveShadow=true;scene.add(ground);
// Dark rings of distant landscape, subtle enough to stay behind the subject.
const hills=[];for(let layer=0;layer<3;layer++){
 const points=[];for(let i=0;i<=64;i++){const x=-100+i*3.125; const y=-1.9+layer*.77+Math.sin(i*.2+layer)*(.55+layer*.21)+Math.cos(i*.48+layer)*.38;points.push(new THREE.Vector2(x,y))}
 const shape=new THREE.Shape();shape.moveTo(-100,-20);for(const p of points)shape.lineTo(p.x,p.y);shape.lineTo(100,-20);shape.closePath();
 const mat=new THREE.MeshBasicMaterial({color:layer===0?0x273b3c:layer===1?0x314a51:0x3a525b,transparent:true,opacity:layer===0?.8:.43,depthWrite:false});
 const mesh=new THREE.Mesh(new THREE.ShapeGeometry(shape),mat);mesh.position.z=-42-layer*22;mesh.renderOrder=-3;scene.add(mesh);hills.push(mesh)
}

const helper=new THREE.Object3D();

// Tiny distant stars. Their shimmer is damped by cloud coverage.
const starCount=950, starPos=new Float32Array(starCount*3),starTwinkle=[];
for(let i=0;i<starCount;i++){const a=r(.06,PI-.06), b=r(.05,PI*.94),rad=105;starPos[i*3]=Math.sin(b)*Math.cos(a)*rad*1.8;starPos[i*3+1]=Math.cos(b)*rad+29;starPos[i*3+2]=-Math.abs(Math.sin(b)*Math.sin(a))*rad-10;starTwinkle.push(r(0,6))}
const starGeom=new THREE.BufferGeometry();starGeom.setAttribute('position',new THREE.BufferAttribute(starPos,3));
const starMat=new THREE.PointsMaterial({color:0xf3efe6,size:.16,sizeAttenuation:true,transparent:true,opacity:.7,depthWrite:false});const stars=new THREE.Points(starGeom,starMat);scene.add(stars);
// Gentle, circular haze texture reused by cloud wisps, sunlight and fog.
function glowTexture(){const c=document.createElement('canvas');c.width=c.height=128;const ctx=c.getContext('2d');const grad=ctx.createRadialGradient(64,64,0,64,64,63);grad.addColorStop(0,'rgba(255,255,255,0.7)');grad.addColorStop(.24,'rgba(255,255,255,.45)');grad.addColorStop(.55,'rgba(255,255,255,.17)');grad.addColorStop(1,'rgba(255,255,255,0)');ctx.fillStyle=grad;ctx.fillRect(0,0,128,128);return new THREE.CanvasTexture(c)}
const blurTex=glowTexture();
// Clouds: a pool of low-poly clusters (flat-shaded icosahedron puffs merged into one mesh each).
// The live cloud layers (NWS: amount + base height) pick each cloud's shape; cover picks how many show.
const puffGeo=new THREE.IcosahedronGeometry(1,0),puffM=new THREE.Matrix4(),puffS=new THREE.Matrix4(),puffR=new THREE.Matrix4(),puffE=new THREE.Euler();
const seeded=seed=>(a=0,b=1)=>{seed=seed*16807%2147483647;return a+(b-a)*(seed-1)/2147483646;};
// Each shape: puffs as [x,y,z, sx,sy,sz] around the cloud's base.
const CLOUD_SHAPES={
 cumulus:R=>{const w=R(8,14),n=6,p=[[0,.5,0,w*.55,1.1,2.4]];for(let i=0;i<n;i++){const u=i/(n-1)-.5,rad=R(1.9,2.7)*(1-Math.abs(u)*.8);p.push([u*w,rad*.6+R(0,1.4)*(1-Math.abs(u)*2),R(-1,1),rad*1.2,rad,rad]);}return p;},
 stratus:R=>Array.from({length:9},(_,i)=>[(i/8-.5)*R(26,36),R(-.3,.3),R(-3,3),R(3.5,5.5),R(.8,1.3),R(2.5,4)]),
 nimbostratus:R=>[...Array.from({length:9},(_,i)=>[(i/8-.5)*R(24,34),R(0,.6),R(-3,3),R(4,6),R(1.6,2.4),R(3,4)]),...Array.from({length:5},()=>[R(-13,13),-R(1.4,2.4),R(-2,2),R(1.5,3),R(.6,1.1),R(1.5,2)])],
 cumulonimbus:R=>{const p=[[0,0,0,10,2.4,5]];for(let k=0;k<6;k++){const rad=R(3.2,4)*(1-k*.05);p.push([R(-1.2,1.2)+k*.3,2+k*3.1,R(-1,1),rad,rad*1.1,rad]);}p.push([3,21.5,0,15,1.6,6],[9,21,0,8,1.1,4],[-4,20.6,0,6,1.2,4]);return p;},
 altocumulus:R=>Array.from({length:12},()=>[R(-8,8),R(-.5,.5),R(-4,4),R(.8,1.5),R(.5,.8),R(.8,1.2)]),
 cirrus:R=>Array.from({length:4},()=>[R(-7,7),R(-1.5,1.5),R(-3,3),R(5,9),R(.12,.22),R(.6,1)]),
};
// Base height range, how many of the pool a full layer uses, palette key, opacity.
const CLOUD_KINDS={cumulus:[[14,24],12,'fair',1],stratus:[[10,18],9,'overcast',1],nimbostratus:[[7,12],9,'rain',1],cumulonimbus:[[7,10],3,'storm',1],altocumulus:[[20,27],14,'fair',.92],cirrus:[[27,34],8,'fair',.55]};
function cloudGeometry(kind,seed){
 const R=seeded(seed),puffs=CLOUD_SHAPES[kind](R),src=puffGeo.attributes.position.array,out=new Float32Array(src.length*puffs.length),v=new THREE.Vector3();
 puffs.forEach(([x,y,z,sx,sy,sz],k)=>{
  // rotate the puff first, then squash it, so every puff has different facets but flat shapes stay flat
  puffM.makeTranslation(x,y,z).multiply(puffS.makeScale(sx,sy,sz)).multiply(puffR.makeRotationFromEuler(puffE.set(R(0,6),R(0,6),R(0,6))));
  for(let i=0;i<src.length;i+=3){v.fromArray(src,i).applyMatrix4(puffM).toArray(out,k*src.length+i);}
 });
 const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.BufferAttribute(out,3));g.computeVertexNormals();return g;}
const clouds=[];for(let i=0;i<30;i++){
 const mesh=new THREE.Mesh(new THREE.BufferGeometry(),new THREE.MeshLambertMaterial({flatShading:true,fog:false,transparent:true}));
 const x=r(-34,34);mesh.position.set(x,0,-r(34,66));mesh.visible=false;scene.add(mesh);clouds.push({mesh,base:x,vel:r(.6,1.4),v:r(0,1),size:r(.55,.95),seed:1+Math.floor(r(1,1e6)),kind:null});
}
const hazes=[];for(let i=0;i<28;i++){const m=new THREE.SpriteMaterial({map:blurTex,color:0xd3ddd0,transparent:true,opacity:.025,depthWrite:false});const s=new THREE.Sprite(m);s.position.set(r(-22,22),r(.1,3.5),r(-19,12));s.scale.set(r(7,20),r(1,4),1);scene.add(s);hazes.push({mesh:s,base:s.position.x,drift:r(.06,.22)})}
const sunMat=new THREE.SpriteMaterial({map:blurTex,color:0xffc181,blending:THREE.AdditiveBlending,transparent:true,opacity:.25,depthWrite:false});const sunlight=new THREE.Sprite(sunMat);sunlight.scale.set(38,38,1);sunlight.position.set(-27,16,-78);scene.add(sunlight);
const moonMat=new THREE.MeshBasicMaterial({color:0xe5e8da,transparent:true,opacity:.75,depthWrite:false});const moon=new THREE.Mesh(new THREE.SphereGeometry(1.4,24,12),moonMat);moon.position.set(29,25,-80);scene.add(moon);

// Weather particles are actual 3D particles with independent fall trajectories.
const maxRain=1750,maxSnow=1150;
function makeParticles(n,color,size,opacity){const pos=new Float32Array(n*3),data=[];for(let i=0;i<n;i++){pos[i*3]=r(-17,17);pos[i*3+1]=r(0,16);pos[i*3+2]=r(-15,16);data.push({speed:r(.4,1),wiggle:r(0,PI*2)})}const geo=new THREE.BufferGeometry();geo.setAttribute('position',new THREE.BufferAttribute(pos,3));const mat=new THREE.PointsMaterial({color,size,map:blurTex,transparent:true,opacity,depthWrite:false,sizeAttenuation:true});const mesh=new THREE.Points(geo,mat);scene.add(mesh);mesh.visible=false;return{mesh,geo,data,pos,n}}
// sized for the portrait camera, which sits ~2x farther back than the PoC's
const rain=makeParticles(maxRain,0xc6deec,.14,.65),snow=makeParticles(maxSnow,0xf0f5fc,.4,.95);
// Wind blows toward bearing+180. ponytail: assumes the camera looks north (house faces south); rotate here if not.
// The direction wanders a little (more for snow) and strength gusts, so it never looks mechanical.
const windVec={x:1,z:0,gust:1};
function updateWind(){const swirl=state.weather==='snow'?.9:.25,a=((+state.windDir||0)+180)*PI/180+Math.sin(t*.13)*swirl+Math.sin(t*.37)*swirl*.4;
 windVec.x=Math.sin(a);windVec.z=-Math.cos(a);const peak=state.gustMph>state.windMph?Math.min(2,state.gustMph/Math.max(state.windMph,1)):1.3;windVec.gust=.75+(peak-.75)*(.5+.5*Math.sin(t*.9)*Math.sin(t*2.3));}
function animatePrecip(group,dt,mode,wind){const snowing=mode==='snow', velocity=snowing?1.4:15;const p=group.pos;for(let i=0;i<group.n;i++){
 let x=p[i*3],y=p[i*3+1],z=p[i*3+2];y-=dt*velocity*group.data[i].speed;
 const push=dt*wind*windVec.gust*(snowing?3.2:5);
 x+=push*windVec.x+(snowing?Math.sin(t+group.data[i].wiggle)*dt*.18:0);z+=push*windVec.z;
 if(x>19)x-=38;else if(x<-19)x+=38;if(z>16)z-=31;else if(z<-15)z+=31;
 if(y<-.2){y=15+r(0,4);x=r(-19,19);z=r(-15,16)}p[i*3]=x;p[i*3+1]=y;p[i*3+2]=z;
}group.geo.attributes.position.needsUpdate=true}

// Optional ground frost and spring blossom dots, subtly visible in scene.
const sparkleGeom=new THREE.SphereGeometry(.035,5,4);
const blossoms=new THREE.InstancedMesh(sparkleGeom,new THREE.MeshBasicMaterial({color:0xe9bfc8}),160);scene.add(blossoms);
for(let i=0;i<160;i++){let a=r(0,PI*2),rr=r(1,13);helper.position.set(Math.cos(a)*rr,-.13,Math.sin(a)*rr);helper.scale.setScalar(r(.45,1.4));helper.rotation.set(0,0,0);helper.updateMatrix();blossoms.setMatrixAt(i,helper.matrix)}blossoms.instanceMatrix.needsUpdate=true;

// House modeled from the two supplied front and right-side photographs.
// Dimensions are visually estimated; every visible architectural element is geometry.
const house = new THREE.Group(); house.name='Photo-reference raised ranch';
house.position.set(2,-.38,-10); scene.add(house);
const houseBatch = new Map(), houseDummy = new THREE.Object3D();
let houseSeed=73451;
// Build fn() as usual (same random draws, so nothing else in the scene shifts), then drop what it added to the instance batches when cond.
function hideIf(cond,fn){const snap=new Map([...houseBatch].map(([k,v])=>[k,v.matrices.length]));fn();if(cond)for(const [k,v] of [...houseBatch]){const n=snap.get(k)||0;if(n)v.matrices.length=n;else houseBatch.delete(k);}}
function hr(a=0,b=1){houseSeed=(houseSeed*1664525+1013904223)>>>0;return a+(b-a)*houseSeed/4294967296;}
const hm={
 siding:new THREE.MeshStandardMaterial({color:'#70818a',roughness:.83}),
 sidingEdge:new THREE.MeshStandardMaterial({color:'#586b77',roughness:.87}),
 trim:new THREE.MeshStandardMaterial({color:'#e7e6df',roughness:.64}),
 shutter:new THREE.MeshStandardMaterial({color:'#202e38',roughness:.84}),
 stone:new THREE.MeshStandardMaterial({color:'#87877d',roughness:1}),
 mortar:new THREE.MeshStandardMaterial({color:'#535958',roughness:1}),
 brick:new THREE.MeshStandardMaterial({color:'#86554a',roughness:1}),
 metal:new THREE.MeshStandardMaterial({color:'#263135',metalness:.65,roughness:.4}),
 glass:new THREE.MeshStandardMaterial({color:'#546875',emissive:'#ffbb66',emissiveIntensity:0,roughness:.21,metalness:.28}),
 door:new THREE.MeshStandardMaterial({color:'#b6c2c7',roughness:.64}),
 asphalt:new THREE.MeshStandardMaterial({color:'#383d3d',roughness:1}),
 soil:new THREE.MeshStandardMaterial({color:'#3d332a',roughness:1}),
 lawn:new THREE.MeshStandardMaterial({color:'#5c7249',roughness:1}),
 shrub:new THREE.MeshStandardMaterial({color:'#354c34',roughness:1}),
 maple:new THREE.MeshStandardMaterial({color:'#75382f',roughness:.9}),
 bloom:new THREE.MeshStandardMaterial({color:'#9a94b5',roughness:.9}),
 snow:new THREE.MeshStandardMaterial({color:'#e8f0f5',roughness:.95}),
 light:new THREE.MeshStandardMaterial({color:'#ffcf83',emissive:'#ffbe62',emissiveIntensity:2,roughness:.4})
};
const hboxGeo=new THREE.BoxGeometry(1,1,1), hballGeo=new THREE.IcosahedronGeometry(1,1);
function hInstance(geo,mat,x,y,z,sx,sy,sz,rx=0,ry=0,rz=0){
 let key=geo.uuid+mat.uuid;if(!houseBatch.has(key))houseBatch.set(key,{geo,mat,matrices:[]});
 houseDummy.position.set(x,y,z);houseDummy.rotation.set(rx,ry,rz);houseDummy.scale.set(sx,sy,sz);houseDummy.updateMatrix();houseBatch.get(key).matrices.push(houseDummy.matrix.clone());
}
function hb(mat,x,y,z,w,h,d,rx=0,ry=0,rz=0){hInstance(hboxGeo,mat,x,y,z,w,h,d,rx,ry,rz);}
function hBall(mat,x,y,z,sx,sy=sx,sz=sx){hInstance(hballGeo,mat,x,y,z,sx,sy,sz,hr(-.2,.2),hr(0,6.28));}
function hRod(a,b,radius,mat=hm.metal){const v=new THREE.Vector3().subVectors(b,a);const geo=new THREE.CylinderGeometry(radius,radius,v.length(),8);const mesh=new THREE.Mesh(geo,mat);mesh.position.copy(a).add(b).multiplyScalar(.5);mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0,1,0),v.normalize());mesh.castShadow=true;house.add(mesh);return mesh;}
const W=14.8,D=8,front=4.03,eave=5.0,ridge=6.72;
// Two floors, with the lower floor exposed at the garage and right elevation.
hb(hm.siding,0,2.5,0,W,5,D);
hb(hm.stone,0,.10,0,W+.08,.20,D+.08);
// Lap siding with physical shadow lines. Windows project beyond the siding surface.
for(let y=.28;y<4.94;y+=.135){
 hb(hm.siding,0,y,4.04,W,.13,.06);hb(hm.sidingEdge,0,y-.054,4.079,W,.012,.014);
 hb(hm.siding,0,y,-4.04,W,.13,.06);
 for(const side of [-1,1]){hb(hm.siding,side*7.42,y,0,.06,.13,D);hb(hm.sidingEdge,side*7.46,y-.054,0,.014,.012,D);}
}
// Side gables, including individually stepped horizontal siding.
for(const side of [-1,1]){
 const shape=new THREE.Shape();shape.moveTo(-4,0);shape.lineTo(0,ridge-eave);shape.lineTo(4,0);shape.closePath();
 const gable=new THREE.Mesh(new THREE.ShapeGeometry(shape),hm.siding);gable.rotation.y=side*PI/2;gable.position.set(side*7.4,eave,0);house.add(gable);
 for(let y=eave+.08;y<ridge;y+=.135){const span=D*(1-(y-eave)/(ridge-eave));hb(hm.siding,side*7.43,y,0,.08,.13,Math.max(.03,span));}
}
// Procedural asphalt shingles: texture supplies aggregate and staggered joints,
// while roof, fascia, soffit, gutters, ridge cap and trim are real geometry.
const roofCanvas=document.createElement('canvas');roofCanvas.width=1024;roofCanvas.height=512;
const roofCtx=roofCanvas.getContext('2d');roofCtx.fillStyle='#555855';roofCtx.fillRect(0,0,1024,512);
for(let row=0;row<16;row++)for(let col=-1;col<17;col++){
 const shade=Math.round(hr(72,90)),x=col*64+(row%2)*32,y=row*32;
 roofCtx.fillStyle=`rgb(${shade},${shade+2},${shade+1})`;roofCtx.fillRect(x,y,63,31);
 roofCtx.fillStyle='rgba(12,18,20,.45)';roofCtx.fillRect(x,y+28,64,3);
 for(let i=0;i<90;i++){roofCtx.fillStyle=hr()>.5?'rgba(200,204,192,.18)':'rgba(0,0,0,.2)';roofCtx.fillRect(x+hr(0,64),y+hr(0,28),1.5,1.5);}
}
const roofTex=new THREE.CanvasTexture(roofCanvas);roofTex.colorSpace=THREE.SRGBColorSpace;roofTex.wrapS=roofTex.wrapT=THREE.RepeatWrapping;roofTex.repeat.set(2,1.6);roofTex.anisotropy=renderer.capabilities.getMaxAnisotropy();
const roofMat=new THREE.MeshStandardMaterial({map:roofTex,bumpMap:roofTex,bumpScale:.045,roughness:.97});
const pitch=Math.atan2(ridge-eave,4),slopeLength=Math.hypot(4.4,(ridge-eave)*1.1),roofSnow=[];
for(const sign of [-1,1]){
 hb(roofMat,0,(ridge+eave)/2-.06,sign*2.2,15.65,.15,slopeLength,sign*pitch);
 hb(hm.trim,0,eave-.22,sign*4.35,15.65,.14,.19);
 hb(hm.trim,0,eave-.31,sign*4.17,15.45,.06,.47);
 for(let x=-7.55;x<=7.55;x+=.12)hb(hm.sidingEdge,x,eave-.345,sign*4.17,.01,.012,.41);
 hRod(new THREE.Vector3(-7.8,eave-.13,sign*4.43),new THREE.Vector3(7.8,eave-.13,sign*4.43),.065,hm.trim);
 const snowCap=new THREE.Mesh(hboxGeo,hm.snow);snowCap.position.set(0,(ridge+eave)/2+.047,sign*2.2);snowCap.scale.set(15.7,.045,slopeLength);snowCap.rotation.x=sign*pitch;snowCap.visible=false;house.add(snowCap);roofSnow.push(snowCap);
 for(const side of [-1,1])hRod(new THREE.Vector3(side*7.8,eave-.15,sign*4.42),new THREE.Vector3(side*7.8,ridge-.1,0),.065,hm.trim);
}
hb(roofMat,0,ridge+.02,0,15.6,.09,.17);
for(const x of [-7.48,7.48]){
 hb(hm.trim,x,2.47,4.1,.13,4.9,.16);
 const top=new THREE.Vector3(x,eave-.22,4.43),bend=new THREE.Vector3(x,4.51,4.12),bottom=new THREE.Vector3(x,.2,4.12);
 hRod(top,bend,.055,hm.trim);hRod(bend,bottom,.055,hm.trim);hRod(bottom,new THREE.Vector3(x,.1,4.5),.055,hm.trim);
}
// Red-brick chimney on the left roof, staggered individual masonry courses.
hb(hm.mortar,-6.35,6.23,-1.3,.88,2.7,.79);
for(let y=5;y<7.58;y+=.13){const row=Math.round((y-5)/.13);for(let i=0;i<4;i++){
 const x=-6.75+i*.215+(row%2)*.09;
 if(x<-5.96)for(const z of [-1.7,-.9])hb(hm.brick,x,y,z,.20,.115,.06);
 for(const side of [-1,1])hb(hm.brick,-6.35+side*.455,y,-1.6+i*.20,.05,.115,.185);
}}
hb(hm.stone,-6.35,7.6,-1.3,1.04,.11,.95);hb(hm.metal,-6.35,7.68,-1.3,.44,.10,.41);

// A local window group can be rotated to any elevation.
function hWindow(x,y,z,width,height,panes=2,shutters=true,rotation=0,grille=true){
 const group=new THREE.Group();group.position.set(x,y,z);group.rotation.y=rotation;house.add(group);
 // Window components are collected with their group transform baked in.
 function box(mat,lx,ly,lz,w,h,d){houseDummy.position.set(lx,ly,lz);houseDummy.rotation.set(0,0,0);houseDummy.scale.set(w,h,d);houseDummy.updateMatrix();group.updateMatrix();const m=new THREE.Matrix4().multiplyMatrices(group.matrix,houseDummy.matrix);const key=hboxGeo.uuid+mat.uuid;if(!houseBatch.has(key))houseBatch.set(key,{geo:hboxGeo,mat,matrices:[]});houseBatch.get(key).matrices.push(m);}
 box(hm.shutter,0,0,0,width+.22,height+.22,.1);
 box(hm.glass,0,0,.066,width,height,.08);
 for(const sign of [-1,1]){box(hm.trim,sign*(width/2+.055),0,.12,.10,height+.21,.12);box(hm.trim,0,sign*(height/2+.055),.12,width+.2,.10,.12);}
 box(hm.trim,0,-height/2-.12,.17,width+.29,.07,.22);
 for(let p=1;p<panes;p++)box(hm.trim,-width/2+width*p/panes,0,.15,.075,height,.1);
 if(grille)for(let p=0;p<panes;p++){
  const cx=-width/2+width*(p+.5)/panes,pw=width/panes;
  box(hm.trim,cx,0,.16,pw,.048,.04);
  for(const sy of [-height/4,height/4])box(hm.trim,cx,sy,.165,pw,.019,.04);
  for(const sx of [-pw/6,pw/6])box(hm.trim,cx+sx,0,.165,.018,height,.04);
 }
 if(shutters)for(const sign of [-1,1]){
  const sx=sign*(width/2+.30);box(hm.shutter,sx,0,.05,.39,height+.04,.1);
  for(let yy=-height/2+.07;yy<height/2;yy+=.072)box(hm.sidingEdge,sx,yy,.11,.29,.022,.022);
  for(const sy of [-1,1])box(hm.shutter,sx,sy*(height/2-.11),.14,.37,.05,.04);
 }
}
// Front: large picture window, entry, two double sash windows.
hWindow(-5.35,3.61,4.12,2.85,1.58,1,true,0,false);
// Wider central picture pane, with narrow flanking sash frames.
hb(hm.glass,-5.35,3.61,4.31,1.58,1.52,.02);
for(const x of [-6.18,-4.52])hb(hm.trim,x,3.61,4.36,.072,1.62,.08);
// flanking sashes keep their horizontal rails; no vertical bars (too thin to render cleanly)
for(const x of [-6.48,-4.22])for(const dy of [-.395,0,.395])hb(hm.trim,x,3.61+dy,4.29,.6,dy?.019:.048,.04);
hWindow(.65,3.66,4.12,1.7,1.5,2,true,0);
hWindow(4.6,3.66,4.12,1.72,1.5,2,true);
hWindow(7.49,3.7,1.8,1.08,1.47,1,true,PI/2);
hWindow(7.49,3.7,-1.6,1.05,1.47,1,true,PI/2);
hWindow(7.49,1.24,1.7,.95,.61,1,false,PI/2);
hWindow(7.49,1.24,-2.2,.75,.55,1,false,PI/2);
// Rear is necessarily inferred from the unseen elevation; keep it simple.
hWindow(-4,3.6,-4.12,1.7,1.4,2,false,PI);
hWindow(1,3.6,-4.12,1.7,1.4,2,false,PI);
hWindow(5,3.6,-4.12,1.4,1.4,2,false,PI);
// Entry and storm door with glazing, lower inset panels, handle, wreath.
const entryX=-2.4;
hb(hm.shutter,entryX,3.21,4.13,1.15,2.30,.10);
hb(hm.door,entryX,3.21,4.22,1.01,2.16,.1);
for(const sign of [-1,1])hb(hm.trim,entryX+sign*.59,3.21,4.26,.12,2.42,.13);
hb(hm.trim,entryX,4.40,4.26,1.3,.12,.13);
hb(hm.glass,entryX,3.97,4.28,.66,.48,.035);
for(const dx of [-.11,.11])hb(hm.trim,entryX+dx,3.97,4.32,.026,.48,.025);
hb(hm.trim,entryX,3.97,4.32,.66,.025,.025);
for(const y of [2.68,3.13])hb(hm.trim,entryX,y,4.29,.68,.30,.022);
hb(hm.metal,entryX-.38,3.12,4.37,.035,.18,.07);
const wreath=new THREE.Mesh(new THREE.TorusGeometry(.21,.048,6,30),hm.shrub);wreath.position.set(entryX,3.49,4.37);house.add(wreath);
for(let i=0;i<30;i++){const a=i/30*PI*2;hBall(hm.shrub,entryX+Math.sin(a)*.21,3.49+Math.cos(a)*.21,4.39,.04,.07,.04);}
// Garage: top row of glazed grid lights and a four-section raised panel door.
const gx=4.69,gw=4.46,gh=2.14;
hb(hm.shutter,gx,1.15,4.12,gw+.27,gh+.24,.10);
hb(hm.trim,gx,1.15,4.23,gw,gh,.12);
for(const sign of [-1,1])hb(hm.trim,gx+sign*(gw/2+.10),1.15,4.33,.14,gh+.32,.14);
hb(hm.trim,gx,2.29,4.33,gw+.34,.14,.14);
for(let col=0;col<4;col++){
 const x=gx-gw/2+(col+.5)*gw/4;
 hb(hm.glass,x,1.97,4.31,.99,.32,.02);
 for(const dx of [-.495,-.248,0,.248,.495])hb(hm.trim,x+dx,1.97,4.34,.018,.35,.03);
 hb(hm.trim,x,1.97,4.34,1.02,.022,.03);
 for(let row=0;row<3;row++){
  const y=.42+row*.48;
  hb(hm.door,x,y,4.306,1.00,.38,.016);
  hb(hm.trim,x,y,4.33,.93,.31,.028);
 }
}
for(const y of [.66,1.14,1.64])hb(hm.door,gx,y,4.35,gw,.02,.02);
hb(hm.metal,gx,.48,4.37,.15,.04,.04);
// Wall lanterns, garage lamp, small utility boxes and electrical meter.
const houseLights=[];
function lantern(x,y,z){hb(hm.metal,x,y,z,.16,.30,.15);hb(hm.light,x,y,z+.06,.11,.19,.08);hb(hm.metal,x,y+.17,z,.22,.035,.20);const light=new THREE.PointLight('#ffd196',0,3.4,2);light.position.set(x,y,z+.30);house.add(light);houseLights.push(light);}
lantern(-3.12,4.01,4.32);lantern(4.69,2.62,4.36);
hb(hm.trim,7.52,2.12,2.65,.14,.41,.28);
const meter=new THREE.Mesh(new THREE.CylinderGeometry(.14,.14,.12,18),hm.stone);meter.rotation.z=PI/2;meter.position.set(7.66,1.92,2.65);house.add(meter);
hRod(new THREE.Vector3(7.55,.25,2.65),new THREE.Vector3(7.55,2.5,2.65),.026,hm.metal);
// Entry landing and stair flight descending into the raised front lawn.
hb(hm.stone,entryX,1.98,4.87,1.88,.28,1.4);
for(let i=0;i<6;i++){const height=1.84-i*.27,z=5.75+i*.32;hb(hm.stone,entryX,height/2,z,1.7,height,.34);hb(hm.trim,entryX,height+.025,z,1.79,.05,.36);}
for(const sign of [-1,1]){
 const x=entryX+sign*.94;
 for(let i=0;i<9;i++){const z=4.5+i*.37,base=z<5.5?2.13:Math.max(.16,2.13-(z-5.5)*.83);hRod(new THREE.Vector3(x,base,z),new THREE.Vector3(x,base+.78,z),.018);}
 hRod(new THREE.Vector3(x,2.91,4.5),new THREE.Vector3(x,2.91,5.48),.028);
 hRod(new THREE.Vector3(x,2.91,5.48),new THREE.Vector3(x,.83,7.99),.028);
}
// The garage is cut into the sloped lot, with a block retaining wall beside it.
const lawnGeo=new THREE.PlaneGeometry(10.1,10.8,20,24);lawnGeo.rotateX(-PI/2);
for(let i=0;i<lawnGeo.attributes.position.count;i++){
 const xx=lawnGeo.attributes.position.getX(i)-3.0,zz=lawnGeo.attributes.position.getZ(i)+9.6;
 const yy=1.93*Math.pow(clamp((15-zz)/10,0,1),.78);
 lawnGeo.attributes.position.setXYZ(i,xx,yy,zz);
}lawnGeo.computeVertexNormals();const lawn=new THREE.Mesh(lawnGeo,hm.lawn);lawn.receiveShadow=true; // The integrated ground supplies the visible lawn.
// Retaining blocks follow the grade along the left edge of the driveway.
for(let row=0;row<7;row++)for(let col=0;col<18;col++){
 const z=4.7+col*.49+(row%2)*.245,height=1.93*Math.pow(clamp((15-z)/10,0,1),.78);
 if(row*.24<height)hb(hm.stone,2.18,row*.24+.12,z,.40,.225,.475);
}
hb(hm.asphalt,4.99,.075,12.2,5.32,.12,15.5);
for(let i=0;i<17;i++)hb(hm.stone,7.72,.13,4.8+i*.89,.15,.19,.83);
// Concrete walkway and joints, descending toward the street.
for(let i=0;i<13;i++){
 const z=8.15+i*.53,y=1.93*Math.pow(clamp((15-z)/10,0,1),.78)+.04;
 hb(hm.stone,entryX,y,z,1.25,.075,.51,.11);
}
// Photo-based planting layout, in the house's local coordinates.
const plantingUniforms={time:{value:0},wind:{value:.28},leafScale:{value:1},bend:{value:new THREE.Vector3()}};
// Whole-tree sway: every vertex is pushed downwind by its height squared (trunk base stays put, crown moves most),
// leaning with the wind and rocking. uBend = (wind dir x, wind dir z, strength).
// Background trees take their phase from x. The feature tree (branches=true) instead rocks as one trunk, and each
// limb, branch and twig swings on its own from its base: aLimb/aBranch/aTwig = (pivot xyz, phase), phase < 0 = none.
// A child shares its parents' pivots and its own pivot sits on the parent's tip, so the tree never comes apart.
function addBend(shader,height,branches=false){shader.uniforms.uBend=plantingUniforms.bend;shader.uniforms.uBendTime=plantingUniforms.time;
 const swing=(a,amp,freq)=>`if(${a}.w>=0.){float d=distance(p0,${a}.xyz);mvPosition.xyz+=d*uBend.z*(wd*${amp}*(.55+sin(uBendTime*${freq}+${a}.w))+sideW*${amp}*.6*sin(uBendTime*${freq}*1.3+${a}.w*2.1)+vec3(0.,${amp}*.35*sin(uBendTime*${freq}*.9+${a}.w*1.7),0.));}`;
 shader.vertexShader='uniform vec3 uBend; uniform float uBendTime;\n'+(branches?'attribute vec4 aLimb; attribute vec4 aBranch; attribute vec4 aTwig;\n':'')+shader.vertexShader.replace('#include <project_vertex>',THREE.ShaderChunk.project_vertex.replace('mvPosition = modelViewMatrix * mvPosition;',
 `float bendH=clamp(mvPosition.y/${height.toFixed(1)},0.,1.);vec3 p0=mvPosition.xyz,wd=vec3(uBend.x,0.,uBend.y),sideW=vec3(-uBend.y,0.,uBend.x);
 `+(branches?`mvPosition.xz+=uBend.xy*uBend.z*bendH*bendH*(.8+.35*sin(uBendTime*.7)+.12*sin(uBendTime*1.9));
 ${swing('aLimb','.06','1.05')}
 ${swing('aBranch','.09','1.8')}
 ${swing('aTwig','.14','3.1')}`:`mvPosition.xz+=uBend.xy*uBend.z*bendH*bendH*(1.+.5*sin(uBendTime*1.5+mvPosition.x*.35)+.2*sin(uBendTime*3.9+mvPosition.x));`)+`
 mvPosition = modelViewMatrix * mvPosition;`));}
// Only trees sway (sway=true); shrubs and flowers stay still.
// ponytail: leaf size is scaled in the vertex shader only, so leaf shadows keep the built size; add a customDepthMaterial if that shows.
function plantMaterial(color,sway=false,scale=plantingUniforms.leafScale,bend=0){const mat=new THREE.MeshStandardMaterial({color,side:THREE.DoubleSide,roughness:.88});mat.customProgramCacheKey=()=>(sway?'plant-sway':'plant')+bend;mat.onBeforeCompile=shader=>{shader.uniforms.uLeafScale=scale;shader.uniforms.uPlantTime=plantingUniforms.time;shader.uniforms.uPlantWind=plantingUniforms.wind;shader.vertexShader='uniform float uPlantTime; uniform float uPlantWind; uniform float uLeafScale;\n'+shader.vertexShader;shader.vertexShader=shader.vertexShader.replace('#include <begin_vertex>',`#include <begin_vertex>
 transformed*=uLeafScale;`+(sway?`
 #ifdef USE_INSTANCING
 vec3 stem=instanceMatrix[3].xyz;
 float leafPh=fract(sin(dot(stem,vec3(12.9898,78.233,37.719)))*43758.5453)*6.283;
 transformed.x+=sin(uPlantTime*4.3+leafPh)*uPlantWind*.16;
 transformed.z+=cos(uPlantTime*3.7+leafPh*1.3)*uPlantWind*.1;
 #endif`:''));if(bend)addBend(shader,bend,true);};return mat;}
const plantMats={maple:plantMaterial('#74434d'),hedge:plantMaterial('#304b35'),hydrangea:plantMaterial('#3f6946'),gold:plantMaterial('#a5b64f'),grass:plantMaterial('#8ea753'),flowers:plantMaterial('#9aabd4'),pink:plantMaterial('#b964a4'),purple:plantMaterial('#9a80be')};
const plantSets=new Map(),plantDummy=new THREE.Object3D(),plantColor=new THREE.Color();
function plantGeometry(kind){
 const verts=[];
 if(kind==='maple'){
  // Seven narrow, finely divided lobes create a laceleaf silhouette.
  for(let i=0;i<7;i++){const a=-1.24+i*.414,len=i===3?1:.83-Math.abs(i-3)*.08;const vx=Math.sin(a),vy=Math.cos(a),px=Math.cos(a),py=-Math.sin(a);verts.push(0,0,0,vx*len+px*.028,vy*len+py*.028,.025,vx*(len+.15),vy*(len+.15),0,0,0,0,vx*(len+.15),vy*(len+.15),0,vx*len-px*.028,vy*len-py*.028,.025);}
 }else if(kind==='flower'){
  for(let i=0;i<4;i++){const a=i*PI/2,c=Math.cos(a),s=Math.sin(a);verts.push(0,0,.04,c*.62-s*.39,s*.62+c*.39,0,c,s,0,0,0,.04,c,s,0,c*.62+s*.39,s*.62-c*.39,0);}
 }else{verts.push(0,-.7,0,-.44,-.15,.05,0,.8,0,0,-.7,0,0,.8,0,.44,-.15,.05);}
 const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(verts,3));g.computeVertexNormals();return g;
}
const mapleGeo=plantGeometry('maple'),broadGeo=plantGeometry('leaf'),flowerGeo=plantGeometry('flower');
const DENSITY=PALETTE.density; // leaves grow by 1/sqrt(DENSITY) to keep coverage
function plantLeaf(geo,mat,x,y,z,size,rx=0,ry=0,rz=0,stretch=1,tint=1){
 size/=Math.sqrt(DENSITY);
 const key=geo.uuid+mat.uuid;if(!plantSets.has(key))plantSets.set(key,{geo,mat,matrices:[],colors:[]});
 plantDummy.position.set(x,y,z);plantDummy.rotation.set(rx,ry,rz);plantDummy.scale.set(size,size*stretch,size);plantDummy.updateMatrix();
 const set=plantSets.get(key);set.matrices.push(plantDummy.matrix.clone());set.colors.push(plantColor.setRGB(tint,tint,tint).clone());
}
const twigGeo=new THREE.CylinderGeometry(.65,1,1,6),woodMat=new THREE.MeshStandardMaterial({color:'#55423a',roughness:1});
function plantBranch(a,b,radius,mat=woodMat){const v=b.clone().sub(a);plantDummy.position.copy(a).add(b).multiplyScalar(.5);plantDummy.quaternion.setFromUnitVectors(new THREE.Vector3(0,1,0),v.clone().normalize());plantDummy.scale.set(radius,v.length(),radius);plantDummy.updateMatrix();const key=twigGeo.uuid+mat.uuid;if(!houseBatch.has(key))houseBatch.set(key,{geo:twigGeo,mat,matrices:[]});houseBatch.get(key).matrices.push(plantDummy.matrix.clone());}
function lotGrade(z){return 1.93*Math.pow(clamp((15-z)/10,0,1),.78);}
// Mulch: tapered planting island bounded by the walkway and retaining wall.
const mulchCanvas=document.createElement('canvas');mulchCanvas.width=mulchCanvas.height=256;const mc=mulchCanvas.getContext('2d');mc.fillStyle='#302721';mc.fillRect(0,0,256,256);
for(let i=0;i<2400;i++){mc.fillStyle=hr()>.5?'#493a2d':'#221f19';mc.save();mc.translate(hr(0,256),hr(0,256));mc.rotate(hr(0,PI));mc.fillRect(0,0,hr(1,3),hr(3,10));mc.restore();}
const mulchTex=new THREE.CanvasTexture(mulchCanvas);mulchTex.colorSpace=THREE.SRGBColorSpace;mulchTex.wrapS=mulchTex.wrapT=THREE.RepeatWrapping;mulchTex.repeat.set(2,5);
const mulchMat=new THREE.MeshStandardMaterial({map:mulchTex,roughness:1});
function mulchBed(xmin,xmax,zmin,zmax,sloped=true){const g=new THREE.PlaneGeometry(xmax-xmin,zmax-zmin,14,28);g.rotateX(-PI/2);const p=g.attributes.position;for(let i=0;i<p.count;i++){const x=p.getX(i)+(xmin+xmax)/2,z=p.getZ(i)+(zmin+zmax)/2;p.setXYZ(i,x,(sloped?lotGrade(z):.12)+.035,z);}g.computeVertexNormals();const bed=new THREE.Mesh(g,mulchMat);bed.receiveShadow=true;house.add(bed);}
mulchBed(-1.65,2.08,5.65,14.85);mulchBed(-7.55,-3.5,4.55,6.1);mulchBed(-.92,1.85,4.55,5.9);mulchBed(7.51,9.15,-4.4,4.65,false);
// Rounded but clipped evergreen hedges, dense enough to hide the foundation.
function hedge(x,z,sx=.8,sy=.53,sz=.7){const base=lotGrade(z),center=base+sy*.64;
 for(let i=0;i<1600*DENSITY;i++){const a=hr(0,PI*2),v=hr(-.7,1),rad=hr(.65,1),xx=Math.cos(a)*Math.sqrt(1-v*v)*sx*rad,zz=Math.sin(a)*Math.sqrt(1-v*v)*sz*rad,yy=Math.min(sy*.85,v*sy);plantLeaf(broadGeo,plantMats.hedge,x+xx,center+yy,z+zz,hr(.055,.10),hr(-1.2,1.2),hr(0,PI*2),hr(-1,1),1,hr(.68,1.23));}
}
for(const x of [-7.1,-6.05,-4.95,-3.88])hedge(x,5.27,.75,.65,.70);
for(const x of [-.45,.45,1.35])hedge(x,5.25,.64,.64,.72);
// Main weeping laceleaf Japanese maple, broad and low as in the front photo.
const mapleCenter=new THREE.Vector3(.35,lotGrade(13.65),13.65);
const mapleScale=.5;
function mapleBranch(a,b,radius){plantBranch(a.clone().sub(mapleCenter).multiplyScalar(mapleScale).add(mapleCenter),b.clone().sub(mapleCenter).multiplyScalar(mapleScale).add(mapleCenter),radius*mapleScale);}
mapleBranch(mapleCenter.clone(),mapleCenter.clone().add(new THREE.Vector3(.05,1.13,.03)),.075);
for(let b=0;b<44;b++){
 const a=b/44*PI*2,reach=hr(1.55,2.28),start=mapleCenter.clone().add(new THREE.Vector3(0,.73,0));
 const mid=mapleCenter.clone().add(new THREE.Vector3(Math.cos(a)*reach*.55,1.55,Math.sin(a)*reach*.67));
 const end=mapleCenter.clone().add(new THREE.Vector3(Math.cos(a)*reach,.77,Math.sin(a)*reach*.82));
 mapleBranch(start,mid,.018);mapleBranch(mid,end,.009);
}
for(let i=0;i<14500*DENSITY;i++){
 const a=hr(0,PI*2),rr=Math.sqrt(hr()),x=Math.cos(a)*rr*2.30,z=Math.sin(a)*rr*1.84;
 const dome=1.58-.94*Math.pow(rr,1.75),y=mapleCenter.y+dome+hr(-.19,.15);
 plantLeaf(mapleGeo,plantMats.maple,mapleCenter.x+x*mapleScale,mapleCenter.y+(y-mapleCenter.y)*mapleScale,mapleCenter.z+z*mapleScale,hr(.085,.14)*mapleScale,hr(.25,1.50),hr(0,PI*2),hr(-.9,.9),1,hr(.65,1.27));
}
// Hydrangea foliage and round heads of small four-petal florets.
const flowerGroups=[];
function hydrangea(x,z,sx=.78,sy=.85,sloped=false,flowerMat=plantMats.flowers){const base=sloped?lotGrade(z):.12,center=base+sy*.72;
 for(let i=0;i<1350*DENSITY;i++){const a=hr(0,PI*2),v=hr(-.8,1),rad=hr(.5,1);plantLeaf(broadGeo,plantMats.hydrangea,x+Math.cos(a)*Math.sqrt(1-v*v)*sx*rad,center+v*sy,z+Math.sin(a)*Math.sqrt(1-v*v)*sx*rad,hr(.08,.15),hr(-1.1,1.1),hr(0,PI*2),hr(-.7,.7),1.3,hr(.68,1.2));}
 for(let h=0;h<25;h++){
  const a=hr(0,PI*2),xx=x+Math.cos(a)*hr(.25,sx*.85),zz=z+Math.sin(a)*hr(.25,sx*.85),yy=center+hr(.1,sy*.65),rad=hr(.10,.17);
  hBall(hm.bloom,xx,yy,zz,rad*.63);
  for(let f=0;f<34*DENSITY;f++){const theta=hr(0,PI*2),v=hr(-.6,1),s=Math.sqrt(1-v*v);plantLeaf(flowerGeo,flowerMat,xx+Math.cos(theta)*s*rad,yy+v*rad,zz+Math.sin(theta)*s*rad,hr(.022,.040),Math.acos(v),0,theta,1,hr(.72,1.29));}
 }
}
for(const z of [3.5,1.8,.0,-1.7,-3.35])hydrangea(8.22,z,.84,.86);
// Small evergreen shrubs to the left of the maple, viewed from the street.
hedge(-1.12,14.1,.36,.31,.34);hedge(-1.05,13.38,.31,.28,.32);
// Gold mop foliage forms a soft, rounded mound of fine drooping sprays.
function goldMop(x,z){const base=lotGrade(z);for(let i=0;i<2000*DENSITY;i++){
 const a=hr(0,PI*2),rr=Math.sqrt(hr()),radius=.49*rr;
 const y=base+.12+.53*Math.sqrt(1-rr*rr)+hr(-.04,.04);
 plantLeaf(broadGeo,plantMats.gold,x+Math.cos(a)*radius,y,z+Math.sin(a)*radius,hr(.012,.022),hr(.6,1.7),a,hr(-.3,.3),hr(3,5),hr(.75,1.24));
}}
function pinkAzalea(x,z){const base=lotGrade(z),sx=.55,sy=.46;
 for(let i=0;i<1200*DENSITY;i++){const a=hr(0,PI*2),v=hr(-.5,1),rr=hr(.6,1);plantLeaf(broadGeo,plantMats.hedge,x+Math.cos(a)*Math.sqrt(1-v*v)*sx*rr,base+.30+v*sy,z+Math.sin(a)*Math.sqrt(1-v*v)*sx*rr,hr(.04,.07),hr(-1,1),hr(0,PI*2),hr(-1,1),1,hr(.75,1.2));}
 for(let i=0;i<380*DENSITY;i++){const a=hr(0,PI*2),v=hr(.05,1),rr=hr(.8,1);plantLeaf(flowerGeo,plantMats.pink,x+Math.cos(a)*Math.sqrt(1-v*v)*sx*rr,base+.43+v*sy,z+Math.sin(a)*Math.sqrt(1-v*v)*sx*rr,hr(.04,.07),hr(.4,1.4),hr(0,PI*2),hr(0,PI*2),1,hr(.75,1.22));}
}
// Exact order from the bottom maple toward the house.
const frontPlantingOrder=[
 {type:'purple hydrangea',x:.35,z:11.15},
 {type:'gold mop',x:.35,z:9.95},
 {type:'purple hydrangea',x:.35,z:8.75},
 {type:'gold mop',x:.35,z:7.8},
 {type:'purple hydrangea',x:.35,z:6.85},
 {type:'pink azalea',x:.35,z:5.95}
];
for(const plant of frontPlantingOrder){if(plant.type==='purple hydrangea')hydrangea(plant.x,plant.z,.48,.43,true,plantMats.purple);else if(plant.type==='gold mop')goldMop(plant.x,plant.z);else pinkAzalea(plant.x,plant.z);}
// Flower pots on the stair landing and hanging basket beside the door.
for(const x of [-3.05,-1.74])hideIf(holidayOn&&x<-3,()=>{hb(hm.trim,x,2.28,5.46,.24,.33,.24);for(let i=0;i<90;i++)plantLeaf(broadGeo,plantMats.hedge,x+hr(-.13,.13),2.57+hr(-.08,.08),5.46+hr(-.13,.13),.04,hr(-1,1),hr(0,PI*2));for(let i=0;i<28;i++)plantLeaf(flowerGeo,plantMats.pink,x+hr(-.16,.16),2.70+hr(-.05,.05),5.46+hr(-.16,.16),.029,hr(.2,1.2),hr(0,PI*2));});
hideIf(holidayOn,()=>{
hRod(new THREE.Vector3(-1.12,4.64,4.30),new THREE.Vector3(-1.12,4.18,4.68),.012);hb(hm.soil,-1.12,4.08,4.68,.33,.18,.3);
for(let i=0;i<180;i++)plantLeaf(broadGeo,plantMats.hedge,-1.12+hr(-.28,.28),4.17+hr(-.14,.13),4.68+hr(-.24,.24),.05,hr(-1,1),hr(0,PI*2));
for(let i=0;i<70;i++)plantLeaf(flowerGeo,plantMats.pink,-1.12+hr(-.28,.28),4.20+hr(-.10,.13),4.68+hr(-.26,.26),.035,hr(-1,1),hr(0,PI*2));
});
// One tall shade tree in the lawn right of the driveway: recursive branches, leaf clusters at the tips.
// The feature tree (~10 tall) and its own branches bend in the wind; they render on the fx layer.
const treeScale={value:1};plantMats.tree=plantMaterial('#4c7a3c',true,treeScale,10);
const treeWood=woodMat.clone();treeWood.onBeforeCompile=sh=>addBend(sh,10,true);treeWood.customProgramCacheKey=()=>'wood-bend';
const upAxis=new THREE.Vector3(0,1,0);
// Every branch records its limb/branch/twig pivots (base point + random phase) for the sway shader; tips keep them for leaves.
// Math.random for phases: drawing from hr would shift the seeded layout.
const branchSway=[],treeTips=[],swing=(p)=>[p.x,p.y,p.z,Math.random()*6.283];
function growTree(a,dir,len,radius,depth,piv={}){
 if(depth===5)piv={...piv,limb:swing(a)};else if(depth===3)piv={...piv,branch:swing(a)};else if(depth===1)piv={...piv,twig:swing(a)};
 const b=a.clone().addScaledVector(dir,len);plantBranch(a,b,radius,treeWood);branchSway.push(piv);
 if(!depth){treeTips.push({p:b,piv});for(let i=0;i<90*DENSITY;i++)plantLeaf(broadGeo,plantMats.tree,b.x+hr(-.8,.8),b.y+hr(-.5,.6),b.z+hr(-.8,.8),hr(.10,.16),hr(-1.2,1.2),hr(0,PI*2),hr(-1,1),1,hr(.7,1.25));return;}
 const n=depth>3?2:3,spin=hr(0,PI*2);
 for(let i=0;i<n;i++){
  const axis=new THREE.Vector3(1,0,0).applyAxisAngle(upAxis,spin+i*PI*2/n);
  const d=dir.clone().applyAxisAngle(axis,hr(.38,.72)).lerp(upAxis,.12).normalize();
  growTree(b,d,len*hr(.66,.78),radius*.66,depth-1,piv);
 }
}
growTree(new THREE.Vector3(8.9,-.3,12),upAxis.clone(),4.2,.34,6);
const plantingMeshes=[];
for(const {geo,mat,matrices,colors} of plantSets.values()){
 // Shuffle so lowering fullness (mesh.count) thins every plant evenly instead of dropping whole plants.
 // Math.random, not hr(): drawing from hr would shift the seeded woodland layout.
 for(let i=matrices.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[matrices[i],matrices[j]]=[matrices[j],matrices[i]];[colors[i],colors[j]]=[colors[j],colors[i]];}
 const mesh=new THREE.InstancedMesh(geo,mat,matrices.length);mesh.userData.total=matrices.length;mesh.name=mat===plantMats.maple?'Weeping Japanese maple':'Photo-reference planting';matrices.forEach((matrix,i)=>{mesh.setMatrixAt(i,matrix);mesh.setColorAt(i,colors[i]);});mesh.instanceMatrix.needsUpdate=true;mesh.castShadow=true;mesh.receiveShadow=true;house.add(mesh);plantingMeshes.push(mesh);}
// Background woodland: a few faceted low-poly crowns per tree (was 2300 leaves each); bare branches show in winter.
const woodlandMat=new THREE.MeshStandardMaterial({color:'#223228',roughness:1,flatShading:true}),woodlandMatrices=[],woodlandColors=[];
for(let i=0;i<22;i++){
 const x=-21+i*1.9,z=hr(-20,-14),height=hr(8,14);
 plantBranch(new THREE.Vector3(x,0,z),new THREE.Vector3(x,height*.72,z),.11);
 for(let k=0;k<8;k++){const a=k/8*PI*2;plantBranch(new THREE.Vector3(x,height*.45,z),new THREE.Vector3(x+Math.cos(a)*1.8,height*.72,z+Math.sin(a)*1.6),.04);}
 for(let k=0;k<5;k++){
  plantDummy.position.set(x+hr(-1.5,1.5),height*.7+hr(-1.2,1.6),z+hr(-1.3,1.3));plantDummy.rotation.set(hr(0,PI),hr(0,PI),0);plantDummy.scale.set(hr(1.1,1.7),hr(1.3,1.9),hr(1.1,1.6));plantDummy.updateMatrix();
  woodlandMatrices.push(plantDummy.matrix.clone());const shade=hr(.75,1.15);woodlandColors.push(new THREE.Color(shade,shade,shade));
 }
}
woodlandMat.onBeforeCompile=sh=>addBend(sh,10); // background trees are ~8-14 tall; a short bend height makes their crowns sway visibly from this far
const woodlandLeaves=new THREE.InstancedMesh(hballGeo,woodlandMat,woodlandMatrices.length);woodlandLeaves.name='Wooded backdrop';woodlandMatrices.forEach((matrix,i)=>{woodlandLeaves.setMatrixAt(i,matrix);woodlandLeaves.setColorAt(i,woodlandColors[i]);});house.add(woodlandLeaves);
// Feature-tree extras: spring blossoms among the leaves, an autumn leaf pile, and a few leaves falling.
const NO_PIVOT=[0,0,0,-1];
function setSway(mesh,pivs){mesh.geometry=mesh.geometry.clone();for(const [name,k] of [['aLimb','limb'],['aBranch','branch'],['aTwig','twig']])mesh.geometry.setAttribute(name,new THREE.InstancedBufferAttribute(new Float32Array(pivs.flatMap(v=>v[k]||NO_PIVOT)),4));}
// leaves and blossoms hang off the nearest branch tip
const nearestTip=(p)=>{let best,bd=1e9;for(const t of treeTips){const d=t.p.distanceToSquared(p);if(d<bd){bd=d;best=t;}}return best.piv;};
const swayOf=(mesh)=>Array.from({length:mesh.userData.total??mesh.count},(_,i)=>{mesh.getMatrixAt(i,plantDummy.matrix);return nearestTip(new THREE.Vector3().setFromMatrixPosition(plantDummy.matrix));});
const treeLeaves=plantingMeshes.find(m=>m.material===plantMats.tree),treeSpots=[];
setSway(treeLeaves,swayOf(treeLeaves));
for(let i=0;i<treeLeaves.userData.total;i++){treeLeaves.getMatrixAt(i,plantDummy.matrix);treeSpots.push(new THREE.Vector3().setFromMatrixPosition(plantDummy.matrix));}
function leafMesh(geo,mat,n,place){const mesh=new THREE.InstancedMesh(geo,mat,n);for(let i=0;i<n;i++){place(i);plantDummy.updateMatrix();mesh.setMatrixAt(i,plantDummy.matrix);const g=hr(.75,1.15);mesh.setColorAt(i,plantColor.setRGB(g,g,g));}mesh.castShadow=true;mesh.receiveShadow=true;house.add(mesh);return mesh;}
const treeBlossoms=leafMesh(flowerGeo,plantMaterial('#ffffff',true,undefined,10),900,i=>{const p=treeSpots[Math.floor(hr(0,treeSpots.length))];plantDummy.position.set(p.x+hr(-.25,.25),p.y+hr(-.2,.2),p.z+hr(-.25,.25));plantDummy.rotation.set(hr(0,PI),hr(0,PI*2),hr(0,PI));plantDummy.scale.setScalar(hr(.07,.11));});
setSway(treeBlossoms,swayOf(treeBlossoms));
// The trunk starts buried at y -.3; the lawn surface under it sits around y .2.
const fallMat=plantMaterial('#ffffff'),treeBase=new THREE.Vector3(8.6,.2,12);
const leafPile=leafMesh(broadGeo,fallMat,420,()=>{const a=hr(0,PI*2),r=2.4*Math.sqrt(hr(0,1));plantDummy.position.set(treeBase.x+Math.cos(a)*r,treeBase.y+.03+(1-r/2.4)*.16+hr(0,.03),treeBase.z+Math.sin(a)*r*.8);plantDummy.rotation.set(-PI/2+hr(-.5,.5),0,hr(0,PI*2));plantDummy.scale.setScalar(hr(.12,.17));});
// Leaves fall from the crown and, once there is wind, skitter across the lawn (some lift straight off the pile).
// More wind = more leaves in play (8 calm, up to 60 at ~25 mph).
const falling=Array.from({length:60},()=>({p:new THREE.Vector3(),v:0,g:0,ph:hr(0,9),spin:hr(1,3)}));
const groundRay=new THREE.Raycaster(),rayDown=new THREE.Vector3(0,-1,0),rayFrom=new THREE.Vector3();
const lawnY=(x,z)=>{house.updateMatrixWorld();rayFrom.set(x,20,z);house.localToWorld(rayFrom);groundRay.set(rayFrom,rayDown);const h=groundRay.intersectObject(ground)[0];return h?house.worldToLocal(h.point).y:treeBase.y;};
// ---------- December decorations (house-local coords, built once; own RNG so the rest of the scene is unchanged) ----------
// Night variant: setLit(dark) below drives the glowing bulbs + wire emissive from the same `dark` as the house lights.
const holiday=holidayOn?(()=>{
 let s=4177;const hrnd=(a=0,b=1)=>{s=(s*1664525+1013904223)>>>0;return a+(b-a)*s/4294967296;};
 const g=new THREE.Group();g.name='December decorations';house.add(g);
 const std=(color,o={})=>new THREE.MeshStandardMaterial({color,roughness:.85,...o});
 const M={green:std('#27522f'),red:std('#b3202a',{roughness:.5}),pot:std('#9b9a94'),birch:std('#e4e1d6'),
  trunk:std('#9a9d9c',{roughness:.6,metalness:.25}),
  wire:std('#c9ad72',{roughness:.55,metalness:.3,emissive:'#ff8a30',emissiveIntensity:0}),
  bulb:std('#fff1d2',{emissive:'#ffe2a8',emissiveIntensity:0})};
 const cyl=new THREE.CylinderGeometry(1,1,1,5),ball=new THREE.IcosahedronGeometry(1,1),ring=new THREE.TorusGeometry(1,.06,5,18);
 const add=(geo,mat,x,y,z,sx,sy=sx,sz=sx,rx=0,ry=0,rz=0,p=g)=>{const m=new THREE.Mesh(geo,mat);m.position.set(x,y,z);m.scale.set(sx,sy,sz);m.rotation.set(rx,ry,rz);p.add(m);return m;};
 const rod=(a,b,r,mat,p=g)=>{const A=new THREE.Vector3(...a),B=new THREE.Vector3(...b),v=B.clone().sub(A),m=new THREE.Mesh(cyl,mat);
  m.scale.set(r,v.length(),r);m.position.copy(A).add(B).multiplyScalar(.5);m.quaternion.setFromUnitVectors(new THREE.Vector3(0,1,0),v.normalize());p.add(m);return m;};
 // Evergreen fluff (garland, wreaths, shrub) is one instanced mesh in two greens.
 const fluff=[];const puff=(x,y,z,r)=>fluff.push([x,y,z,r]);
 const bow=(x,y,z,k)=>{ // red bow facing +z: two loops, knot, two tails
  for(const sg of [-1,1]){add(ball,M.red,x+sg*.55*k,y,z,.5*k,.3*k,.12*k,0,0,sg*.45);add(ball,M.red,x+sg*.62*k,y-.34*k,z-.01,.07*k,.42*k,.04*k,0,0,sg*.28);}
  add(ball,M.red,x,y,z+.02,.2*k,.2*k,.16*k);};
 const wreath=(x,y,z,R,k)=>{add(ring,M.green,x,y,z,R,R,R*1.3);for(let i=0;i<22;i++){const a=i/22*PI*2;puff(x+Math.sin(a)*R,y+Math.cos(a)*R,z+hrnd(-.01,.02),R*.3+hrnd(0,.02));}bow(x,y-R*.95,z+R*.3,k);};
 // 1. Front-door wreath (fuller ring over the plain one) with red bow, plus garland up both sides, across the top and down to the landing.
 wreath(entryX,3.49,4.38,.27,.26);
 const garlandPts=[[-.78,2.2,4.5],[-.74,2.7,4.42],[-.72,3.5,4.38],[-.7,4.3,4.38],[-.42,4.62,4.38],[0,4.55,4.38],[.42,4.62,4.38],[.7,4.3,4.38],[.72,3.5,4.38],[.74,2.7,4.42],[.78,2.2,4.5]].map(([dx,y,z])=>new THREE.Vector3(entryX+dx,y,z));
 const garland=new THREE.CatmullRomCurve3(garlandPts);
 g.add(new THREE.Mesh(new THREE.TubeGeometry(garland,48,.045,5),M.green));
 for(let i=0;i<70;i++){const p=garland.getPoint(i/69);puff(p.x+hrnd(-.04,.04),p.y+hrnd(-.04,.04),p.z+hrnd(-.02,.05),hrnd(.06,.095));}
 // 2. Small wreath + bow on the wall right of the door (ribbon tail hangs below).
 wreath(entryX+1.25,4.2,4.1,.17,.17);
 // 3. Potted evergreen with red bow on the top step, right of the door (inside the railing).
 const px=entryX+.74,pz=5.0,py=2.12;
 add(cyl,M.pot,px,py+.17,pz,.14,.34,.14);add(cyl,M.pot,px,py+.35,pz,.17,.04,.17);
 for(let i=0;i<46;i++){const a=hrnd(0,PI*2),h=hrnd(.0,.55);puff(px+Math.cos(a)*(.2-h*.18),py+.4+h,pz+Math.sin(a)*(.2-h*.18),hrnd(.07,.11));}
 for(const dx of [-.04,.05])rod([px+dx,py+.4,pz],[px+dx*2.5,py+1.05,pz+.02],.012,M.birch);
 bow(px,py+.27,pz+.19,.24);
 // 4. Lawn (left of the walk): two bare-branch lit trees and two wire reindeer, standing on the real ground height.
 const lawnAt=(x,z)=>lawnY(x,z)-.03,lit=[];
 const tree=(x,z,h)=>{const y0=lawnAt(x,z),t=new THREE.Group();t.position.set(x,y0,z);g.add(t);
  add(cyl,M.trunk,0,.02,0,.13,.04,.13,0,0,0,t);rod([0,0,0],[0,h,0],.022,M.trunk,t);
  for(let i=0;i<13;i++){const hh=h*(.3+i*.052),a=i*2.4,L=(.62-hh/h*.45)*h/1.4+.1,e=[Math.cos(a)*L,hh+L*.75,Math.sin(a)*L];
   rod([0,hh,0],e,.011,M.trunk,t);add(ball,M.bulb,e[0],e[1],e[2],.022,.022,.022,0,0,0,t);
   const m=[e[0]*.6,hh+L*.45,e[2]*.6],a2=a+.9;rod(m,[m[0]+Math.cos(a2)*L*.4,m[1]+L*.35,m[2]+Math.sin(a2)*L*.4],.008,M.trunk,t);}
  add(ball,M.bulb,0,h+.03,0,.03,.03,.03,0,0,0,t);lit.push([t,'#f4f1ff',.085]);};
 tree(-6.9,9.0,1.55);tree(-3.7,9.7,1.4);
 const deer=(x,z,ry,graze)=>{const d=new THREE.Group();d.position.set(x,lawnAt(x,z),z);d.rotation.y=ry;d.scale.setScalar(1.05);g.add(d);
  const w=M.wire,Y=.66;
  for(let i=0;i<8;i++){const t=-.85+i*.243,R=.2*Math.sqrt(1-t*t)+.02;add(ring,w,t*.4,Y,0,R,R,R,0,PI/2,0,d).scale.set(R*.8,R,R);}
  for(const [a,b] of [[1,0],[-1,0],[0,1],[0,-1]])rod([-.36,Y+a*.17,b*.15],[.36,Y+a*.17,b*.15],.01,w,d);
  for(const sx of [-.27,.27])for(const sz of [-.09,.09])rod([sx,Y-.12,sz],[sx*1.08,0,sz],.012,w,d);
  rod([-.38,Y+.08,0],[-.52,Y-.08,0],.012,w,d); // tail
  const hd=graze?[.7,.2,0]:[.56,1.12,0];
  rod([.33,Y+.1,0],hd,.032,w,d);add(ball,w,hd[0]+.05,hd[1],0,.1,.05,.045,0,0,graze?-.6:.3,d);
  for(const sz of [-1,1]){ // antlers: main beam + two tines
   const base=[hd[0]-.01,hd[1]+.05,sz*.03],tip=graze?[hd[0]-.28,hd[1]+.38,sz*.17]:[hd[0]-.12,hd[1]+.42,sz*.15];
   rod(base,tip,.01,w,d);for(const k of [.4,.75]){const p=base.map((v,i)=>v+(tip[i]-v)*k);rod(p,[p[0]+.07,p[1]+.1,p[2]+sz*.06],.008,w,d);}}
  return d;};
 for(const d of [deer(-4.7,9.5,PI*.92,false),deer(-6.1,8.4,-.12,true)])lit.push([d,'#ff7418',.09]);
 // 5. Faint lit tree seen through the big window: canvas decal at the glass, depthTest off (the window's glass box otherwise hides it); brighter at night via setLit.
 // The decal is exactly the glass pane (2.85 x 1.58 m, 180 px/m); the tree runs off the bottom edge so no trunk shows.
 const cv=document.createElement('canvas');cv.width=512;cv.height=284;const cx=cv.getContext('2d'),TX=270;
 const glow=cx.createRadialGradient(TX,150,10,TX,150,160);glow.addColorStop(0,'rgba(255,214,150,.75)');glow.addColorStop(1,'rgba(255,214,150,0)');cx.fillStyle=glow;cx.fillRect(0,0,512,284); // warm room glow behind the tree
 for(let t=0;t<4;t++){const y=30+t*58,w=50+t*24;cx.fillStyle='#173f27';cx.beginPath();cx.moveTo(TX,y);cx.lineTo(TX+w,y+96);cx.lineTo(TX-w,y+96);cx.fill();}
 const cols=['#ff4d4d','#ffd166','#5ec8ff','#7dff8a','#ff9ee6','#fff2c4'];
 for(let i=0;i<80;i++){const ty=Math.random(),y=48+ty*236,w=ty*115+14,x=TX+(Math.random()*2-1)*w*.8,c=cols[i%6];
  const gr=cx.createRadialGradient(x,y,0,x,y,13);gr.addColorStop(0,c);gr.addColorStop(.35,c);gr.addColorStop(1,'rgba(0,0,0,0)');cx.fillStyle=gr;cx.beginPath();cx.arc(x,y,13,0,PI*2);cx.fill();}
 cx.fillStyle='#fff0b0';cx.beginPath();cx.arc(TX,22,11,0,PI*2);cx.fill();
 const treeMat=new THREE.MeshBasicMaterial({map:new THREE.CanvasTexture(cv),transparent:true,opacity:.45,depthWrite:false,depthTest:false,fog:false});treeMat.map.colorSpace=THREE.SRGBColorSpace;
 add(new THREE.PlaneGeometry(2.85,1.58),treeMat,-5.35,3.61,4.24,1,1,1).renderOrder=10;
 // 6. Night lights: every mini bulb is one point in a single additive Points draw call (hidden by day).
 const pos=[],col=[],tint=new THREE.Color(),v3=new THREE.Vector3();
 const bulb=(x,y,z,color)=>{pos.push(x,y,z);tint.set(color);col.push(tint.r,tint.g,tint.b);};
 const warm=()=>hrnd()<.7?'#ffe2a0':'#fff4d8';
 // front shrubs: same centers/radii as the hedge() calls, bulbs just outside the leaves on the street side
 for(const [xs,z,sx,sy,sz] of [[[-7.1,-6.05,-4.95,-3.88],5.27,.75,.65,.70],[[-.45,.45,1.35],5.25,.64,.64,.72]])
  for(const x of xs)for(let i=0;i<95;i++){const a=hrnd(0,PI),v=hrnd(-.45,1),q=Math.sqrt(1-v*v);bulb(x+Math.cos(a)*q*sx*1.04,lotGrade(z)+sy*.64+Math.min(sy*.9,v*sy*1.04),z+Math.sin(a)*q*sz*1.06,warm());}
 for(let i=0;i<110;i++){const q=garland.getPoint(i/109);bulb(q.x+hrnd(-.07,.07),q.y+hrnd(-.05,.05),q.z+.17,warm());} // door garland
 for(let i=0;i<30;i++){const a=i/30*PI*2,R=.17+hrnd(-.04,.04);bulb(entryX+1.25+Math.sin(a)*R,4.2+Math.cos(a)*R,4.25,warm());} // small wall wreath
 // lawn trees and reindeer: bulbs strung along their own rods and rings
 for(const [grp,color,step] of lit){grp.updateMatrix();
  for(const m of grp.children){m.updateMatrix();const isRing=m.geometry===ring,isRod=m.geometry===cyl&&m.scale.y>.08;if(!isRing&&!isRod)continue;
   const n=isRing?9:Math.max(2,Math.ceil(m.scale.y/step));
   for(let i=0;i<n;i++){if(isRing)v3.set(Math.cos(i/n*PI*2),Math.sin(i/n*PI*2),0);else v3.set(0,(i+.5)/n-.5,0);
    v3.applyMatrix4(m.matrix).applyMatrix4(grp.matrix);bulb(v3.x,v3.y,v3.z+.02,color);}}}
 const dot=(stops,size=64)=>{const c=document.createElement('canvas');c.width=c.height=size;const x=c.getContext('2d'),gr=x.createRadialGradient(size/2,size/2,0,size/2,size/2,size/2);
  stops.forEach(([o,k])=>gr.addColorStop(o,k));x.fillStyle=gr;x.fillRect(0,0,size,size);return new THREE.CanvasTexture(c);};
 const glowOpts={transparent:true,depthWrite:false,blending:THREE.AdditiveBlending,toneMapped:false,fog:false};
 const lg=new THREE.BufferGeometry();lg.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));lg.setAttribute('color',new THREE.Float32BufferAttribute(col,3));
 const lightMat=new THREE.PointsMaterial({size:.21,vertexColors:true,map:dot([[0,'rgba(255,255,255,1)'],[.25,'rgba(255,255,255,.9)'],[.55,'rgba(255,255,255,.22)'],[1,'rgba(255,255,255,0)']]),...glowOpts});
 const haloMat=new THREE.PointsMaterial({size:.6,vertexColors:true,map:dot([[0,'rgba(255,255,255,1)'],[1,'rgba(255,255,255,0)']]),...glowOpts}); // cheap bloom: same points, big and faint
 const lights=new THREE.Points(lg,lightMat),halo=new THREE.Points(lg,haloMat);g.add(lights,halo);
 // faint spill: soft additive patches draped on the lawn under the reindeer, and on the landing by the garland
 const spillTex=dot([[0,'rgba(255,255,255,1)'],[1,'rgba(255,255,255,0)']],128),spills=[];
 const spill=(x,z,w,d,color,yAt)=>{const sg=new THREE.PlaneGeometry(w,d,10,8);sg.rotateX(-PI/2);const a=sg.attributes.position;
  for(let i=0;i<a.count;i++){const px=a.getX(i)+x,pz=a.getZ(i)+z;a.setXYZ(i,px,yAt(px,pz),pz);}
  const m=new THREE.MeshBasicMaterial({map:spillTex,color,...glowOpts});const mesh=new THREE.Mesh(sg,m);g.add(mesh);spills.push(mesh);};
 spill(-5.35,9.0,4.2,3.0,'#a85a22',(x,z)=>lawnY(x,z)+.05);
 spill(entryX,4.95,2.2,1.7,'#8a6a30',()=>2.15);
 const setNight=dark=>{lights.visible=halo.visible=dark>0;lightMat.opacity=dark;haloMat.opacity=dark*.07;for(const m of spills){m.visible=dark>0;m.material.opacity=dark*.5;}};
 setNight(0);
 // Evergreen fluff in one draw call.
 const fl=new THREE.InstancedMesh(ball,M.green,fluff.length),mm=new THREE.Matrix4(),c=new THREE.Color();
 fluff.forEach(([x,y,z,r],i)=>{mm.makeScale(r,r*.8,r).setPosition(x,y,z);fl.setMatrixAt(i,mm);fl.setColorAt(i,c.set(i%3?'#27522f':'#33653a'));});
 g.add(fl);
 return {setLit(dark){M.bulb.emissiveIntensity=dark*3;M.wire.emissiveIntensity=dark*1.3;treeMat.opacity=.45+dark*.4;setNight(dark);}};
})():null;
const respawn=f=>{
 // windy: some leaves lift off the pile, others are already skittering somewhere across the front lawn
 if(state.windMph>6&&Math.random()<.55){if(Math.random()<.4){const a=Math.random()*PI*2,rr=2.2*Math.sqrt(Math.random());f.p.set(treeBase.x+Math.cos(a)*rr,0,treeBase.z+Math.sin(a)*rr*.8);}else f.p.set(hr(-12,10),0,hr(8,15));f.floor=lawnY(f.p.x,f.p.z);f.p.y=f.floor;f.g=hr(2,5);}
 else{f.p.copy(treeSpots[Math.floor(Math.random()*treeSpots.length)]);f.floor=treeBase.y;f.g=0;}
 f.v=hr(.35,.7);};
falling.forEach(f=>{respawn(f);if(!f.g)f.p.y=hr(treeBase.y,f.p.y);});
const fallingLeaves=leafMesh(broadGeo,fallMat,falling.length,()=>plantDummy.scale.setScalar(.15));
function animateFalling(dt,wind){
 const gust=wind*windVec.gust;fallingLeaves.count=Math.round(8+52*clamp(state.windMph/25,0,1));
 for(let i=0;i<fallingLeaves.count;i++){const f=falling[i];
  if(f.g>0){ // tumbling along the ground
   f.p.x+=windVec.x*gust*4*dt;f.p.z+=windVec.z*gust*4*dt;f.p.y=f.floor+Math.abs(Math.sin(t*5+f.ph))*.12*gust;
   if((f.g-=dt)<=0)respawn(f);
  }else{
   f.p.y-=f.v*dt;f.p.x+=(windVec.x*gust*3+Math.sin(t*1.3+f.ph)*.5)*dt;f.p.z+=(windVec.z*gust*3+Math.cos(t*1.1+f.ph)*.35)*dt;
   if(f.p.y<f.floor+.05){if(state.windMph>4){f.floor=lawnY(f.p.x,f.p.z);f.g=hr(1.5,4);}else respawn(f);}
  }
  plantDummy.position.copy(f.p);plantDummy.rotation.set(t*f.spin+f.ph,t*f.spin*.7,Math.sin(t*2+f.ph));plantDummy.scale.setScalar(.15);plantDummy.updateMatrix();fallingLeaves.setMatrixAt(i,plantDummy.matrix);
 }
 fallingLeaves.instanceMatrix.needsUpdate=true;
}
// Autumn recolors leaves per instance from a palette; other seasons restore the original grey tints (material color does the rest).
const tmpColor=new THREE.Color();
function fallTint(mesh,colors){
 const a=mesh.instanceColor.array,base=mesh.userData.tint??=a.slice(),pick=mesh.userData.pick??=base.map(()=>Math.random());
 for(let i=0;i<base.length;i+=3){if(colors)tmpColor.set(colors[Math.floor(pick[i]*colors.length)]);else tmpColor.setRGB(1,1,1);a[i]=tmpColor.r*base[i];a[i+1]=tmpColor.g*base[i+1];a[i+2]=tmpColor.b*base[i+2];}
 mesh.instanceColor.needsUpdate=true;
}
function updatePlantingSeason(){
 const winter=state.season==='winter',autumn=state.season==='autumn';
 for(const k of ['maple','hedge','hydrangea','flowers'])plantMats[k].color.set(seasonal(PALETTE[k]));
 plantMats.tree.color.set(autumn?'#ffffff':seasonal(PALETTE.tree));fallTint(treeLeaves,autumn&&PALETTE.fallTree);
 fallTint(leafPile,PALETTE.fallTree);fallTint(fallingLeaves,PALETTE.fallTree);leafPile.visible=fallingLeaves.visible=autumn;
 treeBlossoms.material.color.set(PALETTE.blossom);treeBlossoms.visible=state.season==='spring';
 woodMat.color.set(PALETTE.bark);
 const leaf=seasonal(PALETTE.foliage);treeScale.value=leaf.size;treeLeaves.count=Math.max(1,Math.round(treeLeaves.userData.total*leaf.fullness));
 for(const k in PALETTE.accents)plantMats[k].color.set(PALETTE.accents[k]);
 for(const mesh of plantingMeshes){mesh.visible=!(winter&&[plantMats.maple,plantMats.hydrangea,plantMats.flowers,plantMats.purple,plantMats.pink].includes(mesh.material));}
 woodlandMat.color.set(autumn?'#ffffff':seasonal(PALETTE.woodland));fallTint(woodlandLeaves,autumn&&PALETTE.fallWoodland);woodlandLeaves.visible=!winter;
 mulchMat.color.set(seasonal(PALETTE.mulch));
}
function animatePlanting(time,wind){plantingUniforms.time.value=time;plantingUniforms.wind.value=wind;plantingUniforms.bend.value.set(windVec.x,windVec.z,wind*.7);}

// Path lights along the walkway; illumination is tied to the time control.
for(const z of [9,11.5,14]){const y=1.93*Math.pow(clamp((15-z)/10,0,1),.78);hb(hm.metal,-1.56,y+.20,z,.043,.4,.043);hb(hm.light,-1.56,y+.43,z,.14,.075,.14);hb(hm.metal,-1.56,y+.48,z,.19,.025,.19);}
// Batch repeated geometry to keep the scene practical on laptops and phones.
for(const {geo,mat,matrices} of houseBatch.values()){
 const mesh=new THREE.InstancedMesh(geo,mat,matrices.length);mesh.name='House detail '+mat.uuid.slice(0,6);matrices.forEach((matrix,i)=>mesh.setMatrixAt(i,matrix));mesh.instanceMatrix.needsUpdate=true;mesh.castShadow=true;mesh.receiveShadow=true;house.add(mesh);
}
function updateHouseEnvironment(){
 const dark=state.phase==='night'||state.phase==='evening'?1:state.phase==='dusk'?.65:state.phase==='dawn'?.28:0;
 hm.glass.emissiveIntensity=dark*.34;for(const k of ['siding','sidingEdge','trim','shutter','door','stone','brick','asphalt'])hm[k].color.set(PALETTE.house[k]);
 hm.glass.color.set(dark?PALETTE.house.glassLit:PALETTE.house.glassDay);
 hm.light.emissiveIntensity=dark*2.3;holiday?.setLit(dark);
 houseLights.forEach(light=>light.intensity=dark*3);
 const wet=state.weather==='rain'||state.weather==='storm';hm.asphalt.roughness=wet?.26:1;roofMat.roughness=wet?.48:.97;
 const snowy=state.weather==='snow'||state.season==='winter';roofSnow.forEach(cap=>cap.visible=snowy);
 hm.lawn.color.set(snowy?PALETTE.lawn.snow:seasonal(PALETTE.lawn));
 hm.shrub.color.set(seasonal(PALETTE.shrub));hm.maple.color.set(seasonal(PALETTE.mapleTrunk));hm.bloom.color.set(seasonal(PALETTE.bloom));
}
function updateEnvironment(){
 renderer.toneMappingExposure=PALETTE.exposure;
 const st=PALETTE.skyStops;skyUniform.uStops.value.set(st.horizonFrom,st.midAt,st.topFrom,st.topAt);skyUniform.uGlow.value=st.glowAt;
 const overcast=['cloudy','fog','rain','snow'].includes(state.weather);
 const {top,mid,horizon}=PALETTE.sky[state.weather==='storm'?'storm':overcast?(state.phase==='day'?'overcastDay':state.phase==='night'?'overcastDark':'overcastNight'):state.phase];
 skyUniform.uTop.value.set(top);skyUniform.uMid.value.set(mid);skyUniform.uHorizon.value.set(horizon);skyUniform.uCloud.value=state.weather==='clear'?.18:.7;
 const deep=state.phase==='night', isNight=deep||state.phase==='evening', dim=deep?PALETTE.nightLight:1, cloudy=['cloudy','rain','snow','storm','fog'].includes(state.weather);
 skylight.intensity=(isNight?1.35:2.3)*dim;
 moonlight.intensity=(isNight?2.0:state.phase==='day'?3.2:2.6)*dim;
 rimlight.intensity=(isNight?3.1:state.phase==='day'?2.1:4.2)*dim;
 rimlight.color.set(isNight?PALETTE.light.rimNight:state.phase==='day'?PALETTE.light.rimDay:PALETTE.light.rimGolden);
 moonlight.color.set(isNight?PALETTE.light.moonNight:PALETTE.light.moonDay);
 fillLight.intensity=(isNight?.65:1.0)*dim;
 stars.visible=isNight||state.phase==='dusk'||state.phase==='dawn';starMat.opacity=isNight?(cloudy?.25:deep?1:.82):.18;
 moon.visible=isNight && !cloudy && state.season!=='summer'; // stylized moon for nighttime previews
 sunlight.visible=!isNight;sunMat.opacity=state.phase==='day'?.18:.42;
 const light=state.phase==='day'?1:isNight?(deep?.16:.38):.72,cloudColor=new THREE.Color(PALETTE.clouds[state.weather==='storm'?'storm':['rain','snow'].includes(state.weather)?'rain':cloudy?'overcast':'fair']).multiplyScalar(light);
 // Hand out the pool layer by layer; strong wind stretches clouds out, and anvils lean downwind.
 let next=0;const stretch=1+Math.min(state.windMph,40)/60;
 for(const {kind,cover} of state.cloudLayers){
  const [hy,max,key,op]=CLOUD_KINDS[kind],color=new THREE.Color(PALETTE.clouds[key]).multiplyScalar(light);
  for(let n=cover>0?Math.max(1,Math.round(cover*max)):0;n>0&&next<clouds.length;n--){
   const c=clouds[next++];
   if(c.kind!==kind){c.mesh.geometry.dispose();c.mesh.geometry=cloudGeometry(kind,c.seed);c.kind=kind;}
   c.mesh.visible=true;c.mesh.position.y=mix(hy[0],hy[1],c.v);c.mesh.scale.set(c.size*stretch,c.size,c.size);c.mesh.rotation.y=windVec.x<0?PI:0;
   // lit facets plus some glow, so clouds keep their palette color but still read as faceted solids
   c.mesh.material.color.copy(color).multiplyScalar(.4);c.mesh.material.emissive.copy(color).multiplyScalar(.6);c.mesh.material.opacity=op;c.mesh.material.depthWrite=op===1;
  }
 }
 for(;next<clouds.length;next++)clouds[next].mesh.visible=false;
 // Low visibility: haze comes from HA (humidity / dew point) and is floored by the condition; it thickens the fog so the horizon closes in.
 const haze=Math.max(+state.haze||0,{fog:.85,storm:.4,rain:.3,snow:.45}[state.weather]||0),fogginess=mix(.09,.75,haze);
 for(const h of hazes)h.mesh.material.opacity=fogginess*(isNight?.28:.47);
 scene.fog.color.set(['rain','storm','snow'].includes(state.weather)?cloudColor:state.weather==='fog'?PALETTE.light.fogFog:deep?PALETTE.light.fogNight:isNight?PALETTE.light.fogEvening:PALETTE.light.fogDay);
 if(!isNight&&state.weather!=='fog')scene.fog.color.lerp(new THREE.Color(PALETTE.light.fogFog),haze); // thick haze reads grey, not tinted
 scene.fog.density=mix(.0085,.05,haze*haze);
 rain.mesh.visible=state.weather==='rain'||state.weather==='storm';snow.mesh.visible=state.weather==='snow';
 rain.mesh.material.opacity=state.weather==='storm'?.88:.6;
 const amount=clamp(state.precip,.15,1);rain.mesh.geometry.setDrawRange(0,Math.round(rain.n*amount)*(rain.mesh.isLineSegments?2:1));snow.mesh.geometry.setDrawRange(0,Math.round(snow.n*amount));
 groundMat.color.set(seasonal(PALETTE.ground));
 
 blossoms.visible=state.season==='spring';
 
 updateHouseEnvironment();updatePlantingSeason();renderer.shadowMap.needsUpdate=true;
}

// Light follows the real sun (HA sun.sun elevation): the look blends between neighbouring phases, so the evening
// darkens minute by minute on the day's own sunset schedule instead of jumping at thresholds.
// Elevation keyframes (degrees): each phase's look is exact at its keyframe. Before sunrise night goes straight to dawn.
const PHASE_AT={rising:[[-12,'night'],[-2,'dawn'],[9,'day']],setting:[[-14,'night'],[-8,'evening'],[-1,'dusk'],[9,'day']]};
function phaseBlend(elev,rising){const k=PHASE_AT[rising?'rising':'setting'];if(elev<=k[0][0])return [k[0][1],k[0][1],0];
 for(let i=1;i<k.length;i++)if(elev<k[i][0])return [k[i-1][1],k[i][1],(elev-k[i-1][0])/(k[i][0]-k[i-1][0])];return ['day','day',0];}
const blendables=[...[skylight,moonlight,rimlight,fillLight,...houseLights].flatMap(l=>[[l,'intensity'],[l,'color']]),
 [skyUniform.uTop,'value'],[skyUniform.uMid,'value'],[skyUniform.uHorizon,'value'],[scene.fog,'color'],[scene.fog,'density'],
 [hm.glass,'emissiveIntensity'],[hm.glass,'color'],[hm.light,'emissiveIntensity'],[starMat,'opacity'],[sunMat,'opacity'],
 ...clouds.flatMap(c=>[[c.mesh.material,'color'],[c.mesh.material,'emissive']]),...hazes.map(h=>[h.mesh.material,'opacity'])];
function updateLighting(sunPhase){
 if(!sunPhase){updateEnvironment();return;}
 const [a,b,f]=sunPhase,far=f<.5?b:a,near=f<.5?a:b,w=Math.min(f,1-f);
 // render the farther look, keep its values, then the nearer one (its on/off choices win) and mix in the farther
 state.phase=far;updateEnvironment();const snap=blendables.map(([o,k])=>o[k]?.isColor?o[k].clone():o[k]);
 state.phase=near;updateEnvironment();
 if(w>0)blendables.forEach(([o,k],i)=>{if(o[k]?.isColor)o[k].lerp(snap[i],w);else o[k]+=(snap[i]-o[k])*w;});
}

// Thunderstorm: a double-flicker every 4-14 s.
let strikeTimer;
function scheduleLightning() {
  if (state.weather !== 'storm') { clearTimeout(strikeTimer); strikeTimer = null; return; }
  if (strikeTimer) return; // apply() runs on every HA update; don't keep pushing the next strike back
  strikeTimer = setTimeout(() => {
    strikeTimer = null;
    const f = document.getElementById('flash');
    f.classList.remove('strike'); void f.offsetWidth; f.classList.add('strike');
    scheduleLightning();
  }, 4000 + Math.random() * 10000);
}
// A pinned condition overrides live HA data: ?season=winter&phase=night&weather=snow, or long-press the clock
let pinned = Object.fromEntries(['season', 'phase', 'weather', 'windMph', 'cloud', 'haze', 'clouds'].map((k) => [k, new URLSearchParams(location.search).get(k)]).filter(([, v]) => v));
const live = { season: state.season, phase: state.phase, weather: state.weather };
let bgDirty = true, fxDirty = true;
const apply = () => {
  Object.assign(state, live, pinned);
  for (const k of ['windMph', 'cloud', 'haze', 'gustMph']) state[k] = Number(state[k]) || 0;
  // Previews (pinned weather/cover/shape) and missing NWS data get cloud layers made up from the condition.
  if (pinned.weather || pinned.cloud || pinned.clouds || !live.cloudLayers?.length) {
    const w = state.weather, c = state.cloud;
    state.cloudLayers = pinned.clouds ? [{ kind: pinned.clouds, cover: Math.max(c, .5) }]
      : w === 'storm' ? [{ kind: 'cumulonimbus', cover: 1 }, { kind: 'nimbostratus', cover: .7 }]
      : w === 'rain' || w === 'snow' ? [{ kind: 'nimbostratus', cover: 1 }]
      : w === 'cloudy' || w === 'fog' ? [{ kind: 'stratus', cover: 1 }] : [{ kind: 'cumulus', cover: c }];
    if (pinned.weather) state.precip = w === 'storm' ? 1 : .65;
  }
  state.wind = Math.min(100, Math.round(state.windMph * 3.2));
  updateLighting(!pinned.phase && state.elevation != null && phaseBlend(state.elevation, state.rising)); bgDirty = fxDirty = true; scheduleLightning();
};
window.canopyScene = { scene, camera, renderer, state, setCondition(patch) { Object.assign(live, patch); apply(); } };
dispatchEvent(new Event('canopy-scene')); // the HA module may already hold state: let it sync now
apply();

const lab = document.getElementById('lab');
const showPins = () => lab.querySelectorAll('.row').forEach((row) =>
  row.querySelectorAll('button').forEach((b) => b.classList.toggle('on', String(state[row.dataset.key]) === b.textContent)));
let pressTimer, idleTimer;
const closeLab = () => { lab.hidden = true; pinned = {}; apply(); };
const touchLab = () => { clearTimeout(idleTimer); idleTimer = setTimeout(closeLab, 5 * 60e3); };
const clockEl = document.querySelector('.clock');
clockEl.addEventListener('pointerdown', () => { pressTimer = setTimeout(() => { lab.hidden = !lab.hidden; lab.hidden ? closeLab() : (showPins(), touchLab()); }, 1200); });
['pointerup', 'pointerleave', 'pointercancel'].forEach((e) => clockEl.addEventListener(e, () => clearTimeout(pressTimer)));
lab.addEventListener('click', (e) => {
  const b = e.target.closest('button');
  if (!b) return;
  if (b.hasAttribute('data-live')) return closeLab();
  pinned[b.closest('.row').dataset.key] = b.textContent;
  apply(); showPins(); touchLab();
});

// Two canvases. #scene holds everything that stands still and is redrawn only when conditions change
// (and every 20s so clouds drift). #fx is a transparent layer on top with just the moving parts
// (rain, snow, the feature tree's leaves) at 20fps, so animation never pays for the whole house.
// The house is drawn into fx's depth buffer first (depth only), so the swaying woods and rain stay behind it.
const FX = 1;
const fx = new THREE.WebGLRenderer({ canvas: document.getElementById('fx'), antialias: true, alpha: true });
fx.setPixelRatio(renderer.getPixelRatio()); fx.setSize(innerWidth, innerHeight, false); fx.setClearColor(0, 0);
fx.outputColorSpace = renderer.outputColorSpace; fx.toneMapping = renderer.toneMapping; fx.toneMappingExposure = renderer.toneMappingExposure;
// Rain reads as thin streaks, not dots: mirror each simulated drop into a short line segment.
scene.remove(rain.mesh);
const streakPos = new Float32Array(rain.n * 6), streakGeo = new THREE.BufferGeometry();
streakGeo.setAttribute('position', new THREE.BufferAttribute(streakPos, 3));
rain.mesh = new THREE.LineSegments(streakGeo, new THREE.LineBasicMaterial({ color: 0xd2e4f0, transparent: true, opacity: .6, depthWrite: false }));
rain.mesh.visible = state.weather === 'rain' || state.weather === 'storm'; scene.add(rain.mesh);
function updateStreaks(wind) {
  const p = rain.pos;
  for (let i = 0; i < rain.n; i++) {
    const j = i * 6, k = i * 3;
    streakPos[j] = p[k]; streakPos[j + 1] = p[k + 1]; streakPos[j + 2] = p[k + 2];
    streakPos[j + 3] = p[k] - wind * windVec.gust * .15 * windVec.x; streakPos[j + 4] = p[k + 1] + .45; streakPos[j + 5] = p[k + 2] - wind * windVec.gust * .15 * windVec.z;
  }
  streakGeo.attributes.position.needsUpdate = true;
}
rain.mesh.layers.set(FX); snow.mesh.layers.set(FX);
const treeBranches = house.children.find((m) => m.material === treeWood); setSway(treeBranches, branchSway);
// ponytail: the feature tree's trunk now casts no shadow (fx has no shadow pass); add a static shadow proxy if missed.
for (const m of [treeLeaves, treeBlossoms, fallingLeaves, treeBranches, woodlandLeaves]) m.layers.set(FX);
const OCC = 2, occMat = new THREE.MeshBasicMaterial({ colorWrite: false });
house.traverse((o) => { if (o.isMesh && o.layers.mask === 1 && !plantingMeshes.includes(o) && o !== leafPile) o.layers.enable(OCC); });
fx.autoClear = false;
for (const l of [skylight, moonlight, rimlight, fillLight, ...houseLights]) l.layers.enable(FX);

// ?tune: live lil-gui pickers bound to PALETTE (edits persist in this browser; "Copy" exports them).
if (TUNE) {
  const { default: GUI } = await import('https://cdn.jsdelivr.net/npm/lil-gui@0.19.2/+esm');
  const save = () => { try { localStorage.setItem('canopyPalette', JSON.stringify(PALETTE)); } catch {} };
  const changed = () => { save(); fx.toneMappingExposure = PALETTE.exposure; apply(); };
  const build = (gui, obj) => { for (const k in obj) {
    if (typeof obj[k] === 'object') build(gui.addFolder(k).close(), obj[k]);
    else if (k === 'density') gui.add(obj, k, .1, 1, .05).onFinishChange(() => { save(); location.reload(); }); // geometry is built once at load
    else (typeof obj[k] === 'number' ? gui.add(obj, k, ...(k === 'exposure' ? [.5, 2.5] : k === 'nightLight' ? [.1, 1] : k === 'size' ? [.3, 2] : k === 'fullness' ? [.05, 1] : [-.5, 1]), .01) : gui.addColor(obj, k)).onChange(changed);
  } };
  const gui = new GUI({ title: 'Palette' });
  gui.add({ copy: () => { const j = JSON.stringify(PALETTE, null, 1); navigator.clipboard?.writeText(j); console.log(j); } }, 'copy').name('Copy palette');
  gui.add({ reset: () => { try { localStorage.removeItem('canopyPalette'); } catch {} location.reload(); } }, 'reset').name('Reset to file');
  build(gui, PALETTE);
  changed();
}

addEventListener('resize', () => {
  camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix(); positionCamera();
  renderer.setSize(innerWidth, innerHeight, false); fx.setSize(innerWidth, innerHeight, false);
  bgDirty = fxDirty = true;
});

const ACTIVE_MS = 1000 / 20, BG_MS = 20000;
const moving = () => rain.mesh.visible || snow.mesh.visible || fallingLeaves.visible || state.wind >= 30;
sky.position.copy(camera.position);
let lastFx = 0, lastBg = 0, frames = 0;
function frame(now) {
  requestAnimationFrame(frame);
  t = now / 1000;
  if (bgDirty || now - lastBg > BG_MS) {
    updateWind();
    for (const c of clouds) c.mesh.position.x = ((c.base + t * c.vel * (.02 + state.windMph * .006) * Math.sign(windVec.x || 1)) % 68 + 102) % 68 - 34;
    for (const h of hazes) h.mesh.position.x = h.base + Math.sin(t * h.drift) * .55;
    camera.layers.set(0); renderer.render(scene, camera);
    bgDirty = false; lastBg = now;
  }
  const active = moving();
  if (fxDirty || (active && now - lastFx >= ACTIVE_MS - 2)) {
    const step = Math.min((now - lastFx) / 1000, .1), wind = state.wind / 100;
    updateWind();
    if (active) animatePlanting(t, wind * windVec.gust);
    if (rain.mesh.visible) { animatePrecip(rain, step, 'rain', wind); updateStreaks(wind); }
    if (snow.mesh.visible) animatePrecip(snow, step, 'snow', wind);
    if (fallingLeaves.visible) animateFalling(step, wind);
    fx.clear(); camera.layers.set(OCC); scene.overrideMaterial = occMat; fx.render(scene, camera);
    scene.overrideMaterial = null; camera.layers.set(FX); fx.render(scene, camera);
    fxDirty = false; lastFx = now; frames++;
  }
}
setInterval(() => {
  if (!lab.hidden) document.getElementById('fps').textContent = `${frames} fps · ${moving() ? 'weather active, target 20' : 'still, nothing to animate'}`;
  frames = 0;
}, 1000);
requestAnimationFrame(frame);
