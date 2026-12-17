import { onMouseDown, setGame } from './scene/controls.js';
import { animate, renderer, scene, dungeon1, heroes, monsterList, cameraControls } from './scene/scene.js';
import { Game } from './game/game.js';

document.body.appendChild(renderer.domElement);

renderer.setAnimationLoop(animate);

const game = new Game({ scene, dungeon: dungeon1, heroes, monsters: monsterList, controls: cameraControls });
setGame(game);
game.start();

document.addEventListener('mousedown', onMouseDown);
