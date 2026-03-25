// ==========================================
// NEON VOID RUNNER - CORE GAME ENGINE
// ==========================================

// DOM Elements
const container = document.getElementById('game-container');
const menuScreen = document.getElementById('menu-screen');
const hud = document.getElementById('hud');
const scoreEl = document.getElementById('score');
const speedEl = document.getElementById('speed-multiplier');
const startBtn = document.getElementById('start-btn');
const menuTitle = document.getElementById('menu-title');

// Three.js Core Variables
let scene, camera, renderer, clock;

// Game Objects
let player;
let gridHelper;
let obstacles = [];
const obstacleMaterial = new THREE.MeshStandardMaterial({ 
    color: 0xff00ff, 
    emissive: 0xaa00aa,
    emissiveIntensity: 0.5,
    roughness: 0.2 
});

// Game State
let isPlaying = false;
let score = 0;
let baseSpeed = 40; // Units per second
let speedMultiplier = 1.0;
let playerTargetX = 0; // For smooth lane changing
const laneWidth = 4;
const maxBoundary = 12; // How far left/right the player can go

// Initialize the 3D Engine
function init() {
    // 1. Scene Setup
    scene = new THREE.Scene();
    scene.fog = new THREE.FogExp2(0x050510, 0.015); // Synthwave depth fade

    // 2. Camera Setup
    camera = new THREE.PerspectiveCamera(75, window.innerWidth / window.innerHeight, 0.1, 1000);
    camera.position.set(0, 5, 10);
    camera.lookAt(0, 0, -10);

    // 3. Renderer Setup
    renderer = new THREE.WebGLRenderer({ antialias: true });
    renderer.setSize(window.innerWidth, window.innerHeight);
    renderer.setPixelRatio(window.devicePixelRatio);
    container.appendChild(renderer.domElement);

    // 4. Lighting
    const ambientLight = new THREE.AmbientLight(0xffffff, 0.3);
    scene.add(ambientLight);
    
    const dirLight = new THREE.DirectionalLight(0x00ffff, 1);
    dirLight.position.set(10, 20, 10);
    scene.add(dirLight);

    // 5. Build Environment
    createPlayer();
    createEnvironment();

    // 6. Time and Events
    clock = new THREE.Clock();
    window.addEventListener('resize', onWindowResize);
    document.addEventListener('keydown', handleInput);
    startBtn.addEventListener('click', startGame);

    // Start render loop (idle state)
    renderer.setAnimationLoop(gameLoop);
}

// Create the Player Ship (Neon Cube)
function createPlayer() {
    const geo = new THREE.BoxGeometry(2, 1, 2);
    const mat = new THREE.MeshStandardMaterial({ 
        color: 0x00ffff, 
        emissive: 0x008888,
        emissiveIntensity: 0.8
    });
    player = new THREE.Mesh(geo, mat);
    player.position.set(0, 0.5, 0);
    scene.add(player);
}

// Create the infinite neon grid
function createEnvironment() {
    gridHelper = new THREE.GridHelper(200, 50, 0xff00ff, 0x00ffff);
    gridHelper.position.y = 0;
    scene.add(gridHelper);
}

// Procedural Obstacle Generation
function spawnObstacle() {
    if (!isPlaying) return;

    const geo = new THREE.BoxGeometry(laneWidth - 0.5, 2, 2);
    const mesh = new THREE.Mesh(geo, obstacleMaterial);
    
    // Randomize lane position (-12 to +12)
    const randomLane = Math.floor((Math.random() * 7) - 3) * laneWidth; 
    
    // Spawn far in the distance
    mesh.position.set(randomLane, 1, -150);
    
    scene.add(mesh);
    obstacles.push(mesh);

    // Schedule next spawn based on current speed
    const spawnRate = Math.max(200, 1000 - (speedMultiplier * 200));
    setTimeout(spawnObstacle, spawnRate);
}

// Input Handling
function handleInput(event) {
    if (!isPlaying) return;
    
    if (event.code === 'ArrowLeft' || event.code === 'KeyA') {
        playerTargetX = Math.max(playerTargetX - laneWidth, -maxBoundary);
    } else if (event.code === 'ArrowRight' || event.code === 'KeyD') {
        playerTargetX = Math.min(playerTargetX + laneWidth, maxBoundary);
    }
}

// Start / Reset Game
function startGame() {
    // Reset State
    isPlaying = true;
    score = 0;
    speedMultiplier = 1.0;
    playerTargetX = 0;
    player.position.x = 0;
    
    // Update UI
    menuScreen.classList.add('hidden');
    hud.classList.remove('hidden');
    scoreEl.innerText = score;
    speedEl.innerText = speedMultiplier.toFixed(1);

    // Clear old obstacles
    obstacles.forEach(obs => scene.remove(obs));
    obstacles = [];

    // Reset Clock and Start Spawning
    clock.getDelta(); 
    spawnObstacle();
}

// Game Over Logic
function gameOver() {
    isPlaying = false;
    menuScreen.classList.remove('hidden');
    hud.classList.add('hidden');
    menuTitle.innerText = "SYSTEM FAILURE";
    startBtn.innerText = "REBOOT";
    menuTitle.style.color = "#ff0000";
    menuTitle.style.textShadow = "0 0 20px #ff0000";
}

// Collision Detection (AABB)
function checkCollisions() {
    const playerBox = new THREE.Box3().setFromObject(player);
    
    for (let i = 0; i < obstacles.length; i++) {
        const obsBox = new THREE.Box3().setFromObject(obstacles[i]);
        
        // Shrink collision box slightly to make it fair
        obsBox.expandByScalar(-0.2); 
        
        if (playerBox.intersectsBox(obsBox)) {
            gameOver();
            return;
        }
    }
}

// Main Render & Physics Loop
function gameLoop() {
    const delta = clock.getDelta();

    if (isPlaying) {
        // 1. Smooth Player Movement (Lerp)
        player.position.x += (playerTargetX - player.position.x) * 10 * delta;

        // 2. Animate Grid to simulate speed
        const moveSpeed = baseSpeed * speedMultiplier * delta;
        gridHelper.position.z += moveSpeed;
        if (gridHelper.position.z > 4) { 
            gridHelper.position.z = 0; // Loop the grid
        }

        // 3. Move and Cleanup Obstacles
        for (let i = obstacles.length - 1; i >= 0; i--) {
            const obs = obstacles[i];
            obs.position.z += moveSpeed;

            // Remove obstacle if it passes the camera
            if (obs.position.z > 15) {
                scene.remove(obs);
                obstacles.splice(i, 1);
                
                // Increase Score and Speed
                score += 10;
                scoreEl.innerText = score;
                
                if (score % 100 === 0) {
                    speedMultiplier += 0.2;
                    speedEl.innerText = speedMultiplier.toFixed(1);
                }
            }
        }

        // 4. Check Physics
        checkCollisions();
    }

    // Render Scene
    renderer.render(scene, camera);
}

// Handle Browser Resizing
function onWindowResize() {
    camera.aspect = window.innerWidth / window.innerHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(window.innerWidth, window.innerHeight);
}

// Boot up the engine
init();
