import * as THREE from 'https://cdn.jsdelivr.net/npm/three@0.160/build/three.module.js';
import * as CANNON from 'https://cdn.jsdelivr.net/npm/cannon-es@0.20.0/dist/cannon-es.js';
import { OrbitControls } from 'https://cdn.jsdelivr.net/npm/three@0.160/examples/jsm/controls/OrbitControls.js';

// Loading
const loadingScreen = document.getElementById("loading");
window.addEventListener("load", () => {
  setTimeout(() => loadingScreen.style.display = "none", 500);
});

// Renderer / Scene
const canvas = document.getElementById("game");
const renderer = new THREE.WebGLRenderer({ canvas, antialias:true });
renderer.setSize(window.innerWidth, window.innerHeight);

const scene = new THREE.Scene();
scene.background = new THREE.Color(0x0a0a0a);

const camera = new THREE.PerspectiveCamera(60, window.innerWidth/window.innerHeight, 0.1, 1000);
camera.position.set(0,20,25);

const controls = new OrbitControls(camera, renderer.domElement);
controls.enableDamping = true;

// Light
const light = new THREE.DirectionalLight(0xffffff,1.2);
light.position.set(10,20,10);
scene.add(light);

// Physics
const world = new CANNON.World();
world.gravity.set(0,-9.82,0);

const balls = [];
const R = 0.5;

// Audio
function playSound(audio) { const clone = audio.cloneNode(); clone.play(); }
const hitSound = new Audio("./sound/hit.mp3");
const pocketSound = new Audio("./sound/pocket.mp3");

// Balls
function createBall(x,z,color){
  const mesh = new THREE.Mesh(new THREE.SphereGeometry(R,32,32),
                              new THREE.MeshStandardMaterial({color}));
  scene.add(mesh);

  const body = new CANNON.Body({
    mass:1,
    shape:new CANNON.Sphere(R),
    position:new CANNON.Vec3(x,1,z),
    angularDamping:0.2,
    linearDamping:0.2
  });
  world.addBody(body);
  balls.push({mesh,body});
}

createBall(-8,0,0xffffff); // cue ball
for(let i=0;i<5;i++){
  for(let j=0;j<=i;j++){
    createBall(6+i*1.1,(j-i/2)*1.1,0xff0000);
  }
}

// Table
const table = new THREE.Mesh(
  new THREE.BoxGeometry(24,1,12),
  new THREE.MeshStandardMaterial({color:0x006600})
);
scene.add(table);

const ground = new CANNON.Body({mass:0, shape:new CANNON.Box(new CANNON.Vec3(12,0.5,6))});
world.addBody(ground);

// Input
let aimDir = new THREE.Vector3(1,0,0);
renderer.domElement.addEventListener("pointermove",(e)=>{
  aimDir.set((e.clientX/window.innerWidth)*2-1,0,-1).normalize();
});

document.getElementById("shoot").onclick = ()=>{
  const power = document.getElementById("power").value;
  const cue = balls[0].body;
  cue.applyImpulse(new CANNON.Vec3(aimDir.x*power,0,aimDir.z*power), cue.position);
  playSound(hitSound);
  setTimeout(cpuTurn,500);
};

// CPU Turn
function cpuTurn(){
  const cue = balls[0].body;
  const redBalls = balls.slice(1).filter(b=>b.body.position.y>0);
  if(redBalls.length===0) return;
  const target = redBalls[Math.floor(Math.random()*redBalls.length)].body;
  const dir = target.position.vsub(cue.position);
  dir.y=0; dir.normalize(); dir.scale(6,dir);
  cue.applyImpulse(dir,cue.position);
  playSound(hitSound);
}

// Ranking API
async function submitScore(player,score){
  await fetch("/api/ranking",{
    method:"POST",
    headers:{"Content-Type":"application/json"},
    body:JSON.stringify({player,score})
  });
}

async function getLeaderboard(){
  const res = await fetch("/api/ranking");
  const data = await res.json();
  document.getElementById("rankingDisplay").innerText = JSON.stringify(data.leaderboard,null,2);
}

document.getElementById("rankingBtn").onclick = getLeaderboard;

// Game End
function checkGameEnd(){
  const redBallsLeft = balls.slice(1).filter(b=>b.body.position.y>0);
  if(redBallsLeft.length===0){
    submitScore("player",1);
    alert("あなたの勝ち！ランキングに反映されました");
  }
}

// Animate
function animate(){
  requestAnimationFrame(animate);
  world.step(1/60);
  balls.forEach(b=>b.mesh.position.copy(b.body.position));
  checkGameEnd();
  controls.update();
  renderer.render(scene,camera);
}
animate();

window.addEventListener("resize",()=>{
  camera.aspect=window.innerWidth/window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth,window.innerHeight);
});
// ===== Local Ranking System =====
function getStoredLeaderboard() {
  const data = localStorage.getItem("leaderboard");
  return data ? JSON.parse(data) : [];
}

function saveLeaderboard(data) {
  localStorage.setItem("leaderboard", JSON.stringify(data));
}

function submitScore(player, score) {
  let leaderboard = getStoredLeaderboard();

  leaderboard.push({ player, score });
  leaderboard.sort((a, b) => b.score - a.score);

  if (leaderboard.length > 10) leaderboard.pop();

  saveLeaderboard(leaderboard);
}

function getLeaderboard() {
  const leaderboard = getStoredLeaderboard();
  document.getElementById("rankingDisplay").innerText =
    JSON.stringify(leaderboard, null, 2);
}

document.getElementById("rankingBtn").onclick = getLeaderboard;