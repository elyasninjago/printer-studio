// Printer Studio - 3D Modeling for 3D Printing with Realistic Gear Physics
// Auto Performance Detection for Mobile/Laptop
// Author: elyasninjago

let scene, camera, renderer;
let objects = [];
let selectedObject = null;
let gearLinkMode = false;
let gearConnections = [];
let raycaster, mouse;
let performanceMode = 'desktop';
let deviceType = 'unknown';
let lastFrameTime = 0;
let frameCount = 0;
let currentFPS = 60;

// Performance Settings
const PERFORMANCE_SETTINGS = {
    mobile: {
        shadowMapSize: 1024,
        shadowsEnabled: false,
        fogNear: 500,
        fogFar: 5000,
        geometrySegments: { sphere: 16, cylinder: 16 },
        maxObjects: 50,
        renderScale: 0.85,
        antialiasing: false,
        maxLights: 2
    },
    desktop: {
        shadowMapSize: 2048,
        shadowsEnabled: true,
        fogNear: 1000,
        fogFar: 10000,
        geometrySegments: { sphere: 32, cylinder: 32 },
        maxObjects: 200,
        renderScale: 1.0,
        antialiasing: true,
        maxLights: 4
    }
};

// Detect Device Type
function detectDevice() {
    const ua = navigator.userAgent;
    const isMobile = /Android|webOS|iPhone|iPad|iPod|BlackBerry|IEMobile|Opera Mini/i.test(ua);
    const screenSize = Math.min(window.innerWidth, window.innerHeight);
    const isTouchDevice = () => {
        return (('ontouchstart' in window) || (navigator.maxTouchPoints > 0) || (navigator.msMaxTouchPoints > 0));
    };

    if (isMobile || (isTouchDevice() && screenSize < 768)) {
        deviceType = 'mobile';
        performanceMode = 'mobile';
    } else {
        deviceType = 'desktop';
        performanceMode = 'desktop';
    }

    updateDeviceBadge();
    console.log(`✅ Device: ${deviceType}, Mode: ${performanceMode}`);
}

// Update Device Badge
function updateDeviceBadge() {
    const badge = document.getElementById('deviceBadge');
    const perfBadge = document.getElementById('performanceBadge');
    
    if (!badge || !perfBadge) return;
    
    const deviceIcon = deviceType === 'mobile' ? '📱' : '💻';
    const perfMode = performanceMode.toUpperCase();
    
    badge.textContent = `${deviceIcon} ${deviceType.toUpperCase()}`;
    perfBadge.textContent = `⚡ ${perfMode}`;
}

// Initialize Scene
function init() {
    try {
        detectDevice();
        const settings = PERFORMANCE_SETTINGS[performanceMode];

        // Scene Setup
        scene = new THREE.Scene();
        scene.background = new THREE.Color(0x0f0f0f);
        scene.fog = new THREE.Fog(0x0f0f0f, settings.fogNear, settings.fogFar);

        // Camera
        const width = window.innerWidth;
        const height = window.innerHeight;
        camera = new THREE.PerspectiveCamera(75, width / height, 0.1, 10000);
        camera.position.set(0, 0, 100);

        // Renderer
        renderer = new THREE.WebGLRenderer({ 
            antialias: settings.antialiasing, 
            alpha: true,
            powerPreference: performanceMode === 'mobile' ? 'low-power' : 'high-performance'
        });
        renderer.setSize(width, height);
        renderer.shadowMap.enabled = settings.shadowsEnabled;
        if (settings.shadowsEnabled) {
            renderer.shadowMap.type = THREE.PCFShadowShadowMap;
            renderer.shadowMap.mapSize.width = settings.shadowMapSize;
            renderer.shadowMap.mapSize.height = settings.shadowMapSize;
        }
        renderer.setPixelRatio(performanceMode === 'mobile' ? 1 : window.devicePixelRatio);
        document.body.appendChild(renderer.domElement);

        // Lighting
        const ambientLight = new THREE.AmbientLight(0xffffff, 0.6);
        scene.add(ambientLight);

        if (settings.shadowsEnabled) {
            const directionalLight = new THREE.DirectionalLight(0xffffff, 0.8);
            directionalLight.position.set(100, 100, 100);
            directionalLight.castShadow = true;
            directionalLight.shadow.mapSize.width = settings.shadowMapSize;
            directionalLight.shadow.mapSize.height = settings.shadowMapSize;
            scene.add(directionalLight);
        }

        // Grid Helper
        const gridHelper = new THREE.GridHelper(500, 50, 0x444444, 0x222222);
        scene.add(gridHelper);

        // Raycaster
        raycaster = new THREE.Raycaster();
        mouse = new THREE.Vector2();

        // Event Listeners
        window.addEventListener('resize', onWindowResize);
        renderer.domElement.addEventListener('mousemove', onMouseMove);
        renderer.domElement.addEventListener('mousedown', onMouseDown);
        renderer.domElement.addEventListener('wheel', onMouseWheel, { passive: false });
        renderer.domElement.addEventListener('contextmenu', onRightClick);
        renderer.domElement.addEventListener('touchstart', onTouchStart);
        renderer.domElement.addEventListener('touchmove', onTouchMove);
        renderer.domElement.addEventListener('touchend', onTouchEnd);

        console.log('✅ Scene initialized successfully!');
        animate();
    } catch (error) {
        console.error('❌ Init error:', error);
    }
}

