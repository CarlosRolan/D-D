import { getMesh } from "../utils/meshLoader.js";
import { Miniature } from "./miniature.js";

//Data for all MONSTERS
async function getCreaturesData() {
    try {
        const response = await fetch("/res/data/mosnters.json");
        const json = await response.json();
        return json;
    } catch (error) {
        console.error(error.message);
    }
}
const allMonstersData = await getCreaturesData();

async function createGoblin() {
    const mesh = await getMesh("/obj/monsters/goblin.glb");
    return new Monster('goblin', allMonstersData.goblin, mesh);
}

class Monster extends Miniature {
    constructor(type, monsterData, mesh) {
        const { name, description, hp, attack, movement } = monsterData;
        super(name, description, mesh);
        this.type = type;
        this.currentHp = hp;
        this.hp = hp;
        this.attack = attack;
        this.movement = movement;
        this.mesh = mesh;
        const offset = 1.25;
        mesh.position.set(0 * offset, 1, 0 * offset);
        // Cada parte del modelo sabe a qué monstruo pertenece (para el clic)
        mesh.traverse((child) => {
            // No enumerable: así clone() no intenta copiarlo a JSON (referencia circular)
            Object.defineProperty(child.userData, 'monster', { value: this, enumerable: false });
        });
    }
}

export {
    createGoblin
}

