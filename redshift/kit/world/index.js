// ============================================================================
// Redshift World Kit — Stable Public Facade (Flora, Terrain, Trees, Buildings)
// ============================================================================
// Every builder outputs a single merged vertex-colored BufferGeometry with base
// at y = 0 (+Y up), ready for both single meshes (Haven) and InstancedMesh (Facet).
import * as THREE from '../../../vendor/three/three.module.min.js';
import {
  WORLD_BIOME_PALETTES,
  worldGetPalette,
  worldBuildTallGrassGeo,
  worldBuildFlowersGeo,
  worldBuildMushroomGeo,
  worldBuildFlatTurfGeo,
  worldBuildMarshGeo,
  worldBuildFernGeo,
} from './flora.js';
import {
  worldBuildPebblesGeo,
  worldBuildLittleRockGeo,
  worldBuildRockClusterGeo,
  worldBuildFlatStoneGeo,
  worldBuildFallenLogGeo,
} from './terrain.js';
import {
  worldBuildPineTreeGeo,
  worldBuildOakTreeGeo,
  worldBuildCypressTreeGeo,
  worldBuildStumpGeo,
} from './trees.js';
import {
  worldBuildShedGeo,
  worldBuildVillageHouseAGeo,
  worldBuildVillageHouseBGeo,
  worldBuildHallGeo,
  worldBuildNiceHouseGeo,
  worldBuildLabGeo,
} from './buildings.js';

export {
  WORLD_BIOME_PALETTES,
  worldGetPalette,
  worldBuildTallGrassGeo,
  worldBuildFlowersGeo,
  worldBuildMushroomGeo,
  worldBuildFlatTurfGeo,
  worldBuildMarshGeo,
  worldBuildFernGeo,
} from './flora.js';
export {
  worldBuildPebblesGeo,
  worldBuildLittleRockGeo,
  worldBuildRockClusterGeo,
  worldBuildFlatStoneGeo,
  worldBuildFallenLogGeo,
} from './terrain.js';
export {
  worldBuildPineTreeGeo,
  worldBuildOakTreeGeo,
  worldBuildCypressTreeGeo,
  worldBuildStumpGeo,
} from './trees.js';
export {
  worldBuildShedGeo,
  worldBuildVillageHouseAGeo,
  worldBuildVillageHouseBGeo,
  worldBuildHallGeo,
  worldBuildNiceHouseGeo,
  worldBuildLabGeo,
} from './buildings.js';

export const WORLD_PROP_BUILDERS = {
  tallGrass: worldBuildTallGrassGeo,
  flowers: worldBuildFlowersGeo,
  mushroom: worldBuildMushroomGeo,
  flatTurf: worldBuildFlatTurfGeo,
  marsh: worldBuildMarshGeo,
  fern: worldBuildFernGeo,
  pebbles: worldBuildPebblesGeo,
  littleRock: worldBuildLittleRockGeo,
  rockCluster: worldBuildRockClusterGeo,
  flatStone: worldBuildFlatStoneGeo,
  fallenLog: worldBuildFallenLogGeo,
  pine: worldBuildPineTreeGeo,
  oak: worldBuildOakTreeGeo,
  cypress: worldBuildCypressTreeGeo,
  stump: worldBuildStumpGeo,
  shed: worldBuildShedGeo,
  villageHouseA: worldBuildVillageHouseAGeo,
  villageHouseB: worldBuildVillageHouseBGeo,
  hall: worldBuildHallGeo,
  niceHouse: worldBuildNiceHouseGeo,
  lab: worldBuildLabGeo,
};

export function createWorldMaterial(disposables) {
  const mat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    vertexColors: true,
    flatShading: true,
    roughness: 0.72,
    metalness: 0.02,
  });
  if (disposables && disposables.materials) disposables.materials.push(mat);
  return mat;
}

export function worldBuildPropGeo(type, opts = {}) {
  const fn = WORLD_PROP_BUILDERS[type];
  if (!fn) throw new Error(`Unknown world prop type: "${type}"`);
  return fn(opts);
}
