import {useEffect, useRef, useState} from "react";
import * as THREE from "three";
import {GLTFLoader} from "three/addons/loaders/GLTFLoader.js";
import {modelLight} from "../editor/scene/modelLighting";
import {digits, renumbering, throwPose} from "./d10";
import {playClacks} from "./diceSound";
import {landing, THROWS, type Throw} from "./diceThrows";
import styles from "./DiceRoll.module.css";
// (made in Blender by tools/dice/make_d10.py, on d10.ts's faces: tens 00-90 in gold, ones 0-9)
import tensModel from "../../assets/dice/d10_tens.glb" with {type: "file"};
import onesModel from "../../assets/dice/d10_ones.glb" with {type: "file"};

/** How long the dice are shaken in the hand at least, so a quick answer from the site still reads as a throw (s). */
const MIN_SHAKE = 0.45;
/** How long they take from the table up into the hand (s). */
const LIFT = 0.25;
/** How long the throw takes over from the shaking hand: it starts where the hand let go (s). */
const HANDOVER = 0.12;

/** A die on the table: `body` follows the throw, `model` turns inside it so the roll lands on top (`renumbering`). */
type Die = {body: THREE.Group; model: THREE.Group};

/** The label of a face where WebGL is missing: the tens die reads 00-90, the ones die 0-9. Pure. */
const label = (digit: number, tens: boolean) => tens ? `${digit}0` : String(digit);

/** Whether this browser draws WebGL (a sandbox or an old driver may not). */
const webgl = () => { try { return !!document.createElement("canvas").getContext("webgl2"); } catch { return false; } };

/** Free a loaded model's geometry, materials and textures. */
function release(model: THREE.Object3D) {
  model.traverse(node => {
    if (!(node instanceof THREE.Mesh)) return;
    node.geometry.dispose();
    for (const material of [node.material].flat() as THREE.MeshStandardMaterial[]) { material.map?.dispose(); material.dispose(); }
  });
}
const easeOut = (t: number) => 1 - (1 - t) ** 3;
const pick = () => THROWS.throws[Math.floor(Math.random() * THROWS.throws.length)];
const length = (thrown: Throw) => (thrown.dice[0].length - 1) / THROWS.fps;

/** The table: a camera above its front edge, a sun that casts the dice's shadows onto it, the room for the gold. */
function table(renderer: THREE.WebGLRenderer, aspect: number) {
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 0.8;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  const scene = new THREE.Scene(), reflections = modelLight(renderer);
  scene.environment = reflections.texture;
  scene.environmentIntensity = 0.45;
  const camera = new THREE.PerspectiveCamera(37, aspect, 0.1, 80);
  camera.up.set(0, 0, 1);                                // (the throws are recorded with z up, as in Blender)
  camera.position.set(0, -6, 12.2);
  camera.lookAt(0, 0, 0.8);
  const fitCamera = (aspect: number) => {
    camera.aspect = aspect;
    camera.zoom = Math.min(1, aspect / 1.6);              // keep the side throws in frame on narrow screens
    camera.updateProjectionMatrix();
  };
  fitCamera(aspect);
  scene.add(new THREE.HemisphereLight(0xffffff, 0x445566, 0.25));
  const sun = new THREE.DirectionalLight(0xffffff, 1.6);
  sun.position.set(-4, -5, 12);
  sun.castShadow = true;
  Object.assign(sun.shadow.camera, {left: -8, right: 8, top: 8, bottom: -8, near: 1, far: 30});
  sun.shadow.mapSize.set(1024, 1024);
  sun.shadow.radius = 4;
  sun.shadow.bias = -0.0005;
  scene.add(sun);
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(40, 40), new THREE.ShadowMaterial({opacity: 0.35}));
  ground.receiveShadow = true;
  scene.add(ground);
  return {scene, camera, fitCamera, dispose: () => { reflections.dispose(); ground.geometry.dispose(); ground.material.dispose(); }};
}

/** Two d10 (tens and ones) for the qualifying roll. They lie on a table; while `rolling` they are picked up and
 * shaken until the site's `roll` (1-99) is known, then thrown: one of the throws recorded in Blender, the models
 * turned inside the dice so the roll lands on top, with the clack of each hit. `onSettled` follows when they lie
 * still. Without WebGL the roll shows as numbers. */
