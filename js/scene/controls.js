import * as THREE from 'three';
import { renderer, scene } from './scene.js';
import { camera } from './camera.js';
import { showMonsterCard, hideMonsterCard } from './monsterCard.js';

const raycaster = new THREE.Raycaster();
let game = null;

function setGame(g) {
    game = g;
}

// Clic sobre el tablero: monstruo → tarjeta, casilla → mover, héroe → panel
function onMouseDown(event) {
    // Ignorar clics sobre la interfaz (botones, tarjeta, paneles)
    if (event.target !== renderer.domElement) return;
    if (event.button !== 0) return;

    const coords = new THREE.Vector2(
        (event.clientX / renderer.domElement.clientWidth) * 2 - 1,
        -((event.clientY / renderer.domElement.clientHeight) * 2 - 1),
    );

    raycaster.setFromCamera(coords, camera);
    const intersections = raycaster.intersectObjects(scene.children, true);
    if (intersections.length === 0) return;

    const selectedMesh = intersections[0].object;

    const monster = selectedMesh.userData.monster;
    if (monster) {
        showMonsterCard(monster);
        return;
    }
    hideMonsterCard();

    if (selectedMesh.name === 'cell' && game) {
        game.onCellClicked(selectedMesh.cellPos);
        return;
    }

    const hero = selectedMesh.userData.hero;
    if (hero) showInfoPanel(hero);
}

function showInfoPanel(hero) {
    const infoPanel = document.getElementById('infoPanel');
    infoPanel.querySelector('h3').textContent = hero.name;
    infoPanel.querySelector('p').textContent = hero.description;
    infoPanel.classList.toggle('hidden');
}

export { onMouseDown, setGame };
