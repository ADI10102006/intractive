import * as THREE from 'three';
import * as CANNON from 'cannon-es';

// ==========================================
// 1. START SCREEN LOGIC
// ==========================================
let gameStarted = false;
document.getElementById('start-screen').addEventListener('click', (e) => {
    e.target.closest('#start-screen').style.opacity = '0';
    setTimeout(() => { e.target.closest('#start-screen').style.display = 'none'; }, 500);
    gameStarted = true;
});

// ==========================================
// 2. SCENE, SKY & SUN
// ==========================================
const scene = new THREE.Scene();
const skyColor = '#4DA8DA'; // Vibrant beach sky
scene.background = new THREE.Color(skyColor);
scene.fog = new THREE.FogExp2(skyColor, 0.006); // Lighter fog so we can see far away

const camera = new THREE.PerspectiveCamera(60, window.innerWidth / window.innerHeight, 0.1, 1000);

const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
document.body.appendChild(renderer.domElement);

// VISIBLE SUN SPHERE
const sunGeo = new THREE.SphereGeometry(12, 32, 32);
const sunMat = new THREE.MeshBasicMaterial({ color: '#FFF5D7' }); // BasicMaterial ignores shadows, so it always looks bright!
const sunMesh = new THREE.Mesh(sunGeo, sunMat);
sunMesh.position.set(80, 60, -80); // Placed high up in the sky
scene.add(sunMesh);

// Sunlight coming from the exact position of our Sun Sphere
const sunLight = new THREE.DirectionalLight('#FFF5D7', 1.8);
sunLight.position.copy(sunMesh.position); // Match the light to the sphere
sunLight.castShadow = true;
sunLight.shadow.mapSize.width = 2048;
sunLight.shadow.mapSize.height = 2048;
sunLight.shadow.camera.near = 0.5;
sunLight.shadow.camera.far = 250;
const d = 60;
sunLight.shadow.camera.left = -d; sunLight.shadow.camera.right = d;
sunLight.shadow.camera.top = d; sunLight.shadow.camera.bottom = -d;
scene.add(sunLight);

scene.add(new THREE.AmbientLight('#ffffff', 0.5));

// ==========================================
// 3. ARCADE PHYSICS WORLD & BEACH SAND
// ==========================================
const world = new CANNON.World({ gravity: new CANNON.Vec3(0, -9.81, 0) });
const defaultMat = new CANNON.Material();
world.addContactMaterial(new CANNON.ContactMaterial(defaultMat, defaultMat, {
    friction: 0.0, // Zero friction so the car never gets stuck
    restitution: 0.2
}));

// Ground Physics
const groundBody = new CANNON.Body({ type: CANNON.Body.STATIC, shape: new CANNON.Plane(), material: defaultMat });
groundBody.quaternion.setFromEuler(-Math.PI / 2, 0, 0);
world.addBody(groundBody);

// Visual Beach Sand
const groundMesh = new THREE.Mesh(
    new THREE.PlaneGeometry(600, 600), // Huge beach
    new THREE.MeshStandardMaterial({ color: '#EAD2A8', roughness: 1.0 }) // Warm sand color
);
groundMesh.rotation.x = -Math.PI / 2;
groundMesh.receiveShadow = true;
scene.add(groundMesh);

// ==========================================
// 4. TROPICAL PALM TREES
// ==========================================
function createPalmTree(x, z) {
    const treeGroup = new THREE.Group();

    // Tall, thin trunk
    const trunk = new THREE.Mesh(
        new THREE.CylinderGeometry(0.25, 0.4, 4, 8),
        new THREE.MeshStandardMaterial({ color: '#8B5A2B', roughness: 1 })
    );
    trunk.position.y = 2;
    trunk.rotation.z = (Math.random() - 0.5) * 0.2; // Give it a slight tropical lean
    trunk.castShadow = true;
    treeGroup.add(trunk);

    // Palm Leaves (Fanned out)
    const leafMat = new THREE.MeshStandardMaterial({ color: '#4CAF50', roughness: 0.8 });
    for(let i = 0; i < 5; i++) {
        const leaf = new THREE.Mesh(new THREE.ConeGeometry(0.8, 3.5, 4), leafMat);
        leaf.position.y = 4;
        leaf.rotation.x = Math.PI / 2.2; // Bend the leaves outward
        leaf.rotation.z = (i / 5) * Math.PI * 2; // Fan them in a circle
        leaf.castShadow = true;
        treeGroup.add(leaf);
    }

    treeGroup.position.set(x, 0, z);
    scene.add(treeGroup);

    // Physics Barrier
    const treeBody = new CANNON.Body({
        type: CANNON.Body.STATIC,
        shape: new CANNON.Cylinder(0.4, 0.4, 4, 8),
        position: new CANNON.Vec3(x, 2, z)
    });
    world.addBody(treeBody);
}

// Scatter palm trees
for(let i=0; i<60; i++) {
    const x = (Math.random() - 0.5) * 200;
    const z = (Math.random() - 0.5) * 200;
    if (Math.abs(x) > 12 || Math.abs(z) > 12) createPalmTree(x, z);
}

// ==========================================
// 5. THE CAR & WHEELS
// ==========================================
const carWidth = 1.8, carHeight = 0.8, carLength = 3.2;

