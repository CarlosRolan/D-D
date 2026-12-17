import * as THREE from 'three';
import { Grid, key } from './grid.js';
import { animateAlongPath, wait } from './animation.js';

// Lógica por turnos: ronda → turno de cada héroe (jugador) → turno de cada
// monstruo (máquina) → nueva ronda. Cada turno tiene casillas de movimiento
// y una acción.

const reachMaterial = new THREE.MeshLambertMaterial({ color: 0x3fa7ff, emissive: 0x0b3a66 });

class Game {
    constructor({ scene, dungeon, heroes, monsters, controls }) {
        this.controls = controls;
        this.cameraFocus = null;
        this.scene = scene;
        this.dungeon = dungeon;
        this.grid = new Grid(dungeon.data);
        this.heroes = heroes;
        this.monsters = monsters;
        this.round = 0;
        this.turnIndex = -1;
        this.order = [];
        this.movementLeft = 0;
        this.actionsLeft = 0;
        this.moveMode = false;
        this.busy = false;
        this.highlighted = [];
        this.message = '';

        // Numerar monstruos repetidos: "Trasgo 1", "Trasgo 2"...
        const counts = {};
        monsters.forEach((m) => {
            counts[m.name] = (counts[m.name] || 0) + 1;
            m.displayName = `${m.name} ${counts[m.name]}`;
        });
        heroes.forEach((h) => { h.displayName = h.name; });

        this.ui = {
            panel: document.getElementById('turnPanel'),
            round: document.getElementById('tpRound'),
            side: document.getElementById('tpSide'),
            actor: document.getElementById('tpActor'),
            move: document.getElementById('tpMove'),
            action: document.getElementById('tpAction'),
            msg: document.getElementById('tpMsg'),
            order: document.getElementById('tpOrder'),
            moveBtn: document.getElementById('moveBtn'),
            attackBtn: document.getElementById('attackBtn'),
            endBtn: document.getElementById('endTurnBtn'),
        };
        this.ui.moveBtn.addEventListener('click', () => this.toggleMoveMode());
        this.ui.endBtn.addEventListener('click', () => this.endTurn());
        this.ui.attackBtn.disabled = true;
        this.ui.attackBtn.title = 'El combate llegará en el siguiente paso';

        this.marker = this.createMarker();
        scene.add(this.marker);
        const follow = () => {
            const a = this.current;
            if (a) {
                this.marker.position.x = a.mesh.position.x;
                this.marker.position.z = a.mesh.position.z;
            }
            this.marker.rotation.z += 0.01;
            this.updateCamera();
            requestAnimationFrame(follow);
        };
        follow();
    }

    // La cámara se desliza hasta la miniatura activa al cambiar de turno
    // y la acompaña mientras se mueve. El jugador puede seguir girando y
    // haciendo zoom con el ratón.
    focusCamera() {
        this.cameraFocus = this.current;
    }

    updateCamera() {
        const a = this.cameraFocus;
        if (!a || !this.controls) return;
        const target = this.controls.target;
        const dx = (a.mesh.position.x - target.x) * 0.08;
        const dz = (a.mesh.position.z - target.z) * 0.08;
        if (Math.abs(dx) < 0.0005 && Math.abs(dz) < 0.0005) return;
        target.x += dx;
        target.z += dz;
        this.controls.object.position.x += dx;
        this.controls.object.position.z += dz;
    }

    get current() {
        return this.order[this.turnIndex];
    }

    get isPlayerTurn() {
        return !!this.current?.isHero;
    }

    createMarker() {
        const ring = new THREE.Mesh(
            new THREE.RingGeometry(0.42, 0.55, 40),
            new THREE.MeshBasicMaterial({ color: 0xe8c87a, side: THREE.DoubleSide, transparent: true, opacity: 0.9 })
        );
        ring.rotation.x = -Math.PI / 2;
        ring.position.y = 0.12;
        return ring;
    }

    start() {
        this.newRound();
    }

    newRound() {
        this.round += 1;
        this.order = [...this.heroes, ...this.monsters.filter((m) => (m.currentHp ?? 1) > 0)];
        this.turnIndex = -1;
        this.nextTurn();
    }

    nextTurn() {
        this.clearHighlight();
        this.moveMode = false;
        this.turnIndex += 1;
        if (this.turnIndex >= this.order.length) {
            this.newRound();
            return;
        }
        const actor = this.current;
        this.movementLeft = actor.movement;
        this.actionsLeft = 1;
        this.focusCamera();
        this.message = this.isPlayerTurn
            ? 'Pulsa «Mover» y elige una casilla azul.'
            : `${actor.displayName} está pensando…`;
        this.render();
        if (!this.isPlayerTurn) this.playMachineTurn(actor);
    }

    endTurn() {
        if (this.busy || !this.isPlayerTurn) return;
        this.nextTurn();
    }

    // ---------- Ocupación ----------
    occupiedBy(cell, except) {
        const k = key(...cell);
        return [...this.heroes, ...this.monsters].find(
            (a) => a !== except && a.cell && key(...a.cell) === k && (a.currentHp ?? 1) > 0
        );
    }

    // ---------- Turno del jugador ----------
    toggleMoveMode() {
        if (this.busy || !this.isPlayerTurn) return;
        this.moveMode = !this.moveMode;
        if (this.moveMode) this.showReachable();
        else this.clearHighlight();
        this.render();
    }

