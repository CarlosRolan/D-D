import * as THREE from 'three';

// Tarjeta de estadísticas propia: se muestra al hacer clic en un monstruo.
// El retrato se genera renderizando el propio modelo 3D del monstruo.

const card = document.getElementById('monsterCard');
const portraitImg = card.querySelector('.mc-portrait');
const nameEl = card.querySelector('.mc-name');
const descEl = card.querySelector('.mc-desc');
const statEls = {
    attack: card.querySelector('[data-stat="attack"]'),
    hp: card.querySelector('[data-stat="hp"]'),
    movement: card.querySelector('[data-stat="movement"]'),
};

const portraitCache = new Map();
let portraitRenderer = null;

function renderPortrait(monster) {
    if (portraitCache.has(monster.type)) return portraitCache.get(monster.type);

    if (!portraitRenderer) {
        portraitRenderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true });
        portraitRenderer.setSize(256, 256);
    }

    const scene = new THREE.Scene();
    scene.add(new THREE.AmbientLight(0xffffff, 1.2));
    const key = new THREE.DirectionalLight(0xffe2b0, 2.5);
    key.position.set(2, 3, 4);
    scene.add(key);

    const model = monster.mesh.clone(true);
    model.position.set(0, 0, 0);
    model.rotation.set(0, 0, 0);
    scene.add(model);

    const box = new THREE.Box3().setFromObject(model);
    const size = box.getSize(new THREE.Vector3());
    const center = box.getCenter(new THREE.Vector3());
    const camera = new THREE.PerspectiveCamera(35, 1, 0.01, 100);
    const dist = Math.max(size.x, size.y, size.z) * 1.9;
    camera.position.set(center.x + dist * 0.35, center.y + dist * 0.25, center.z + dist);
    camera.lookAt(center);

    portraitRenderer.render(scene, camera);
    const url = portraitRenderer.domElement.toDataURL('image/png');
    portraitCache.set(monster.type, url);
    return url;
}

function showMonsterCard(monster) {
    nameEl.textContent = monster.name;
    descEl.textContent = monster.description;
    statEls.attack.textContent = monster.attack;
    statEls.hp.textContent = `${monster.currentHp ?? monster.hp}/${monster.hp}`;
    statEls.movement.textContent = monster.movement;
    portraitImg.src = renderPortrait(monster);
    card.classList.remove('hidden');
}

function hideMonsterCard() {
    card.classList.add('hidden');
}

card.querySelector('.mc-close').addEventListener('click', hideMonsterCard);
document.addEventListener('keydown', (e) => { if (e.key === 'Escape') hideMonsterCard(); });

export { showMonsterCard, hideMonsterCard };
