import { cellToWorld } from '../scene/miniature.js';

// Mueve una miniatura casilla a casilla, con un pequeño salto en cada paso,
// como cuando se levanta y se apoya una figura sobre el tablero.

const STEP_DURATION = 0.28; // segundos por casilla
const HOP_HEIGHT = 0.35;

const easeInOut = (t) => (t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2);

function animateStep(mesh, from, to) {
    return new Promise((resolve) => {
        const start = performance.now();
        // Girar la figura hacia donde avanza
        mesh.rotation.y = Math.atan2(to.x - from.x, to.z - from.z);

        function frame(now) {
            const t = Math.min((now - start) / 1000 / STEP_DURATION, 1);
            const e = easeInOut(t);
            mesh.position.x = from.x + (to.x - from.x) * e;
            mesh.position.z = from.z + (to.z - from.z) * e;
            mesh.position.y = Math.sin(t * Math.PI) * HOP_HEIGHT;
            if (t < 1) {
                requestAnimationFrame(frame);
            } else {
                mesh.position.y = 0;
                resolve();
            }
        }
        requestAnimationFrame(frame);
    });
}

async function animateAlongPath(miniature, path) {
    for (const cell of path) {
        const from = { x: miniature.mesh.position.x, z: miniature.mesh.position.z };
        const to = cellToWorld(cell);
        await animateStep(miniature.mesh, from, to);
        miniature.cell = cell;
    }
}

const wait = (ms) => new Promise((r) => setTimeout(r, ms));

export { animateAlongPath, wait };
