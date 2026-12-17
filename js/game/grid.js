// Modelo lógico del tablero: qué casillas existen, qué bordes bloquean
// las paredes y qué casillas ocupa cada miniatura.

const DIRS = {
    right: [0, 1],
    left: [0, -1],
    front: [-1, 0],
    back: [1, 0],
};

const WALL_CODES = { 10: 'right', 11: 'left', 12: 'front', 13: 'back' };
const DOOR_CODES = { 20: 'right', 21: 'left', 22: 'front', 23: 'back' };

const key = (r, c) => `${r},${c}`;
const edgeKey = (a, b) => {
    const ka = key(a[0], a[1]);
    const kb = key(b[0], b[1]);
    return ka < kb ? `${ka}|${kb}` : `${kb}|${ka}`;
};

class Grid {
    constructor(data) {
        this.rows = data.length;
        this.cols = data[0].length;
        this.blockedCells = new Set();
        this.walls = new Set();
        const doors = new Set();

        for (let r = 0; r < this.rows; r++) {
            for (let c = 0; c < data[r].length; c++) {
                const code = data[r][c];
                if (code === 1) this.blockedCells.add(key(r, c));
                const wallDir = WALL_CODES[code];
                const doorDir = DOOR_CODES[code];
                if (wallDir) this.walls.add(edgeKey([r, c], this.step([r, c], wallDir)));
                if (doorDir) doors.add(edgeKey([r, c], this.step([r, c], doorDir)));
            }
        }
        // Una puerta abre el borde aunque otra casilla marque pared en el mismo sitio
        doors.forEach((e) => this.walls.delete(e));
    }

    step([r, c], dir) {
        const [dr, dc] = DIRS[dir];
        return [r + dr, c + dc];
    }

    inBounds([r, c]) {
        return r >= 0 && r < this.rows && c >= 0 && c < this.cols;
    }

    // Vecinos ortogonales a los que se puede pasar sin cruzar una pared
    neighbors(cell) {
        const out = [];
        for (const dir of Object.keys(DIRS)) {
            const next = this.step(cell, dir);
            if (!this.inBounds(next)) continue;
            if (this.blockedCells.has(key(next[0], next[1]))) continue;
            if (this.walls.has(edgeKey(cell, next))) continue;
            out.push(next);
        }
        return out;
    }

    // Búsqueda en anchura desde `start`. `isOccupied(cell)` impide pasar por
    // casillas con otras miniaturas. Devuelve distancias y predecesores.
    explore(start, isOccupied, maxSteps = Infinity) {
        const dist = new Map([[key(...start), 0]]);
        const prev = new Map();
        const queue = [start];
        while (queue.length) {
            const cur = queue.shift();
            const d = dist.get(key(...cur));
            if (d >= maxSteps) continue;
            for (const next of this.neighbors(cur)) {
                const k = key(...next);
                if (dist.has(k) || isOccupied(next)) continue;
                dist.set(k, d + 1);
                prev.set(k, cur);
                queue.push(next);
            }
        }
        return { dist, prev };
    }

    // Casillas alcanzables (sin contar la de origen) con `maxSteps` pasos
    reachable(start, maxSteps, isOccupied) {
        const { dist } = this.explore(start, isOccupied, maxSteps);
        return [...dist.entries()]
            .filter(([, d]) => d > 0)
            .map(([k, d]) => ({ cell: k.split(',').map(Number), steps: d }));
    }

    // Camino desde `start` hasta `goal` (sin incluir `start`), o null
    path(start, goal, isOccupied) {
        const { prev, dist } = this.explore(start, isOccupied);
        if (!dist.has(key(...goal))) return null;
        const out = [];
        let cur = goal;
        while (key(...cur) !== key(...start)) {
            out.unshift(cur);
            cur = prev.get(key(...cur));
        }
        return out;
    }
}

export { Grid, key };
