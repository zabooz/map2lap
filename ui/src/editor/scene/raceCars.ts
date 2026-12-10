import * as THREE from "three";
import type {FollowTarget, LiveRace, LiveTrail} from "../../components/liveRace";
import {HALF_TRACK, HALF_WHEELBASE, RaceRoad} from "./raceRoad";
import {RaceCarAssets} from "./raceCarAssets";
import type {Navigation} from "./navigation";

export interface SlotAppearance {slot: number; model: string; skin: string}

interface CarMarker {appearance?: Promise<THREE.Group | null>; model: THREE.Group; label: HTMLSpanElement; heading: number; reportedY?: number; roadRevision: number}

/** A compact car silhouette in AC metres. Its nose points towards north (negative Z) at zero heading. */
function carModel(paint: THREE.Material, glass: THREE.Material, tyre: THREE.Material) {
  const car = new THREE.Group();
  function part(geometry: THREE.BufferGeometry, material: THREE.Material, x: number, y: number, z: number) {
    const mesh = new THREE.Mesh(geometry, material);
    mesh.position.set(x, y, z);
    car.add(mesh);
    return mesh;
  }
  part(new THREE.BoxGeometry(1.82, 0.62, 4.3), paint, 0, 0.56, 0);
  // Side profile of the windscreen, roof and rear window, extruded across the cabin.
  const profile = new THREE.Shape();
  profile.moveTo(-1.25, 0);
  profile.lineTo(-0.67, 0.54);
  profile.lineTo(0.52, 0.54);
  profile.lineTo(1.05, 0);
  profile.closePath();
  const cabin = new THREE.ExtrudeGeometry(profile, {depth: 1.54, bevelEnabled: false});
  cabin.rotateY(-Math.PI / 2);
  part(cabin, glass, 0.77, 0.87, 0);
  const wheel = new THREE.CylinderGeometry(0.34, 0.34, 0.22, 12);
  wheel.rotateZ(Math.PI / 2);
  for (const x of [-HALF_TRACK, HALF_TRACK]) for (const z of [-HALF_WHEELBASE, HALF_WHEELBASE]) part(wheel, tyre, x, 0.34, z);
  return car;
}

/** Live car meshes and their screen-space labels for one installed track. */
export class RaceCars {
  readonly road = new RaceRoad();
  readonly group = new THREE.Group();
  private materials = [0x24ceb5, 0xd9e4ed, 0x254058, 0x202327].map(color => new THREE.MeshStandardMaterial({color}));
  private template = carModel(this.materials[0], this.materials[2], this.materials[3]);
  private markers = new Map<number, CarMarker>();
  private target: FollowTarget = "leader";
  private previousPosition: THREE.Vector3 | null = null;
  private projected = new THREE.Vector3();
  private changed = false;
  private race: LiveRace | null = null;

  private grid = new Map<number, string>();
  private assets = new RaceCarAssets();
  private appearances = new Map<string, Promise<THREE.Group | null>>();

  constructor(private readonly labels: HTMLElement, private readonly trail: LiveTrail,
              private readonly load = (model: string, skin: string) => this.assets.load(model, skin)) {}

  setGrid(cars: SlotAppearance[]) {
    this.grid.clear();
    for (const {slot, model, skin} of cars) {
      const key = JSON.stringify([model, skin]);
      this.grid.set(slot, key);
      if (!this.appearances.has(key))
        this.appearances.set(key, this.load(model, skin).catch(() => null));
    }
    this.update(this.race);
  }

  clearGrid() {
    this.grid.clear();
    this.appearances.clear();
    this.assets.dispose();
    this.assets = new RaceCarAssets();
    this.update(this.race);
  }

  follow(target: FollowTarget) {
    if (target === this.target) return;
    this.target = target;
    this.previousPosition = null;
  }