export function DiceRoll({rolling, roll, onSettled}: {rolling: boolean; roll: number | null; onSettled: () => void}) {
  const host = useRef<HTMLSpanElement>(null);
  const latest = useRef({rolling, roll, onSettled});
  const [flat] = useState(() => !webgl());
  useEffect(() => { latest.current = {rolling, roll, onSettled}; }, [rolling, roll, onSettled]);

  useEffect(() => {
    if (flat) return;
    const element = host.current!, renderer = new THREE.WebGLRenderer({antialias: true, alpha: true});
    renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
    renderer.setSize(element.clientWidth, element.clientHeight);
    element.appendChild(renderer.domElement);
    const {scene, camera, fitCamera, dispose} = table(renderer, element.clientWidth / element.clientHeight);
    const loader = new GLTFLoader();
    let alive = true;
    const dice: Die[] = [tensModel, onesModel].map(url => {
      const body = new THREE.Group(), model = new THREE.Group();   // (placed from the start; the model joins once loaded)
      model.scale.setScalar(THROWS.dieScale);
      body.add(model);
      scene.add(body);
      void loader.loadAsync(url).then(gltf => {
        if (!alive) { release(gltf.scene); return; }
        gltf.scene.traverse(node => { node.castShadow = true; });
        model.add(gltf.scene);
      });
      return {body, model};
    });
    const observer = new ResizeObserver(() => {
      if (!element.clientWidth || !element.clientHeight) return;
      renderer.setSize(element.clientWidth, element.clientHeight);
      fitCamera(element.clientWidth / element.clientHeight);
    });
    observer.observe(element);
    const still = matchMedia("(prefers-reduced-motion: reduce)").matches;

    const lying = pick();                                 // (where the dice lie before the throw: some throw's end)
    let thrown: Throw | null = null, liftFrom = 0, throwFrom = 0, settled = false, sound: AudioContext | null = null;
    let from: {position: THREE.Vector3; turn: THREE.Quaternion}[] = [];
    const put = (die: Die, position: THREE.Vector3, turn: THREE.Quaternion) => {
      die.body.position.copy(position); die.body.quaternion.copy(turn);
    };
    const pose = (die: Die) => ({position: die.body.position.clone(), turn: die.body.quaternion.clone()});
    const shake = new THREE.Vector3(), spin = new THREE.Quaternion(), axis = new THREE.Vector3();

    let frame = 0;
    const draw = (now: number) => {
      const t = now / 1000, {rolling, roll} = latest.current;
      if (!rolling && roll === null) {                    // (on the table: before the throw, or after a refused one)
        thrown = null; throwFrom = 0; settled = false;
        dice.forEach((die, i) => { const p = throwPose(lying.dice[i], Infinity, THROWS.fps); put(die, p.position, p.turn); });
      } else {
        if (!thrown) { thrown = pick(); liftFrom = t; from = dice.map(pose); }
        if (!throwFrom && roll !== null && (still || t - liftFrom >= MIN_SHAKE)) {
          throwFrom = t; from = dice.map(pose);
          const {tens, ones} = digits(roll), [tensTop, onesTop] = landing(thrown);
          dice[0].model.quaternion.copy(renumbering(tens, tensTop));
          dice[1].model.quaternion.copy(renumbering(ones, onesTop));
          if (!still) sound = playClacks(thrown.impacts);
        }
        if (throwFrom) {                                  // (thrown: the recorded throw, from where the hand let go)
          const time = still ? Infinity : t - throwFrom, blend = easeOut(Math.min(1, time / HANDOVER));
          dice.forEach((die, i) => {
            const p = throwPose(thrown!.dice[i], time, THROWS.fps);
            put(die, from[i].position.clone().lerp(p.position, blend), from[i].turn.clone().slerp(p.turn, blend));
          });
          if (time >= length(thrown) && !settled) { settled = true; latest.current.onSettled(); }
        } else {                                          // (in the hand: lifted to the throw's start, shaken, turning)
          const lift = easeOut(Math.min(1, (t - liftFrom) / LIFT)), shaking = t - liftFrom;
          dice.forEach((die, i) => {
            const start = throwPose(thrown!.dice[i], 0, THROWS.fps);
            shake.set(Math.sin(shaking * 31 + i * 2) * 0.14, Math.cos(shaking * 27 + i) * 0.1, Math.sin(shaking * 23 + i * 3) * 0.1);
            spin.setFromAxisAngle(axis.set(1, i ? -1 : 1, 0.5).normalize(), shaking * 9).multiply(start.turn);
            put(die, from[i].position.clone().lerp(start.position.add(shake), lift), from[i].turn.clone().slerp(spin, lift));
          });
        }
      }
      renderer.render(scene, camera);
      frame = requestAnimationFrame(draw);
    };
    frame = requestAnimationFrame(draw);

    return () => {
      alive = false; cancelAnimationFrame(frame); observer.disconnect(); void sound?.close();
      for (const {body} of dice) release(body);
      dispose(); renderer.dispose(); renderer.domElement.remove();
    };
  }, [flat]);

  useEffect(() => { if (flat && roll !== null) onSettled(); }, [flat, roll, onSettled]);
  const shown = roll === null ? null : digits(roll);
  return <span ref={host} className={styles.dice}>
    {flat && <span className={styles.flat}><span>{shown ? label(shown.tens, true) : "?"}</span>
      <span>{shown ? label(shown.ones, false) : "?"}</span></span>}
  </span>;
}