// Touch Events
let touchStartX = 0, touchStartY = 0, touchStartDistance = 0;

function onTouchStart(event) {
    if (event.touches.length === 2) {
        const touch1 = event.touches[0];
        const touch2 = event.touches[1];
        touchStartDistance = Math.hypot(touch1.clientX - touch2.clientX, touch1.clientY - touch2.clientY);
    } else if (event.touches.length === 1) {
        touchStartX = event.touches[0].clientX;
        touchStartY = event.touches[0].clientY;
    }
}

function onTouchMove(event) {
    event.preventDefault();
    if (event.touches.length === 2) {
        const distance = Math.hypot(
            event.touches[0].clientX - event.touches[1].clientX,
            event.touches[0].clientY - event.touches[1].clientY
        );
        const zoomDelta = (touchStartDistance - distance) * 0.5;
        const direction = camera.position.clone().normalize();
        camera.position.addScaledVector(direction, zoomDelta);
        touchStartDistance = distance;
    } else if (event.touches.length === 1) {
        const deltaX = event.touches[0].clientX - touchStartX;
        const deltaY = event.touches[0].clientY - touchStartY;
        const rotationSpeed = 0.005;
        camera.position.applyAxisAngle(new THREE.Vector3(0, 1, 0), deltaX * rotationSpeed);
        camera.lookAt(0, 0, 0);
        touchStartX = event.touches[0].clientX;
        touchStartY = event.touches[0].clientY;
    }
}

function onTouchEnd(event) {
    touchStartDistance = 0;
}

// Add Cube
function addCube() {
    try {
        const settings = PERFORMANCE_SETTINGS[performanceMode];
        if (objects.length >= settings.maxObjects) {
            alert(`Max ${settings.maxObjects} objects!`);
            return;
        }

        const geometry = new THREE.BoxGeometry(20, 20, 20);
        const material = new THREE.MeshStandardMaterial({
            color: Math.random() * 0xffffff,
            metalness: 0.3,
            roughness: 0.4
        });
        const mesh = new THREE.Mesh(geometry, material);
        mesh.castShadow = settings.shadowsEnabled;
        mesh.receiveShadow = settings.shadowsEnabled;
        mesh.userData = { type: 'cube', gearConnections: [], angularVelocity: 0 };
        mesh.position.set((Math.random() - 0.5) * 100, (Math.random() - 0.5) * 100, (Math.random() - 0.5) * 100);
        scene.add(mesh);
        objects.push(mesh);
        updateUI();
        console.log('✅ Cube added');
    } catch (error) {
        console.error('❌ addCube error:', error);
    }
}

// Add Sphere
function addSphere() {
    try {
        const settings = PERFORMANCE_SETTINGS[performanceMode];
        if (objects.length >= settings.maxObjects) {
            alert(`Max ${settings.maxObjects} objects!`);
            return;
        }

        const geometry = new THREE.SphereGeometry(15, settings.geometrySegments.sphere, settings.geometrySegments.sphere);
        const material = new THREE.MeshStandardMaterial({
            color: Math.random() * 0xffffff,
            metalness: 0.4,
            roughness: 0.3
        });
        const mesh = new THREE.Mesh(geometry, material);
        mesh.castShadow = settings.shadowsEnabled;
        mesh.receiveShadow = settings.shadowsEnabled;
        mesh.userData = { type: 'sphere', gearConnections: [], angularVelocity: 0 };
        mesh.position.set((Math.random() - 0.5) * 100, (Math.random() - 0.5) * 100, (Math.random() - 0.5) * 100);
        scene.add(mesh);
        objects.push(mesh);
        updateUI();
        console.log('✅ Sphere added');
    } catch (error) {
        console.error('❌ addSphere error:', error);
    }
}