  update(race: LiveRace | null) {
    if (race?.race_id !== this.race?.race_id) this.previousPosition = null;
    this.race = race;
    const present = new Set<number>();
    for (const car of race?.cars ?? []) {
      if (!car.position) continue;
      present.add(car.slot);
      let marker = this.markers.get(car.slot);
      if (!marker) {
        marker = {model: this.template.clone(), label: this.labels.ownerDocument.createElement("span"), heading: 0, roadRevision: -1};
        marker.model.visible = false;
        marker.label.hidden = true;
        this.group.add(marker.model);
        this.labels.append(marker.label);
        this.markers.set(car.slot, marker);
      }
      marker.label.textContent = `${car.place} · ${car.name}`;
      marker.label.dataset.kind = car.kind;
      marker.label.style.zIndex = String(1000 - car.place);
      const key = this.grid.get(car.slot);
      const appearance = key ? this.appearances.get(key) : undefined;
      if (marker.appearance !== appearance) {
        marker.appearance = appearance;
        marker.model.clear().add(...this.template.clone().children);
        const current = marker;
        void appearance?.then(asset => {
          if (asset && current.appearance === appearance && this.markers.get(car.slot) === current) {
            current.model.clear().add(asset.clone());
            this.changed = true;
          }
        });
      }
      const body = marker.model.children[0];
      if (body instanceof THREE.Mesh) body.material = this.materials[car.kind === "player" ? 0 : 1];
      if (car.heading_deg != null) {
        const heading = THREE.MathUtils.degToRad(car.heading_deg);
        if (marker.heading !== heading) marker.roadRevision = -1;
        marker.heading = heading;
      }
    }
    for (const [slot, marker] of this.markers) {
      if (present.has(slot)) continue;
      this.group.remove(marker.model);
      marker.label.remove();
      this.markers.delete(slot);
    }
    this.changed = true;
  }

  frame(camera: THREE.PerspectiveCamera, navigation: Navigation) {
    let changed = this.changed;
    this.changed = false;
    if (!this.markers.size) { this.previousPosition = null; return changed; }
    const positions = this.trail.worldAt(Date.now());
    let followed: THREE.Group | undefined, place = Infinity;
    for (const car of this.race?.cars ?? []) {
      const marker = this.markers.get(car.slot);
      if (!marker) continue;
      const at = positions.get(car.slot) ?? car.position;
      if (!at) continue;
      const model = marker.model, p = model.position;
      if (p.x !== at[0] || marker.reportedY !== at[1] || p.z !== at[2] || marker.roadRevision !== this.road.revision) {
        marker.reportedY = at[1];
        p.set(...at);
        this.road.align(p, marker.heading, model.rotation);
        marker.roadRevision = this.road.revision;
        changed = true;
      }
      model.visible = true;
      if (car.slot === this.target || (this.target === "leader" && car.place < place)) {
        followed = model;
        place = car.place;
      }
    }
    // Keep pan, orbit and zoom relative to the chosen car as it moves.
    if (followed) {
      if (!this.previousPosition) {
        navigation.showStretch(followed.position, new THREE.Vector3(0, 0, -1).applyQuaternion(followed.quaternion));
        this.previousPosition = followed.position.clone();
      } else if (!this.previousPosition.equals(followed.position)) {
        this.projected.subVectors(followed.position, this.previousPosition);
        camera.position.add(this.projected);
        navigation.zoomAim.add(this.projected);
        navigation.lastGround += this.projected.y;
        camera.updateMatrixWorld();
        this.previousPosition.copy(followed.position);
      }
    } else this.previousPosition = null;
    for (const {model, label} of this.markers.values()) {
      const point = this.projected.copy(model.position);
      point.y += 1.7;
      point.project(camera);
      label.hidden = !model.visible || Math.max(Math.abs(point.x), Math.abs(point.y), Math.abs(point.z)) > 1;
      if (!label.hidden) {
        label.style.left = `${(point.x + 1) * 50}%`;
        label.style.top = `${(1 - point.y) * 50}%`;
      }
    }
    return changed;
  }

  dispose() {
    this.race = null;
    this.group.removeFromParent();
    this.markers.clear();
    this.appearances.clear();
    this.assets.dispose();
    this.labels.replaceChildren();
    const geometries = new Set(this.template.children.map(mesh => (mesh as THREE.Mesh).geometry));
    for (const geometry of geometries) geometry.dispose();
    for (const material of this.materials) material.dispose();
  }
}
