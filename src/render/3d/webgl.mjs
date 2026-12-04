import {createServer} from "node:http";
import {access, readFile} from "node:fs/promises";
import {constants} from "node:fs";
import {dirname, join} from "node:path";
import {fileURLToPath} from "node:url";
import puppeteer from "puppeteer-core";
import {sceneForFrame, renderFrameSvg} from "../scenes.mjs";
import sharp from "sharp";

const THREE_MODULE = fileURLToPath(import.meta.resolve("three"));
const THREE_CORE_MODULE = join(dirname(THREE_MODULE), "three.core.js");

export async function findChromeExecutable() {
  if (process.env.BAREMINIMUM_CHROME_PATH) {
    await access(process.env.BAREMINIMUM_CHROME_PATH, constants.X_OK).catch(async () => {
      await access(process.env.BAREMINIMUM_CHROME_PATH);
    });
    return process.env.BAREMINIMUM_CHROME_PATH;
  }
  const candidates = process.platform === "win32"
    ? [
      join(process.env.PROGRAMFILES ?? "C:\\Program Files", "Google/Chrome/Application/chrome.exe"),
      join(process.env["PROGRAMFILES(X86)"] ?? "C:\\Program Files (x86)", "Google/Chrome/Application/chrome.exe"),
      join(process.env.LOCALAPPDATA ?? "", "Google/Chrome/Application/chrome.exe"),
    ]
    : process.platform === "darwin"
      ? ["/Applications/Google Chrome.app/Contents/MacOS/Google Chrome"]
      : ["/usr/bin/google-chrome", "/usr/bin/chromium", "/usr/bin/chromium-browser"];
  for (const candidate of candidates) {
    try { await access(candidate); return candidate; } catch {}
  }
  throw new Error("WebGL backend requires Chrome/Chromium; set BAREMINIMUM_CHROME_PATH to its executable");
}

export async function createWebGLFrameRenderer({plan, signal, timeoutMs = 120_000}) {
  if (signal?.aborted) throw signal.reason ?? new Error("Render aborted before WebGL startup");
  const chrome = await findChromeExecutable();
  const moduleSource = await readFile(THREE_MODULE, "utf8");
  const coreSource = await readFile(THREE_CORE_MODULE, "utf8");
  const cameraSource = await readFile(new URL("./camera-rig.mjs",import.meta.url),"utf8");
  const server = createServer((request, response) => {
    if (request.url === "/") {
      response.writeHead(200, {"content-type": "text/html; charset=utf-8", "cache-control": "no-store"});
      response.end(WEBGL_HTML);
    } else if (request.url === "/three.module.js") {
      response.writeHead(200, {"content-type": "text/javascript; charset=utf-8", "cache-control": "no-store"});
      response.end(moduleSource);
    } else if (request.url === "/three.core.js") {
      response.writeHead(200, {"content-type": "text/javascript; charset=utf-8", "cache-control": "no-store"});
      response.end(coreSource);
    } else if (request.url === "/camera-rig.mjs") {
      response.writeHead(200, {"content-type":"text/javascript; charset=utf-8","cache-control":"no-store"});
      response.end(cameraSource);
    } else {
      response.writeHead(404).end();
    }
  });
  await new Promise((resolve, reject) => {
    server.once("error", reject);
    server.listen(0, "127.0.0.1", resolve);
  });
  let browser;
  try {
    const args = [
      "--enable-webgl", "--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader",
      "--disable-background-networking", "--disable-component-update", "--disable-default-apps",
    ];
    if (process.platform === "linux" && typeof process.getuid === "function" && process.getuid() === 0) args.push("--no-sandbox");
    browser = await puppeteer.launch({executablePath: chrome, headless: true, timeout: timeoutMs, args});
    if (signal?.aborted) throw signal.reason ?? new Error("Render aborted during WebGL startup");
    const page = await browser.newPage();
    page.setDefaultTimeout(timeoutMs);
    await page.setViewport({width: plan.width, height: plan.height, deviceScaleFactor: 1});
    await page.goto(`http://127.0.0.1:${server.address().port}/`, {waitUntil: "load", timeout: timeoutMs});
    const info = await page.evaluate(() => window.webglInfo);
    if (!info?.webgl2) throw new Error(`Chrome did not provide WebGL 2 (${info?.error ?? "context unavailable"})`);
    const renderPageFrame = (frame, scene) => page.evaluate((payload) => window.renderFrame(payload), {
      frame, scene: {id: scene.id, localFrame: scene.localFrame, durationInFrames: scene.durationInFrames, ...scene.props}, theme: plan.theme,
    });
    let queue = Promise.resolve();
    const renderFrame = (frame) => {
      const result = queue.then(async () => {
        if (signal?.aborted) throw signal.reason ?? new Error("Render aborted");
        const scene = sceneForFrame(plan, frame);
        if (scene?.kind !== "three-d") return sharp(Buffer.from(renderFrameSvg(plan, frame, {transitions:false}))).png({compressionLevel: 1, effort: 1}).toBuffer();
        await renderPageFrame(frame, scene);
        return page.screenshot({type: "png", captureBeyondViewport: false, timeout: timeoutMs});
      });
      queue = result.catch(() => {});
      return result;
    };
    renderFrame.backend = `three-webgl2/SwiftShader CPU (${info.renderer})`;
    renderFrame.close = async () => {
      try { await browser.close(); }
      finally { await new Promise((resolve, reject) => server.close((error) => error ? reject(error) : resolve())); }
    };
    return renderFrame;
  } catch (error) {
    await browser?.close().catch(() => {});
    await new Promise((resolve) => server.close(() => resolve()));
    throw new Error(`WebGL backend failed to initialize: ${error.message}`, {cause: error});
  }
}