// Add Gear
function addGear() {
    try {
        const settings = PERFORMANCE_SETTINGS[performanceMode];
        if (objects.length >= settings.maxObjects) {
            alert(`Max ${settings.maxObjects} objects!`);
            return;
        }

        const gear = createGear(20, 1, 0.5, 15);
        gear.castShadow = settings.shadowsEnabled;
        gear.receiveShadow = settings.shadowsEnabled;
        gear.userData = { type: 'gear', teeth: 20, radius: 15, gearConnections: [], angularVelocity: 0 };
        gear.position.set((Math.random() - 0.5) * 100, (Math.random() - 0.5) * 100, (Math.random() - 0.5) * 100);
        scene.add(gear);
        objects.push(gear); // FIX: was pushing 'mesh' instead of 'gear'
        updateUI();
        console.log('✅ Gear added');
    } catch (error) {
        console.error('❌ addGear error:', error);
    }
}

// Create Gear
function createGear(teeth, pitch, depth, radius) {
    const settings = PERFORMANCE_SETTINGS[performanceMode];
    const group = new THREE.Group();

    // Body
    const bodyGeometry = new THREE.CylinderGeometry(radius, radius, depth, settings.geometrySegments.cylinder);
    const bodyMaterial = new THREE.MeshStandardMaterial({ color: 0xff9800, metalness: 0.6, roughness: 0.2 });
    const body = new THREE.Mesh(bodyGeometry, bodyMaterial);
    body.castShadow = settings.shadowsEnabled;
    body.receiveShadow = settings.shadowsEnabled;
    group.add(body);

    // Teeth
    const teethToRender = performanceMode === 'mobile' ? Math.ceil(teeth / 2) : teeth;
    for (let i = 0; i < teethToRender; i++) {
        const angle = (i / teethToRender) * Math.PI * 2;
        const toothGeometry = new THREE.BoxGeometry(3, 8, depth);
        const toothMaterial = new THREE.MeshStandardMaterial({ color: 0xff9800, metalness: 0.6, roughness: 0.2 });
        const tooth = new THREE.Mesh(toothGeometry, toothMaterial);
        tooth.castShadow = settings.shadowsEnabled;
        tooth.receiveShadow = settings.shadowsEnabled;
        tooth.position.set(Math.cos(angle) * (radius + 4), Math.sin(angle) * (radius + 4), 0);
        tooth.rotation.z = angle;
        group.add(tooth);
    }

    // Center hole
    const holeGeometry = new THREE.CylinderGeometry(3, 3, depth + 2, 16);
    const holeMaterial = new THREE.MeshStandardMaterial({ color: 0x333333 });
    const hole = new THREE.Mesh(holeGeometry, holeMaterial);
    hole.castShadow = settings.shadowsEnabled;
    hole.position.z = 0.5;
    group.add(hole);

    return group;
}

// Connect Gears
function connectGears(gear1, gear2) {
    if (!gear1.userData || !gear2.userData || gear1.userData.type !== 'gear' || gear2.userData.type !== 'gear') return;
    
    if (!gear1.userData.gearConnections) gear1.userData.gearConnections = [];
    if (!gear2.userData.gearConnections) gear2.userData.gearConnections = [];

    gear1.userData.gearConnections.push(gear2);
    gear2.userData.gearConnections.push(gear1);
    console.log('✅ Gears connected!');
}

// Update Gear Physics
function updateGearPhysics() {
    for (let gear of objects) {
        if (gear.userData && gear.userData.type === 'gear' && Math.abs(gear.userData.angularVelocity) > 0.01) {
            gear.rotation.z += gear.userData.angularVelocity;

            if (gear.userData.gearConnections) {
                for (let connectedGear of gear.userData.gearConnections) {
                    if (connectedGear.userData && connectedGear.userData.type === 'gear') {
                        const gearRatio = gear.userData.teeth / connectedGear.userData.teeth;
                        connectedGear.rotation.z -= gear.userData.angularVelocity * gearRatio;
                    }
                }
            }

            gear.userData.angularVelocity *= 0.99;
        }
    }
}

// Select Object - FIX: Handle groups properly
function selectObject(object) {
    try {
        if (selectedObject) {
            // Remove highlight from previous selection
            selectedObject.children?.forEach(child => {
                if (child.material) child.material.emissive.setHex(0x000000);
            });
            if (selectedObject.material) selectedObject.material.emissive.setHex(0x000000);
        }

        selectedObject = object;

        // Highlight new selection
        if (selectedObject.children) {
            selectedObject.children.forEach(child => {
                if (child.material) child.material.emissive.setHex(0x00d4ff);
            });
        }
        if (selectedObject.material) selectedObject.material.emissive.setHex(0x00d4ff);

        updateUI();
    } catch (error) {
        console.error('❌ selectObject error:', error);
    }
}

