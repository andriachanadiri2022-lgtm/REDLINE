

const RAPIER=window.__RAPIER_MOD.default;
const T = THREE, $ = id => document.getElementById(id);
/* controls toggle: top-right panel, show/hide with the button */
const cb = $('ctrlBtn'), hp = $('help'); cb.addEventListener('click', () => { hp.hidden = !hp.hidden; cb.setAttribute('aria-pressed', String(!hp.hidden)); cb.textContent = hp.hidden ? 'CONTROLS' : 'HIDE CONTROLS'; });
/* v3.4 anti-blackout: after a crash a headlight can sit centimetres from a crumpled panel; 1/d^2 overflows the half-float HDR buffer and the bloom blur smeared the resulting NaN into black pixel blocks. Every material now clamps its output. */
try { const _o = T.ShaderChunk.opaque_fragment, _k = 'gl_FragColor = vec4( outgoingLight, diffuseColor.a );'; if (_o && _o.indexOf(_k) >= 0) T.ShaderChunk.opaque_fragment = _o.replace(_k, 'outgoingLight = min(max(outgoingLight, vec3(0.0)), vec3(48.0));\n\tif (any(isnan(outgoingLight)) || any(isinf(outgoingLight))) outgoingLight = vec3(0.0);\n\t' + _k); } catch (e) { }
let inMenu = true, orbit = 0.6, camDist = 7.5, camH = 2.6, drag = 0;
const stage = async (p, t) => { $('bar').style.width = p + '%'; $('bar').parentElement.setAttribute('aria-valuenow', p); $('pct').textContent = p + '%'; $('msg').textContent = t; await new Promise(r => requestAnimationFrame(() => setTimeout(r, 0))); };
const TIPS = ['Hold Space and steer to drift', 'Press C to switch camera', 'Press V to change car', 'Follow the street signs to Maple Gardens', 'Shift = NOS boost', 'F flips the car upright', 'Beginner mode has stronger assists'];
let ti = 0; setInterval(() => { $('tip').textContent = TIPS[ti++ % TIPS.length]; }, 3000);
addEventListener('error', e => {
  const message = e.message || 'asset failed to load';
  if (/webgl|creating .*context|context.*create/i.test(message)) {
    $('load').classList.add('webgl-error'); $('msg').textContent = 'WebGL could not start. Try a full Chrome or Edge window; embedded previews may block it.'; $('pct').textContent = 'ERROR'; $('tip').textContent = 'REDLINE requires WebGL. Check hardware acceleration and graphics drivers.';
    return;
  }
  $('msg').textContent = 'Warning: ' + message;
});
addEventListener('unhandledrejection', e => { $('msg').textContent = 'Error: ' + ((e.reason && (e.reason.message || e.reason)) || 'unknown') + ' @ ' + $('pct').textContent; });
const clamp = (v, a, b) => Math.min(b, Math.max(a, v)), lerp = (a, b, t) => a + (b - a) * t;
const mb = a => () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296 };
const rnd = mb(7), Y = new T.Vector3(0, 1, 0);

/* ================= PHYSICS WORLD ================= */
await stage(5, 'Initializing engine'); await RAPIER.init(); await stage(15, 'Initializing physics');
const world = new RAPIER.World({ x: 0, y: -9.81, z: 0 });
/* ===== PHYSICS STREAMING: ~19k static colliders + 530 moving kinematic bodies made every physics step cost ~16 ms (3 steps per frame when slow = the 20 FPS lock).
   Small static colliders register in 160 m cells and stay disabled until the car is near; far traffic cars and pedestrians get their physics body switched off. Terrain + large slabs are never gated. ===== */