const carBody = new CANNON.Body({
    mass: 1000,
    shape: new CANNON.Box(new CANNON.Vec3(carWidth/2, carHeight/2, carLength/2)),
    position: new CANNON.Vec3(0, 2, 0),
    material: defaultMat
});
carBody.linearDamping = 0.8; 
carBody.angularDamping = 0.9;
world.addBody(carBody);

const carGroup = new THREE.Group();
scene.add(carGroup);

// Bright Cyan Beach Buggy color
const chassisMesh = new THREE.Mesh(
    new THREE.BoxGeometry(carWidth, carHeight, carLength),
    new THREE.MeshStandardMaterial({ color: '#00E5FF', roughness: 0.2 }) 
);
chassisMesh.castShadow = true;
carGroup.add(chassisMesh);

const glassMesh = new THREE.Mesh(
    new THREE.BoxGeometry(1.6, 0.4, 1.0),
    new THREE.MeshStandardMaterial({ color: '#212121', roughness: 0.1 })
);
glassMesh.position.set(0, 0.4, 0.4);
carGroup.add(glassMesh);

const wheelGeo = new THREE.CylinderGeometry(0.45, 0.45, 0.4, 16);
const wheelMat = new THREE.MeshStandardMaterial({ color: '#111111', roughness: 0.9 });

function createWheel(x, z, isFront) {
    const wheelAnchor = new THREE.Group();
    wheelAnchor.position.set(x, -0.4, z);
    
    const wheelMesh = new THREE.Mesh(wheelGeo, wheelMat);
    wheelMesh.rotation.z = Math.PI / 2;
    wheelMesh.castShadow = true;
    
    wheelAnchor.add(wheelMesh);
    carGroup.add(wheelAnchor);
    return { anchor: wheelAnchor, mesh: wheelMesh, isFront };
}

const wheels = [
    createWheel(-1.0, 1.1, true),
    createWheel(1.0, 1.1, true),
    createWheel(-1.0, -1.1, false),
    createWheel(1.0, -1.1, false)
];

// Beach Props to Crash Into (Maybe some coolers or boxes!)
const boxes = [];
for (let i = 0; i < 20; i++) {
    const boxBody = new CANNON.Body({
        mass: 50,
        shape: new CANNON.Box(new CANNON.Vec3(0.6, 0.6, 0.6)),
        position: new CANNON.Vec3((Math.random()-0.5)*40, 5, (Math.random()-0.5)*40 + 15),
        material: defaultMat
    });
    world.addBody(boxBody);

    const boxMesh = new THREE.Mesh(
        new THREE.BoxGeometry(1.2, 1.2, 1.2),
        new THREE.MeshStandardMaterial({ color: '#FF3D00' }) // Bright Red boxes
    );
    boxMesh.castShadow = true;
    scene.add(boxMesh);
    boxes.push({ mesh: boxMesh, body: boxBody });
}

// ==========================================
// 6. CONTROLS & ANIMATION
// ==========================================
const keys = { w: false, a: false, s: false, d: false };
window.addEventListener('keydown', e => { if(keys.hasOwnProperty(e.key.toLowerCase())) keys[e.key.toLowerCase()] = true; });
window.addEventListener('keyup', e => { if(keys.hasOwnProperty(e.key.toLowerCase())) keys[e.key.toLowerCase()] = false; });

let currentSteer = 0;
const clock = new THREE.Clock();

function animate() {
    requestAnimationFrame(animate);
    const delta = Math.min(clock.getDelta(), 0.1);

    if (gameStarted) {
        const enginePower = 80000;
        const forceVec = new CANNON.Vec3(0, 0, 0);
        
        if (keys.w) forceVec.z = enginePower;
        if (keys.s) forceVec.z = -enginePower;
        carBody.applyLocalForce(forceVec, new CANNON.Vec3(0, 0, 0));

        const steeringPower = 8000;
        if (keys.a) carBody.torque.y = steeringPower;
        if (keys.d) carBody.torque.y = -steeringPower;

        const targetSteer = (keys.a ? 0.6 : 0) + (keys.d ? -0.6 : 0);
        currentSteer += (targetSteer - currentSteer) * 0.2;
    }

    world.step(1 / 60, delta, 3);

    carGroup.position.copy(carBody.position);
    carGroup.quaternion.copy(carBody.quaternion);

    boxes.forEach(b => {
        b.mesh.position.copy(b.body.position);
        b.mesh.quaternion.copy(b.body.quaternion);
    });

    const localVelocity = carBody.vectorToLocalFrame(carBody.velocity);
    wheels.forEach(w => {
        w.mesh.rotation.x += localVelocity.z * 0.1;
        if (w.isFront) w.anchor.rotation.y = currentSteer;
    });

    const camDist = 14;
    const camHeight = 8;
    const dir = new THREE.Vector3(0, 0, 1).applyQuaternion(carGroup.quaternion);
    const goalX = carGroup.position.x - dir.x * camDist;
    const goalZ = carGroup.position.z - dir.z * camDist;
    
    camera.position.x += (goalX - camera.position.x) * 0.1;
    camera.position.z += (goalZ - camera.position.z) * 0.1;
    camera.position.y += ((carGroup.position.y + camHeight) - camera.position.y) * 0.1;
    camera.lookAt(carGroup.position);

    renderer.render(scene, camera);
}

animate();

window.addEventListener('resize', () => {
    camera.aspect = window.innerWidth / window.innerHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(window.innerWidth, window.innerHeight);
});