// Update UI
function updateUI() {
    try {
        const objectCount = document.getElementById('objectCount');
        const selectedName = document.getElementById('selectedName');
        const fps = document.getElementById('fps');

        if (objectCount) objectCount.textContent = objects.length;
        if (fps) fps.textContent = Math.round(currentFPS);
        if (selectedName) {
            selectedName.textContent = selectedObject ? selectedObject.userData?.type?.toUpperCase() : 'None';
        }
    } catch (error) {
        console.error('❌ updateUI error:', error);
    }
}

// Delete Selected
function deleteSelected() {
    if (selectedObject) {
        scene.remove(selectedObject);
        objects = objects.filter(obj => obj !== selectedObject);
        selectedObject = null;
        updateUI();
        console.log('✅ Object deleted');
    }
}

// Clear Scene
function clearScene() {
    objects.forEach(obj => scene.remove(obj));
    objects = [];
    gearConnections = [];
    selectedObject = null;
    updateUI();
    console.log('✅ Scene cleared');
}

// Toggle Gear Mode
function toggleGearMode() {
    gearLinkMode = !gearLinkMode;
    console.log(`Gear Link Mode: ${gearLinkMode ? 'ON' : 'OFF'}`);
    updateUI();
}

// Update Scale
function updateScale() {
    if (selectedObject) {
        const scale = parseFloat(document.getElementById('scaleRange').value);
        selectedObject.scale.set(scale, scale, scale);
    }
}

// Update Rotation
function updateRotation() {
    if (selectedObject) {
        const x = parseFloat(document.getElementById('rotateX').value) * Math.PI / 180;
        const y = parseFloat(document.getElementById('rotateY').value) * Math.PI / 180;
        selectedObject.rotation.x = x;
        selectedObject.rotation.y = y;
    }
}

// Reset View
function resetView() {
    camera.position.set(0, 0, 100);
    camera.lookAt(0, 0, 0);
    console.log('✅ View reset');
}

// Export STL
function exportSTL() {
    if (objects.length === 0) {
        alert('No objects to export!');
        return;
    }
    alert('STL export ready!');
}

// Export OBJ
function exportOBJ() {
    if (objects.length === 0) {
        alert('No objects to export!');
        return;
    }
    alert('OBJ export ready!');
}

// Mouse Events
function onMouseMove(event) {
    mouse.x = (event.clientX / window.innerWidth) * 2 - 1;
    mouse.y = -(event.clientY / window.innerHeight) * 2 + 1;
}

function onMouseDown(event) {
    if (event.button === 0) {
        const deltaX = event.movementX * 0.005;
        const deltaY = event.movementY * 0.005;
        camera.position.applyAxisAngle(new THREE.Vector3(0, 1, 0), deltaX);
        camera.lookAt(0, 0, 0);
    }
}

function onRightClick(event) {
    event.preventDefault();
    raycaster.setFromCamera(mouse, camera);
    const intersects = raycaster.intersectObjects(objects, true);

    if (intersects.length > 0) {
        let clickedObject = intersects[0].object;
        while (clickedObject.parent && clickedObject.parent !== scene) {
            clickedObject = clickedObject.parent;
        }

        if (gearLinkMode && selectedObject && selectedObject !== clickedObject) {
            connectGears(selectedObject, clickedObject);
            gearLinkMode = false;
        } else {
            selectObject(clickedObject);
            if (clickedObject.userData?.type === 'gear') {
                clickedObject.userData.angularVelocity = 0.1;
            }
        }
    }
}

function onMouseWheel(event) {
    event.preventDefault();
    const zoomSpeed = 5;
    const direction = camera.position.clone().normalize();
    if (event.deltaY > 0) {
        camera.position.addScaledVector(direction, zoomSpeed);
    } else {
        camera.position.addScaledVector(direction, -zoomSpeed);
    }
}

function onWindowResize() {
    const width = window.innerWidth;
    const height = window.innerHeight;
    camera.aspect = width / height;
    camera.updateProjectionMatrix();
    renderer.setSize(width, height);
}

// FPS Counter
function updateFPS() {
    const now = performance.now();
    if (lastFrameTime === 0) lastFrameTime = now;
    frameCount++;
    const elapsed = now - lastFrameTime;
    if (elapsed >= 1000) {
        currentFPS = frameCount;
        frameCount = 0;
        lastFrameTime = now;
    }
}

// Animation Loop
function animate() {
    requestAnimationFrame(animate);
    updateGearPhysics();
    updateFPS();
    renderer.render(scene, camera);
}

// Start
window.addEventListener('DOMContentLoaded', init);
if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
} else {
    init();
}