    showReachable() {
        this.clearHighlight();
        const actor = this.current;
        const cells = this.grid.reachable(actor.cell, this.movementLeft, (c) => !!this.occupiedBy(c, actor));
        cells.forEach(({ cell }) => {
            const mesh = this.dungeon.cells[cell[0]][cell[1]];
            mesh.material = reachMaterial;
            this.highlighted.push(mesh);
        });
        if (!cells.length) this.message = 'No quedan casillas a las que moverse.';
    }

    clearHighlight() {
        this.highlighted.forEach((m) => { m.material = m.userData.baseMaterial; });
        this.highlighted = [];
    }

    async onCellClicked(cell) {
        if (this.busy || !this.isPlayerTurn || !this.moveMode) return;
        const actor = this.current;
        const path = this.grid.path(actor.cell, cell, (c) => !!this.occupiedBy(c, actor));
        if (!path || !path.length || path.length > this.movementLeft) return;

        this.clearHighlight();
        this.busy = true;
        this.message = `${actor.displayName} avanza ${path.length} ${path.length === 1 ? 'casilla' : 'casillas'}.`;
        this.render();
        await animateAlongPath(actor, path);
        this.movementLeft -= path.length;
        this.busy = false;
        if (this.movementLeft > 0) {
            this.showReachable();
        } else {
            this.moveMode = false;
            this.message = 'Movimiento agotado. Pulsa «Pasar turno».';
        }
        this.render();
    }

    // ---------- Turno de la máquina ----------
    async playMachineTurn(monster) {
        this.busy = true;
        this.render();
        await wait(600);

        const isBlocked = (c) => !!this.occupiedBy(c, monster);
        const { dist } = this.grid.explore(monster.cell, isBlocked);

        // Casillas libres junto a algún héroe: la más cercana es el objetivo
        let best = null;
        for (const hero of this.heroes) {
            for (const n of this.grid.neighbors(hero.cell)) {
                const d = dist.get(key(...n));
                if (d !== undefined && (!best || d < best.d)) best = { cell: n, d, hero };
            }
        }

        if (!best) {
            // Sin camino: acercarse en línea recta todo lo que permitan las paredes
            const manhattan = (a, b) => Math.abs(a[0] - b[0]) + Math.abs(a[1] - b[1]);
            const closestHero = (c) => Math.min(...this.heroes.map((h) => manhattan(c, h.cell)));
            const options = this.grid.reachable(monster.cell, monster.movement, isBlocked);
            const here = closestHero(monster.cell);
            const pick = options
                .map((o) => ({ ...o, h: closestHero(o.cell) }))
                .filter((o) => o.h < here)
                .sort((a, b) => a.h - b.h || a.steps - b.steps)[0];
            if (pick) {
                const path = this.grid.path(monster.cell, pick.cell, isBlocked);
                this.message = `${monster.displayName} busca una salida hacia los héroes.`;
                this.render();
                await animateAlongPath(monster, path);
                this.movementLeft -= path.length;
            } else {
                this.message = `${monster.displayName} no encuentra camino y espera.`;
            }
        } else if (best.d === 0) {
            this.message = `${monster.displayName} ya está junto a ${best.hero.displayName}.`;
        } else {
            const path = this.grid.path(monster.cell, best.cell, isBlocked).slice(0, monster.movement);
            this.message = `${monster.displayName} avanza hacia ${best.hero.displayName}.`;
            this.render();
            await animateAlongPath(monster, path);
            this.movementLeft -= path.length;
        }
        this.render();
        await wait(700);
        this.busy = false;
        this.nextTurn();
    }

    // ---------- Indicador en pantalla ----------
    render() {
        const a = this.current;
        if (!a) return;
        const ui = this.ui;
        ui.round.textContent = `Ronda ${this.round}`;
        ui.side.textContent = this.isPlayerTurn ? 'Jugador' : 'Máquina';
        ui.panel.classList.toggle('machine', !this.isPlayerTurn);
        ui.actor.textContent = a.displayName;
        ui.move.innerHTML = this.pips(this.movementLeft, a.movement) + ` <b>${this.movementLeft}/${a.movement}</b>`;
        ui.action.innerHTML = this.pips(this.actionsLeft, 1) + ` <b>${this.actionsLeft}/1</b>`;
        ui.msg.textContent = this.message;

        ui.order.innerHTML = '';
        this.order.forEach((actor, i) => {
            const li = document.createElement('li');
            li.textContent = actor.displayName;
            li.className = actor.isHero ? 'hero' : 'monster';
            if (i === this.turnIndex) li.classList.add('active');
            if (i < this.turnIndex) li.classList.add('done');
            ui.order.appendChild(li);
        });

        const canAct = this.isPlayerTurn && !this.busy;
        ui.moveBtn.disabled = !canAct || this.movementLeft === 0;
        ui.moveBtn.classList.toggle('on', this.moveMode);
        ui.moveBtn.textContent = this.moveMode ? 'Cancelar movimiento' : 'Mover';
        ui.endBtn.disabled = !canAct;
    }

    pips(left, total) {
        let s = '';
        for (let i = 0; i < total; i++) s += `<span class="pip${i < left ? ' full' : ''}"></span>`;
        return s;
    }
}

export { Game };