const WEBGL_HTML = `<!doctype html><html><head><meta charset="utf-8"><style>html,body{margin:0;width:100%;height:100%;overflow:hidden;background:#10172c}canvas{display:block}</style></head><body><canvas id="frame"></canvas><script type="module">
import * as THREE from '/three.module.js';
import {sampleCameraRig} from '/camera-rig.mjs';
const canvas=document.querySelector('#frame');
const renderer=new THREE.WebGLRenderer({canvas,antialias:true,alpha:false,powerPreference:'high-performance'});
renderer.setPixelRatio(1);renderer.setSize(innerWidth,innerHeight,false);renderer.outputColorSpace=THREE.SRGBColorSpace;renderer.toneMapping=THREE.ACESFilmicToneMapping;renderer.toneMappingExposure=1.05;renderer.shadowMap.enabled=true;renderer.shadowMap.type=THREE.PCFSoftShadowMap;
const scene=new THREE.Scene();scene.background=new THREE.Color('#10172c');
const camera=new THREE.PerspectiveCamera(34,innerWidth/innerHeight,.1,100);
scene.add(new THREE.HemisphereLight(0xdceaff,0x172039,1.15));
const key=new THREE.DirectionalLight(0xfff0d9,3.2);key.position.set(-4,7,5);key.castShadow=true;key.shadow.mapSize.set(512,512);key.shadow.camera.near=.5;key.shadow.camera.far=20;scene.add(key);
const fill=new THREE.DirectionalLight(0x5b9dcc,1.25);fill.position.set(5,2,3);scene.add(fill);
const rim=new THREE.DirectionalLight(0x9b7cff,1.7);rim.position.set(2,5,-5);scene.add(rim);
const floor=new THREE.Mesh(new THREE.PlaneGeometry(200,200),new THREE.MeshStandardMaterial({color:0x151e33,roughness:.88,metalness:.12}));floor.rotation.x=-Math.PI/2;floor.position.y=-1.93;floor.receiveShadow=true;scene.add(floor);
const group=new THREE.Group();scene.add(group);
const palette={cyan:{color:0x54cde4,metalness:.62,roughness:.24},gold:{color:0xe9ad49,metalness:.72,roughness:.2},violet:{color:0x9c78ee,metalness:.36,roughness:.3}};
function standard(name,extra={}){return new THREE.MeshStandardMaterial({color:palette[name].color,metalness:palette[name].metalness,roughness:palette[name].roughness,...extra})}
function box(geometry,material,x,y,z){const mesh=new THREE.Mesh(geometry,material);mesh.position.set(x,y,z);mesh.castShadow=true;mesh.receiveShadow=true;group.add(mesh);return mesh}
function makeLabel(title,color){const c=document.createElement('canvas');c.width=512;c.height=128;const x=c.getContext('2d');x.fillStyle='#eaf4ff';x.fillRect(0,0,c.width,c.height);x.fillStyle='#16213a';x.font='700 48px Arial';x.textAlign='center';x.textBaseline='middle';x.fillText(title.slice(0,24),256,64,470);const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;return new THREE.MeshBasicMaterial({map:t,side:THREE.DoubleSide,toneMapped:false})}
function addProduct(shape,material,title){
 const body=standard(material,{clearcoat:.65,clearcoatRoughness:.2});const dark=new THREE.MeshStandardMaterial({color:0x15203a,metalness:.38,roughness:.34});const accent=standard(material,{metalness:.82,roughness:.16});
 if(shape==='cube'){
  box(new THREE.BoxGeometry(1.8,2.45,.72),body,0,0,0);
  box(new THREE.BoxGeometry(1.58,1.98,.045),dark,0,-.08,.384);
  const ring=new THREE.Mesh(new THREE.TorusGeometry(.48,.055,12,64),accent);ring.position.set(0,.17,.43);ring.castShadow=true;group.add(ring);
  const inner=new THREE.Mesh(new THREE.TorusGeometry(.28,.028,10,48),body);inner.position.set(0,.17,.437);group.add(inner);
  box(new THREE.BoxGeometry(.36,.06,.04),accent,0,-.72,.42);
  const top=new THREE.Mesh(new THREE.CylinderGeometry(.22,.22,.13,48),accent);top.position.y=1.28;top.castShadow=true;group.add(top);
  const label=new THREE.Mesh(new THREE.PlaneGeometry(1.05,.3),makeLabel(title));label.position.set(0,-.85,.42);group.add(label);
 }else if(shape==='octahedron'){
  const points=[new THREE.Vector2(0,-1.2),new THREE.Vector2(.66,-1.12),new THREE.Vector2(.78,-.78),new THREE.Vector2(.48,-.42),new THREE.Vector2(.4,.48),new THREE.Vector2(.68,.78),new THREE.Vector2(.62,1.08),new THREE.Vector2(.29,1.18),new THREE.Vector2(0,1.18)];
  const vessel=new THREE.Mesh(new THREE.LatheGeometry(points,64),body);vessel.position.y=-.15;vessel.castShadow=true;vessel.receiveShadow=true;group.add(vessel);
  const neck=new THREE.Mesh(new THREE.CylinderGeometry(.3,.3,.26,48),accent);neck.position.y=1.08;neck.castShadow=true;group.add(neck);
  const cap=new THREE.Mesh(new THREE.CylinderGeometry(.37,.34,.65,48),standard(material,{metalness:.78,roughness:.18}));cap.position.y=1.52;cap.castShadow=true;group.add(cap);
  const label=new THREE.Mesh(new THREE.PlaneGeometry(.8,.4),makeLabel(title));label.position.set(0,-.12,.47);group.add(label);
 }else{
  const jar=new THREE.Mesh(new THREE.CylinderGeometry(.92,.84,1.42,64),body);jar.position.y=-.35;jar.castShadow=true;jar.receiveShadow=true;group.add(jar);
  for(const y of [-.94,-.86,.25,.34]){const band=new THREE.Mesh(new THREE.TorusGeometry(.84,.035,10,64),accent);band.position.y=y;band.castShadow=true;group.add(band)}
  const lid=new THREE.Mesh(new THREE.CylinderGeometry(.94,.94,.54,64),accent);lid.position.y=.68;lid.castShadow=true;group.add(lid);
  const top=new THREE.Mesh(new THREE.CylinderGeometry(.67,.67,.045,64),dark);top.position.y=.98;group.add(top);
  const label=new THREE.Mesh(new THREE.PlaneGeometry(1.25,.36),makeLabel(title));label.position.set(0,-.35,.86);group.add(label);
 }
}
const floorHeight=-1.93;
window.webglInfo={webgl2:renderer.capabilities.isWebGL2,renderer:renderer.getContext().getParameter(renderer.getContext().RENDERER)};
let activeScene=null;
window.renderFrame=({frame,scene:data,theme})=>{
 if(activeScene!==data.id){for(const object of [...group.children]){group.remove(object);object.traverse?.(part=>{part.geometry?.dispose();const materials=Array.isArray(part.material)?part.material:[part.material];for(const material of materials){material?.map?.dispose();material?.dispose()}})}addProduct(data.shape,data.material,data.title);activeScene=data.id}
 const lightTheme=theme==='light';scene.background=new THREE.Color(lightTheme?'#eef4ff':'#10172c');floor.material.color.set(lightTheme?0xd8e3f2:0x151e33);
 const p=data.durationInFrames<=1?0:data.localFrame/(data.durationInFrames-1);
 if(data.cameraRig){
  const pose=sampleCameraRig(data.cameraRig,p);
  group.rotation.set(0,pose.objectYaw,0);
  camera.position.set(...pose.position);camera.fov=pose.fov;camera.lookAt(...pose.target);
 }else{
  const phase=p*data.turns*Math.PI*2;
  group.rotation.set(.035*Math.sin(phase*.5),.24+phase*(data.camera==='orbit'?.08:1),0);
  if(data.camera==='orbit'){const angle=.25+phase;camera.position.set(Math.sin(angle)*8.4,1.85+Math.sin(phase*.5)*.3,Math.cos(angle)*8.4)}else{const angle=-.46+p*.92;camera.position.set(Math.sin(angle)*8.0,1.8+Math.sin(phase*.22)*.1,Math.cos(angle)*8.0)}
  camera.fov=34;camera.lookAt(0,-.08,0);
 }
 camera.updateProjectionMatrix();renderer.render(scene,camera);
};
</script></body></html>`;