const SCOL = { cell: 160, map: new Map(), on: new Set(), lx: 1e9, lz: 1e9 };
{ const cc = world.createCollider.bind(world);
  world.createCollider = (desc, parent) => { const col = cc(desc, parent);
    if (!SCOL.off && (parent === undefined || parent === null)) { const ty = col.shapeType(); if (ty === 1 || ty === 10) { const t = col.translation(), he = ty === 1 ? col.halfExtents() : { x: col.radius(), z: col.radius() };
      if (Math.hypot(he.x, he.z) < 40) { const k = Math.floor(t.x / SCOL.cell) * 8192 + Math.floor(t.z / SCOL.cell); let a = SCOL.map.get(k); if (!a) SCOL.map.set(k, a = []); a.push(col); col.setEnabled(false); } } }
    return col; }; }
const houseIntegrity=new Map(),houseBatches=[];let collectHouses=false;const breakableColliders=new Map(),propBatches={tree:[],lamp:[]};let captureProps=null;
const fixedBox=(x,y,z,hx,hy,hz)=>{const col=world.createCollider(RAPIER.ColliderDesc.cuboid(hx,hy,hz).setTranslation(x,y,z).setFriction(.6));if(hx>2&&hz>2&&hy>2)breakableColliders.set(col.handle,{kind:'wall'});return col;};

