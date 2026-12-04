// The portfolio remains readable even if WebGL or the CDN is unavailable.
const root = document.querySelector("#viewport");
const canvas = document.querySelector("#scene");
const status = document.querySelector("#status");
const selection = document.querySelector("#selection");
const motion = document.querySelector("#motion");
const instruction = document.querySelector(".instruction");
const staticHint = "Open a project below to explore its repository.";
const cards = [...document.querySelectorAll(".project")];
const reduce = matchMedia("(prefers-reduced-motion: reduce)");
async function start(){
  let T, renderer;
  try {
    T = await import("https://cdn.jsdelivr.net/npm/three@0.182.0/build/three.module.js");
    renderer = new T.WebGLRenderer({canvas, antialias:true, alpha:true, powerPreference:"low-power"});
  } catch {
    status.textContent = "STATIC ATLAS / 3D UNAVAILABLE";
    return;
  }
  renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 1.75));
  renderer.setClearColor(0x000000,0);
  const scene = new T.Scene();
  const camera = new T.PerspectiveCamera(43,1,.1,100);
  camera.position.set(0,1.6,10.4); camera.lookAt(0,0,0);
  scene.add(new T.HemisphereLight(0xffe1bd,0x2a140c,2.1));
  const key = new T.DirectionalLight(0xf0a15c,3);key.position.set(4,6,5);scene.add(key);
  const rig = new T.Group();scene.add(rig);
  const core = new T.Mesh(new T.IcosahedronGeometry(1.18,1),new T.MeshStandardMaterial({color:0x75401e,metalness:.62,roughness:.3,emissive:0x582808,emissiveIntensity:.65,flatShading:true}));
  rig.add(core);
  core.add(new T.LineSegments(new T.EdgesGeometry(core.geometry),new T.LineBasicMaterial({color:0xb6d976,transparent:true,opacity:.75})));
  for(let i=0;i<3;i++){
    const pts=[];const radius=2.1+i*.46;
    for(let j=0;j<=120;j++){const a=j/120*Math.PI*2;pts.push(new T.Vector3(Math.cos(a)*radius,0,Math.sin(a)*radius));}
    const orbit=new T.Line(new T.BufferGeometry().setFromPoints(pts),new T.LineBasicMaterial({color:0xc68850,transparent:true,opacity:.35}));
    orbit.rotation.x=.15+i*.67;orbit.rotation.z=.35+i*.7;rig.add(orbit);
  }
  const nodes=[];
  cards.forEach((card,i)=>{
    const color=new T.Color(card.style.getPropertyValue("--accent").trim());
    const material=new T.MeshStandardMaterial({color,emissive:color,emissiveIntensity:.45,roughness:.38,metalness:.2});
    const mesh=new T.Mesh(new T.OctahedronGeometry(.18,0),material);
    const a=i/8*Math.PI*2;
    mesh.position.set(Math.cos(a)*2.85,Math.sin(a*2+.6)*.85,Math.sin(a)*2.85);
    mesh.userData.index=i;rig.add(mesh);nodes.push(mesh);
    const line=new T.Line(new T.BufferGeometry().setFromPoints([new T.Vector3(),mesh.position.clone()]),new T.LineBasicMaterial({color,transparent:true,opacity:.21}));
    rig.add(line);
  });
  const positions=[];
  for(let i=0;i<350;i++){
    const a=i*2.399963;const r=3.5+(i%31)*.11;
    positions.push(Math.cos(a)*r,Math.sin(i*1.62)*3.4,Math.sin(a)*r);
  }
  const dust=new T.BufferGeometry();dust.setAttribute("position",new T.Float32BufferAttribute(positions,3));
  scene.add(new T.Points(dust,new T.PointsMaterial({color:0xc69e78,size:.023,transparent:true,opacity:.65})));
  let paused=reduce.matches,active=-1,visible=true,raf=0,last=0,lost=false;
  const pointer=new T.Vector2(),ray=new T.Raycaster();
  function resize(){const w=root.clientWidth,h=root.clientHeight;if(!w||!h)return;renderer.setSize(w,h,false);camera.aspect=w/h;camera.fov=w/h<1?52:43;camera.updateProjectionMatrix();draw();}
  function draw(){if(!lost)renderer.render(scene,camera);}
  function tick(time){raf=0;if(lost||!visible||document.hidden||paused)return;const dt=last?Math.min((time-last)/1000,.05):0;last=time;rig.rotation.y+=dt*.22;core.rotation.x+=dt*.12;nodes.forEach((n,i)=>{n.rotation.y+=dt*(.6+i*.04);n.rotation.x+=dt*.25;});draw();raf=requestAnimationFrame(tick);}
  function sync(){if(raf)cancelAnimationFrame(raf);raf=0;last=0;motion.textContent=paused?"Resume motion":"Pause motion";motion.setAttribute("aria-pressed",String(paused));if(!paused&&visible&&!document.hidden&&!lost)raf=requestAnimationFrame(tick);else draw();}
  function choose(i,scroll=false){active=i;nodes.forEach((node,j)=>{node.scale.setScalar(i===j?1.8:1);node.material.emissiveIntensity=i===j?1.6:.45;cards[j].classList.toggle("selected",j===i);});selection.textContent=cards[i].querySelector("h3").textContent+" / NODE "+String(i+1).padStart(2,"0");if(scroll)cards[i].scrollIntoView({block:"center",behavior:reduce.matches?"instant":"smooth"});draw();}
  cards.forEach((card,i)=>{const b=card.querySelector(".focus");b.hidden=false;b.addEventListener("click",()=>{choose(i);root.scrollIntoView({block:"center",behavior:reduce.matches?"instant":"smooth"});});});
  canvas.addEventListener("click",event=>{const r=canvas.getBoundingClientRect();pointer.set((event.clientX-r.left)/r.width*2-1,-((event.clientY-r.top)/r.height)*2+1);ray.setFromCamera(pointer,camera);const hit=ray.intersectObjects(nodes,false)[0];if(hit)choose(hit.object.userData.index,true);});
  motion.hidden=false;motion.addEventListener("click",()=>{paused=!paused;sync();});
  reduce.addEventListener("change",e=>{paused=e.matches;sync();});
  new ResizeObserver(resize).observe(root);
  new IntersectionObserver(([entry])=>{visible=entry.isIntersecting;sync();}).observe(root);
  document.addEventListener("visibilitychange",sync);
  canvas.addEventListener("webglcontextlost",e=>{e.preventDefault();lost=true;if(raf)cancelAnimationFrame(raf);root.classList.remove("ready");motion.hidden=true;cards.forEach(c=>c.querySelector(".focus").hidden=true);status.textContent="STATIC ATLAS / WEBGL LOST";instruction.textContent=staticHint;});
  root.classList.add("ready");status.textContent="3D ATLAS / ONLINE";instruction.textContent="Select a project below to focus its orbital node.";resize();sync();
}
start().catch(()=>{root.classList.remove("ready");status.textContent="STATIC ATLAS / 3D UNAVAILABLE";instruction.textContent=staticHint;motion.hidden=true;cards.forEach(c=>c.querySelector(".focus").hidden=true);});