/* ================= RENDERER / SCENE / LIGHT ================= */
const renderer = new T.WebGLRenderer({ canvas: $('c'), antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
renderer.shadowMap.enabled = true; renderer.shadowMap.type = T.PCFSoftShadowMap;
renderer.toneMapping = T.ACESFilmicToneMapping; renderer.toneMappingExposure = 0.95;
const scene = new T.Scene(); scene.fog = new T.Fog(0xbfd6ea, 150, 950);
const camera = new T.PerspectiveCamera(65, 1, 0.2, 1500); scene.add(camera);
const hemi = new T.HemisphereLight(0xdfeeff, 0x555048, 0.9); scene.add(hemi);
const sun = new T.DirectionalLight(0xfff1dc, 3); sun.castShadow = true;
sun.shadow.mapSize.set(2048, 2048); sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.05;
Object.assign(sun.shadow.camera, { left: -60, right: 60, top: 60, bottom: -60, near: 1, far: 400 });
scene.add(sun, sun.target);
const SUNDIR = new T.Vector3(-0.5, 0.75, 0.45).normalize();

const skyMat = new T.ShaderMaterial({
  side: T.BackSide, depthWrite: false, fog: false,
  uniforms: { uCover:{value:0}, uTop: { value: new T.Color() }, uHor: { value: new T.Color() }, uSun: { value: SUNDIR }, uDay: { value: 1 }, uT: { value: 0 } },
  vertexShader: 'varying vec3 vP;void main(){vP=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);gl_Position.z=gl_Position.w*.999999;}',
  fragmentShader: "uniform vec3 uTop,uHor,uSun;uniform float uDay,uT,uCover;varying vec3 vP;\nfloat hash(vec2 p){vec3 v=fract(vec3(p.xyx)*.1031);v+=dot(v,v.yzx+33.33);return fract((v.x+v.y)*v.z);}\nfloat noise(vec2 p){vec2 g=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hash(g),hash(g+vec2(1,0)),f.x),mix(hash(g+vec2(0,1)),hash(g+1.),f.x),f.y);}\nfloat cloud(vec2 p){float f=0.,amp=.53;mat2 rot=mat2(.8,.6,-.6,.8);for(int i=0;i<5;i++){f+=noise(p)*amp;p=rot*p*2.07+13.7;amp*=.49;}return f;}\nvoid main(){vec3 d=normalize(vP);float h=max(0.,d.y),sun=max(dot(d,uSun),0.),dusk=1.-smoothstep(.04,.43,abs(uSun.y));vec3 sky=mix(uHor,uTop,pow(h,.53));\nsky+=vec3(.95,.42,.15)*dusk*exp(-h*6.)*(.27+.75*pow(sun,5.));sky+=uDay*vec3(1.,.81,.52)*(.32*pow(sun,12.)+(1.-.92*uCover)*(1.35*pow(sun,670.)+5.*smoothstep(.99978,.99994,sun)));\nvec2 p=d.xz/(h+.095)*2.65+vec2(uT*.009,uT*.003);float n=cloud(p),cover=smoothstep(.51-.28*uCover,.72-.18*uCover,n)*smoothstep(.006,.10,h);float light=clamp(.57+(n-cloud(p+uSun.xz*.23)) * 4.,0.,1.);\nvec3 lit=mix(vec3(.035,.046,.078),mix(vec3(.85,.89,.94),vec3(1.35,.78,.53),dusk),uDay);\nsky=mix(sky,lit*(.43+.62*light)+vec3(.25,.19,.12)*pow(sun,8.)*uDay,cover*.93);\nfloat star=hash(floor(d.xz/(h+.26)*780.));sky+=vec3(smoothstep(.9986,1.,star))*smoothstep(.03,.3,h)*(1.-uDay)*(1.-cover);\nsky+=vec3(.65,.78,.98)*smoothstep(.99975,.99993,dot(d,normalize(vec3(.5,.55,-.4))))*(1.-uDay)*(1.-cover);\ngl_FragColor=vec4(sky,1.);\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}\r\n"
});
// Linear HDR scene, two-scale highlight bloom and depth-aware contact shading.
function makeMaxRenderer(){
 const size=new T.Vector2(),uvStep=new T.Vector2(),screen=new T.Scene(),cam=new T.OrthographicCamera(-1,1,1,-1,0,1);
 const hdr=new T.WebGLRenderTarget(1,1,{type:T.HalfFloatType});hdr.depthTexture=new T.DepthTexture(1,1,T.UnsignedIntType);
 const small=()=>new T.WebGLRenderTarget(1,1,{type:T.HalfFloatType,depthBuffer:false});
 const bloom=small(),wide=small(),vertexShader='varying vec2 p;void main(){p=uv;gl_Position=vec4(position.xy,0.,1.);}';
 const down=new T.ShaderMaterial({vertexShader,depthTest:false,depthWrite:false,uniforms:{src:{value:null},stepUV:{value:new T.Vector2()},threshold:{value:1}},fragmentShader:`
 varying vec2 p;uniform sampler2D src;uniform vec2 stepUV;uniform float threshold;
 void main(){vec3 sum=vec3(0.);float w=0.;for(int i=-2;i<=2;i++)for(int j=-2;j<=2;j++){float k=exp(-.36*float(i*i+j*j));vec3 c=texture2D(src,p+vec2(float(i),float(j))*stepUV).rgb;c=(dot(c,c)<1e8)?min(c,vec3(48.)):vec3(0.);float lum=dot(c,vec3(.2126,.7152,.0722));sum+=k*c*mix(1.,smoothstep(.85,2.25,lum),threshold);w+=k;}gl_FragColor=vec4(sum/w,1.);}`});
 const finish=new T.ShaderMaterial({vertexShader,depthTest:false,depthWrite:false,uniforms:{base:{value:hdr.texture},depthMap:{value:hdr.depthTexture},glow:{value:bloom.texture},haze:{value:wide.texture},pixel:{value:uvStep},clip:{value:new T.Vector2()},projection:{value:camera.projectionMatrix},inverseProjection:{value:camera.projectionMatrixInverse},worldCamera:{value:camera.matrixWorld},solarUV:{value:new T.Vector3()},mistStrength:{value:0},wetness:{value:0},roadHeight:{value:0},focusMeters:{value:8},tourMix:{value:0}},fragmentShader:`
 varying vec2 p;uniform sampler2D base,depthMap,glow,haze;uniform vec2 pixel,clip;uniform mat4 projection,inverseProjection,worldCamera;uniform vec3 solarUV;uniform float mistStrength;uniform float wetness,roadHeight,focusMeters,tourMix;
 vec3 cleanC(vec3 v){return (dot(v,v)<1e8)?min(v,vec3(48.)):vec3(0.);}
 vec3 baseAt(vec2 q){vec3 v=texture2D(base,q).rgb;if(dot(v,v)<1e8)return min(v,vec3(48.));vec3 sum=vec3(0.);float w=0.;for(int k=0;k<8;k++){float a=float(k)*.7854;vec3 n=texture2D(base,q+vec2(cos(a),sin(a))*pixel*3.).rgb;if(dot(n,n)<1e8){sum+=min(n,vec3(48.));w+=1.;}}return w>0.?sum/w:vec3(0.);}
 vec3 viewPoint(vec2 uv){vec4 q=inverseProjection*vec4(uv*2.-1.,texture2D(depthMap,uv).x*2.-1.,1.);return q.xyz/q.w;}
 float depthAt(vec2 q){float d=texture2D(depthMap,q).x;return clip.x*clip.y/(clip.y-d*(clip.y-clip.x));}
 void main(){float z=depthAt(p);vec3 bounce=vec3(0.);float occlusion=0.;float radius=clamp(.4/max(z,.8),.001,.03);
 for(int i=0;i<12;i++){float a=float(i)*2.39996;vec2 delta=vec2(cos(a)*pixel.x/pixel.y,sin(a))*radius*(.36+.64*float(i)/11.);float dz=z-depthAt(p+delta);float proximity=smoothstep(.035,.33,dz)*(1.-smoothstep(.35,1.4,dz));occlusion+=proximity;bounce+=min(texture2D(base,p+delta).rgb,vec3(3.))*proximity;}
 vec3 c=baseAt(p)*(1.-.38*occlusion/12.+bounce*.018);if(z<120.){
 vec3 v=viewPoint(p),world=(worldCamera*vec4(v,1.)).xyz;
 vec3 normal=normalize(cross(dFdx(v),dFdy(v)));float up=(mat3(worldCamera)*normal).y;
 float film=abs(world.y+1.5)<.08?.85:wetness;if((abs(world.y-roadHeight)<1.25||abs(world.y+1.5)<.08)&&up>.91&&film>.03){vec3 ray=reflect(normalize(v),normal);float lastGap=-1.;
 for(int i=0;i<34;i++){float fi=float(i),travel=.28+fi*.31+fi*fi*.034;vec3 probe=v+normal*.09+ray*travel;vec4 projected=projection*vec4(probe,1.);
 if(projected.w<=0.)break;vec2 q=projected.xy/projected.w*.5+.5;if(any(lessThan(q,vec2(.006)))||any(greaterThan(q,vec2(.994))))break;
 float gap=-probe.z-depthAt(q);
 if(i>1&&lastGap<0.&&gap>=0.&&gap<.7+travel*.036){float edges=smoothstep(.005,.11,min(min(q.x,q.y),min(1.-q.x,1.-q.y)));float fres=pow(1.-clamp(dot(-normalize(v),normal),0.,1.),2.);
 vec2 b=pixel*(1.4+travel*.07);vec3 reflected=(texture2D(base,q+b).rgb+texture2D(base,q-b).rgb+texture2D(base,q).rgb*2.)*.25;
 c=mix(c,reflected,film*edges*(.12+.48*fres)*(1.-smoothstep(32.,64.,travel)));break;}lastGap=gap;}
 }}
 // Integrate visible sky along the view ray toward the projected sun.
 if(mistStrength>.001 && solarUV.z<1. && solarUV.z>0.){
 vec2 toward=solarUV.xy-p;float air=0.;
 for(int i=1;i<=14;i++){vec2 sampleUV=p+toward*(float(i)/14.);if(any(lessThan(sampleUV,vec2(0.)))||any(greaterThan(sampleUV,vec2(1.))))break;
 air+=smoothstep(.68,.98,depthAt(sampleUV)/clip.y)*(1.-float(i)/20.);}
 c+=vec3(1.,.82,.60)*mistStrength*air/14.*exp(-4.*length(toward))*(1.-exp(-z*.025));}
 // Depth-aware lens focus keeps the hero car sharp in tracking shots.
 if(tourMix>.01){float coc=clamp(abs(z-focusMeters)/max(z,1.)*.075*focusMeters,0.,1.);vec3 blurred=c;float weight=1.;
 for(int i=0;i<8;i++){float a=float(i)*2.39996;vec2 q=p+pixel*vec2(cos(a),sin(a))*coc*(2.+.45*float(i));float other=depthAt(q);float w=1.-smoothstep(.08,.5,abs(other-z)/max(z,1.));blurred+=texture2D(base,q).rgb*w;weight+=w;}
 c=mix(c,blurred/weight,coc*.8);c*=1.-.105*smoothstep(.22,.70,length(p-.5));}
 vec3 detail=(texture2D(base,p+vec2(pixel.x,0.)).rgb+texture2D(base,p-vec2(pixel.x,0.)).rgb+texture2D(base,p+vec2(0.,pixel.y)).rgb+texture2D(base,p-vec2(0.,pixel.y)).rgb)*.25;
 c+=clamp((texture2D(base,p).rgb-detail)*.16,vec3(-.045),vec3(.045));
 float luma=dot(c,vec3(.2126,.7152,.0722));c=mix(vec3(luma),c,1.055);c=max(vec3(0.),(c-vec3(.008))*1.035+vec3(.008));
 c+=cleanC(texture2D(glow,p).rgb)*.09+cleanC(texture2D(haze,p).rgb)*.15;
 gl_FragColor=vec4(c,1.);
 #include <tonemapping_fragment>
 #include <colorspace_fragment>
 }`});
 const quad=new T.Mesh(new T.PlaneGeometry(2,2),down);quad.frustumCulled=false;screen.add(quad);
 return function render(){
 renderer.getDrawingBufferSize(size);if(size.x!==hdr.width||size.y!==hdr.height){hdr.setSize(size.x,size.y);bloom.setSize(Math.max(1,size.x>>2),Math.max(1,size.y>>2));wide.setSize(Math.max(1,size.x>>4),Math.max(1,size.y>>4));}uvStep.set(1/size.x,1/size.y);
 renderer.setRenderTarget(hdr);renderer.render(scene,camera);
 quad.material=down;down.uniforms.src.value=hdr.texture;down.uniforms.stepUV.value.copy(uvStep).multiplyScalar(2.4);down.uniforms.threshold.value=1;renderer.setRenderTarget(bloom);renderer.render(screen,cam);
 down.uniforms.src.value=bloom.texture;down.uniforms.stepUV.value.set(2.2/bloom.width,2.2/bloom.height);down.uniforms.threshold.value=0;renderer.setRenderTarget(wide);renderer.render(screen,cam);
 const solarUV=finish.uniforms.solarUV.value;solarUV.copy(sun.position).sub(sun.target.position).normalize().multiplyScalar(camera.far*.8).add(camera.position).project(camera);solarUV.x=solarUV.x*.5+.5;solarUV.y=solarUV.y*.5+.5;
 finish.uniforms.mistStrength.value=(1-night)*(.06+.26*fogBank+.07*cloudCover);
 quad.material=finish;finish.uniforms.tourMix.value=touring||CINE.on||$('gfx').value==='6'?1:0;finish.uniforms.focusMeters.value=Math.max(1,camera.position.distanceTo(root.position));finish.uniforms.wetness.value=surfaceWater;finish.uniforms.roadHeight.value=root.position.y-.89;finish.uniforms.clip.value.set(camera.near,camera.far);renderer.setRenderTarget(null);renderer.render(screen,cam);
 };
}
let maxRenderer=null;
function drawDrivingScene(){streamScenery();if(['4','6'].includes($('gfx').value)&&renderer.capabilities.isWebGL2&&renderer.extensions.has('EXT_color_buffer_float')){if(!maxRenderer)maxRenderer=makeMaxRenderer();maxRenderer();}else renderer.render(scene,camera);}

const skyGeo = new T.SphereGeometry(900, 24, 16), sky = new T.Mesh(skyGeo, skyMat);sky.renderOrder=-10000;sky.frustumCulled=false;scene.add(sky);
const envScene = new T.Scene(); envScene.add(new T.Mesh(skyGeo, skyMat));
const pmrem = new T.PMREMGenerator(renderer); let envRT = null, envNight = -9;

