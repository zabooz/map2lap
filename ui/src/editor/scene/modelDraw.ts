import * as THREE from "three";
import {tintSlot} from "./objectTint";
import type {FrameFit} from "./objectFrame";
import {GLTFLoader} from "three/addons/loaders/GLTFLoader.js";
import {modelEnvironment} from "./modelLighting";
import {bindBaleSnow, bindParkedSnow} from "./parkedSnow";
import {lampHeads} from "./nightGlow";

interface Binding {id: string; asset: string}
interface Asset {url: string; builtin?: {source?: string}; native_car?: boolean; material_lighting?: string; material_colours?: string; source_url?: string; native_tree?: {file: string}}
interface Loaded {root: THREE.Group; bytes: number; geometryCpuBytes: number; geometryGpuBytes: number; textureCpuEstimate: number; textureGpuEstimate: number;
  geometries: Set<THREE.BufferGeometry>; materials: Set<THREE.Material>; textures: Set<THREE.Texture>; center: THREE.Vector3; released?: boolean}

/** Referenced triangles only: unused accessor vertices must not enlarge selection or culling bounds. */
function modelBounds(root: THREE.Group, pose?: THREE.Matrix4, fit?: FrameFit) {
  const bounds = new THREE.Box3(), point = new THREE.Vector3();
  root.updateMatrixWorld(true);
  const world = pose && pose.clone().multiply(root.matrixWorld.clone().invert());
  const transform = new THREE.Matrix4();
  root.traverse(node => {
    if (!(node instanceof THREE.Mesh)) return;
    const position = node.geometry.getAttribute("position"), index = node.geometry.index;
    const matrix = world ? transform.multiplyMatrices(world, node.matrixWorld) : node.matrixWorld;
    const seen = fit && index && new Set<number>();
    for (let k = 0; k < (index?.count ?? position.count); k++) {
      const vertex = index ? index.getX(k) : k;
      if (seen?.has(vertex)) continue;
      seen?.add(vertex);
      point.fromBufferAttribute(position, vertex).applyMatrix4(matrix);
      bounds.expandByPoint(point);
      fit?.add(point);
    }
  });
  return bounds;
}

export function modelResources(root: THREE.Group): Loaded {
  const geometries = new Set<THREE.BufferGeometry>(), materials = new Set<THREE.Material>(), textures = new Set<THREE.Texture>();
  root.traverse(node => {
    if (!(node instanceof THREE.Mesh)) return;
    geometries.add(node.geometry);
    for (const material of Array.isArray(node.material) ? node.material : [node.material]) {
      materials.add(material);
      for (const value of Object.values(material)) if (value instanceof THREE.Texture) textures.add(value);
    }
  });
  let geometryCpuBytes = 0, geometryGpuBytes = 0, textureCpuEstimate = 0, textureGpuEstimate = 0;
  const arrays = new Set<ArrayBufferLike>();
  const uploads = new Set<THREE.BufferAttribute | THREE.InterleavedBuffer>();
  for (const geometry of geometries) for (const attribute of [...Object.values(geometry.attributes), geometry.index]) {
    if (!attribute) continue;
    const array = attribute instanceof THREE.InterleavedBufferAttribute ? attribute.data.array : attribute.array;
    if (!arrays.has(array.buffer)) { arrays.add(array.buffer); geometryCpuBytes += array.buffer.byteLength; }
    const upload = attribute instanceof THREE.InterleavedBufferAttribute ? attribute.data : attribute;
    if (!uploads.has(upload)) { uploads.add(upload); geometryGpuBytes += upload.array.byteLength; }
  }
  for (const texture of textures) {
    const image = texture.image as {width?: number; height?: number} | undefined;
    if (image?.width && image?.height) {
      textureCpuEstimate += image.width * image.height * 4;
      textureGpuEstimate += Math.ceil(image.width * image.height * 4 * (texture.generateMipmaps ? 4 / 3 : 1));
    }
  }
  const bytes = geometryCpuBytes + geometryGpuBytes + textureCpuEstimate + textureGpuEstimate;
  return {root, bytes, geometryCpuBytes, geometryGpuBytes, textureCpuEstimate, textureGpuEstimate, geometries, materials, textures, center: modelBounds(root).getCenter(new THREE.Vector3())};
}

export function releaseModel(asset: Loaded) {
  if (asset.released) return;
  asset.released = true;
  for (const geometry of asset.geometries) geometry.dispose();
  for (const material of asset.materials) material.dispose();
  for (const texture of asset.textures) { texture.dispose(); if (typeof ImageBitmap !== "undefined" && texture.image instanceof ImageBitmap) texture.image.close(); }
}

// A batch's side: the cell only lets far-off batches be culled, and each cell costs a draw call per model part.
// Small cells leave most batches of a town with a single instance.
const BATCH_CELL_M = 2048;

/** Asset-owned render buffers and photos, shared by all instance clones. Picking uses the same asset buffers and logical instance matrices. */
export class ModelDraw {
  private tinted: ReadonlySet<string> = new Set();

  setTint(ids: ReadonlySet<string>) {
    const dirty = (id: string) => {
      const base = id.split("#")[0];
      if (this.instances.has(base)) this.dirty.add(base);
    };
    for (const id of this.tinted) if (!ids.has(id)) dirty(id);
    for (const id of ids) if (!this.tinted.has(id)) dirty(id);
    this.tinted = ids;
  }

  private assets = new Map<string, Loaded>();
  private pending = new Map<string, Promise<Loaded>>();
  private instances = new Map<string, {asset: string; root: THREE.Group}>();
  // TreeFX owns these plants' drawable geometry and picking. Keep just the live pose for editing.
  private native = new Map<string, {asset: string; matrix: THREE.Matrix4}>();
  private version = 0;
  private wanted = new Set<string>();
  private held = new Map<string, number>();
  private environment: THREE.Texture | null = null;
  private power = 1;
  private batches = new Map<string, THREE.InstancedMesh>();
  private members = new Map<string, Set<string>>();     // a batch's key: the instances with a part in it
  private keys = new Map<string, string[]>();           // an instance: each opaque part's batch key
  private slots = new Map<string, number[]>();          // an instance: each opaque part's place in its batch
  private blended = new Map<string, THREE.Mesh[]>();    // an instance: its blended parts, each drawn alone
  private batchBytes = 0;
  private dirty = new Set<string>();                    // instances moved, hidden, shown, added or gone since the last flush
  private night = false;
  private winter = {value: 0};

  setWinter(on: boolean) { this.winter.value = Number(on); }
  private headPositions = new WeakMap<THREE.BufferGeometry, [number, number, number][]>();

  /** The same emitting glass as generator lamps; the road light itself is CSP's, shown here by LampCones. */
  setNight(on: boolean) {
    if (on === this.night) return;
    this.night = on;
    for (const asset of this.assets.values()) this.lightLamps(asset);
  }

  private lightLamps(asset: Loaded) {
    for (const material of asset.materials) if (material.userData.map2lapLamp && material instanceof THREE.MeshStandardMaterial) {
      material.emissive.set("#fff0c0"); material.emissiveIntensity = Number(this.night);
    }
  }

  /** Visible lamp heads in world coordinates, measured once in shared geometry and transformed by each current pose. */
  lamps() {
    const result: [number, number, number][] = [], point = new THREE.Vector3();
    for (const {root} of this.instances.values()) if (root.visible && root.userData.libraryLamp) {
      root.updateMatrixWorld(true);
      root.traverse(node => {
        if (!(node instanceof THREE.Mesh)) return;
        const materials = Array.isArray(node.material) ? node.material : [node.material];
        if (!materials.some(m => m.userData.map2lapLamp)) return;
        let heads = this.headPositions.get(node.geometry);
        if (!heads) { heads = lampHeads(node); this.headPositions.set(node.geometry, heads); }
        for (const head of heads) result.push(point.fromArray(head).applyMatrix4(node.matrixWorld).toArray());
      });
    }
    return result;
  }

  setEnvironment(texture: THREE.Texture, power = 1) {
    this.environment = texture; this.power = power;
    for (const asset of this.assets.values()) modelEnvironment(asset.materials, texture, power);
  }

  constructor(private scene: THREE.Scene, private load: (url: string) => Promise<THREE.Group> = async url => {
    const gltf = await new GLTFLoader().loadAsync(url);
    gltf.parser.associations.forEach((reference, object) => {
      if (object instanceof THREE.Material) object.userData.modelMaterial = reference?.materials ?? -1;
      if (object instanceof THREE.Mesh && reference?.meshes !== undefined) {
        object.userData.modelPrimitive = gltf.parser.json.meshes.slice(0, reference.meshes)
          .reduce((n: number, mesh: {primitives: unknown[]}) => n + mesh.primitives.length, 0) + (reference.primitives ?? 0);
      }
    });
    return gltf.scene;
  },
              private reserve: (bytes: number) => boolean = () => true,
              private report = true,
              private onNativeTransform: (id: string, matrix: THREE.Matrix4) => void = () => {}) {}

  /** A regular model's scene, or an on-demand Copy source while a native tree's TreeFX parts are loading. */
  instance(id: string) {
    const native = this.native.get(id);
    if (!native) return this.instances.get(id)?.root;
    const root = this.assets.get(native.asset)!.root.clone(true);
    root.matrixAutoUpdate = false; root.matrix.copy(native.matrix); root.matrixWorldNeedsUpdate = true;
    return root;
  }

  matrix(id: string) { return this.native.get(id)?.matrix ?? this.instances.get(id)?.root.matrix; }
  isNative(id: string) { return this.native.has(id); }

  /** Native data arrived after a drag preview: the logical root's current pose wins over that older server answer. */
  refreshNative(changed?: string[]) {
    if (!changed) {
      for (const [id, {matrix}] of this.native) this.onNativeTransform(id + "#0", matrix);
      return;
    }
    for (const key of changed) {
      const instance = this.native.get(key.split("#")[0]);
      if (instance) this.onNativeTransform(key, instance.matrix);
    }
  }

  /** Hold a Copy source's shared images even when Revert removes its binding. Release is idempotent. */
  hold(instance: string) {
    const id = this.native.get(instance)?.asset ?? this.instances.get(instance)?.asset;
    if (!id) return () => {};
    this.held.set(id, (this.held.get(id) ?? 0) + 1);
    let active = true;
    return () => {
      if (!active) return;
      active = false;
      const count = (this.held.get(id) ?? 1) - 1;
      if (count) this.held.set(id, count); else this.held.delete(id);
      this.releaseUnused();
    };
  }

  /** A model's loaded scene before any instance shows it (a brush measures its foot); the next sync that wants it takes it over. */
  async loaded(id: string, description: Asset) {
    this.wanted.add(id);
    return (await this.asset(id, description)).root;
  }

  /** Loads still under way, or loaded for loaded(), that no sync wants any more are let go. */
  private dropUnwanted() {
    for (const [id, pending] of this.pending) void pending.then(asset => {
      if (!this.wanted.has(id) && this.pending.get(id) === pending) { this.pending.delete(id); releaseModel(asset); }
    }, () => {});
  }

  private releaseUnused() {
    for (const [id, asset] of this.assets) if (!this.wanted.has(id) && !this.held.has(id)) {
      this.assets.delete(id); releaseModel(asset); this.reserve(-asset.bytes);
    }
  }

  /** After a rejected edit the bindings still on screen own their resources, even when a Copy preview releases its hold. */
  private keepCurrentBindings() {
    this.wanted = new Set([...this.instances.values(), ...this.native.values()].map(instance => instance.asset));
    this.dropUnwanted();
  }

  stats() {
    const counts = new Map<string, number>();
    for (const instances of [this.instances, this.native]) for (const {asset} of instances.values())
      counts.set(asset, (counts.get(asset) ?? 0) + 1);
    return {assets: this.assets.size, instances: this.instances.size + this.native.size,
      pickingGeometryBytes: 0,
      reservedBytes: this.batchBytes + [...this.assets.values()].reduce((sum, asset) => sum + asset.bytes, 0),
      instanceBufferBytes: this.batchBytes, renderBatches: this.batches.size, blendedParts: [...this.blended.values()].reduce((n, parts) => n + parts.length, 0),
      shared: [...this.assets].map(([id, asset]) => ({asset: id,
        instances: counts.get(id) ?? 0,
        geometryCpuBytes: asset.geometryCpuBytes, geometryGpuBytes: asset.geometryGpuBytes,
        textureCpuEstimate: asset.textureCpuEstimate, textureGpuEstimate: asset.textureGpuEstimate,
        geometries: [...asset.geometries].map(g => g.uuid), materials: [...asset.materials].map(m => m.uuid), textures: [...asset.textures].map(t => t.uuid)}))};
  }

  /** Logical roots stay outside the render scene. Raycasting them uses shared triangles and the original alpha material. */
  intersections(picker: THREE.Raycaster) {
    const hits: THREE.Intersection[] = [];
    for (const {root} of this.instances.values()) {
      if (!root.visible) continue;
      root.updateMatrixWorld(true);
      picker.intersectObject(root, true, hits);
    }
    return hits.sort((a, b) => a.distance - b.distance);
  }

  /** Exact selection bounds from shared vertices, allocated only for the requested object. */
  bounds(id: string, fit?: FrameFit) {
    const native = this.native.get(id);
    if (native) return modelBounds(this.assets.get(native.asset)!.root, native.matrix, fit);
    const root = this.instances.get(id)?.root;
    if (!root) return null;
    return modelBounds(root, undefined, fit);
  }

  /** Distance uses the asset's local bounds and current pose, independently of server mesh numbers. */
  cull(camera: THREE.Vector3, removed: ReadonlySet<string>, distance: number) {
    const center = new THREE.Vector3();
    for (const [id, instance] of this.instances) {
      center.copy(this.assets.get(instance.asset)!.center).applyMatrix4(instance.root.matrix);
      this.visible(id, camera.distanceTo(center) < distance && !removed.has(id + "#0"));
    }
  }

  transforms(matrices: Record<string, number[]>, accept: (id: string) => boolean = () => true) {
    for (const [id, values] of Object.entries(matrices)) {
      if (!accept(id)) continue;
      const native = this.native.get(id);
      if (native) { native.matrix.fromArray(values); this.onNativeTransform(id + "#0", native.matrix); continue; }
      const root = this.instances.get(id)?.root;
      if (root) { root.matrix.fromArray(values); root.matrixWorldNeedsUpdate = true; this.dirty.add(id); }
    }
  }

  private async asset(id: string, description: Asset) {
    const active = this.assets.get(id);
    if (active) return active;
    let pending = this.pending.get(id);
    if (!pending) {
      pending = this.load(description.url).then(root => {
        if (description.builtin?.source?.startsWith("assets/hay-bales/"))
          bindBaleSnow(root, this.winter);
        return modelResources(root);
      }).then(asset => {
        // Earlier Map2Lap Kenney palette packages predate the explicit matte flag. Their retained provenance
        // selects the same material response without rewriting a saved GLB, draft binding or object pose.
        const matte = description.material_lighting === "matte" || (description.material_lighting === undefined
          && description.material_colours === "srgb" && description.source_url === "https://kenney.nl/assets/nature-kit");
        if (matte) for (const material of asset.materials) if (material instanceof THREE.MeshStandardMaterial) {
          material.userData.map2lap = {...material.userData.map2lap, lighting: "matte"};
        }
        if (description.native_car) for (const material of asset.materials) {
          if (material instanceof THREE.MeshStandardMaterial) bindParkedSnow(material, this.winter);
        }
        if (this.environment) modelEnvironment(asset.materials, this.environment, this.power);
        asset.root.userData.libraryLamp = [...asset.materials].some(m => m.userData.map2lapLamp);
        this.lightLamps(asset);
        const own = this.pending.get(id) === pending;
        if (!own || !this.wanted.has(id)) {
          if (own) this.pending.delete(id);
          releaseModel(asset);
        }
        return asset;
      }).catch(error => { if (this.pending.get(id) === pending) this.pending.delete(id); throw error; });
      this.pending.set(id, pending);
    }
    return pending;
  }

  async sync(bindings: Binding[], descriptions: Record<string, Asset>, matrices: Record<string, number[]>, accept: (id: string) => boolean = () => true) {
    const version = ++this.version, ids = new Set(bindings.map(b => b.asset));
    this.wanted = ids;
    let loaded: Map<string, Loaded>;
    try {
      loaded = new Map(await Promise.all([...ids].map(async id => [id, await this.asset(id, descriptions[id])] as const)));
    } catch (error) {
      if (version !== this.version) return;
      this.keepCurrentBindings();
      throw error;
    }
    if (version !== this.version) return;
    const additions = [...loaded].filter(([id]) => !this.assets.has(id));
    const bytes = additions.reduce((sum, [, asset]) => sum + asset.bytes, 0);
    if (bytes > 0 && !this.reserve(bytes)) {
      for (const [id, asset] of additions) { this.pending.delete(id); releaseModel(asset); }
      this.keepCurrentBindings();
      throw new Error("The models exceed the Editor memory limit");
    }
    for (const [id, asset] of additions) { this.assets.set(id, asset); this.pending.delete(id); }
    const before = new Map(this.instances), dirty = new Set(this.dirty), beforeMatrices = new Map([...before].map(([id, i]) => [id, i.root.matrix.clone()]));
    const wanted = new Map(bindings.map(b => [b.id, b.asset]));
    for (const [id, instance] of this.instances) if (wanted.get(id) !== instance.asset) {
      this.instances.delete(id); this.dirty.add(id);
    }
    for (const binding of bindings) {
      if (descriptions[binding.asset].native_tree) continue;
      let instance = this.instances.get(binding.id);
      if (instance && !accept(binding.id)) continue;
      if (!instance) {
        const root = loaded.get(binding.asset)!.root.clone(true);
        root.matrixAutoUpdate = false;
        root.traverse(node => { node.receiveShadow = true; node.userData.modelInstance = binding.id; });
        instance = {asset: binding.asset, root}; this.instances.set(binding.id, instance); this.dirty.add(binding.id);
      }
      // (an index reload hands every matrix again: only an instance that moved is drawn anew)
      const matrix = new THREE.Matrix4().fromArray(matrices[binding.id]);
      if (!instance.root.matrix.equals(matrix)) { instance.root.matrix.copy(matrix); instance.root.matrixWorldNeedsUpdate = true; this.dirty.add(binding.id); }
    }
    try { this.flush(); }
    catch (error) {
      this.instances = before;
      for (const [id, matrix] of beforeMatrices) { this.instances.get(id)!.root.matrix.copy(matrix); this.instances.get(id)!.root.matrixWorldNeedsUpdate = true; }
      for (const [id, asset] of additions) { this.assets.delete(id); releaseModel(asset); }
      if (bytes) this.reserve(-bytes);
      this.dirty = dirty;
      this.keepCurrentBindings();
      throw error;
    }
    const native = new Map<string, {asset: string; matrix: THREE.Matrix4}>();
    for (const {id, asset} of bindings) if (descriptions[asset].native_tree) {
      const previous = this.native.get(id);
      if (previous?.asset === asset && !accept(id)) { native.set(id, previous); continue; }
      const matrix = new THREE.Matrix4().fromArray(matrices[id]);
      if (previous?.asset === asset && previous.matrix.equals(matrix)) native.set(id, previous);
      else {
        native.set(id, {asset, matrix});
        this.onNativeTransform(id + "#0", matrix);
      }
    }
    this.native = native;
    this.releaseUnused(); this.dropUnwanted();
    if (this.report) {
      performance.clearMarks("map2lap.models.resources");
      performance.mark("map2lap.models.resources", {detail: this.stats()});
    }
  }

  visible(id: string, visible: boolean) { const root = this.instances.get(id)?.root; if (root && root.visible !== visible) { root.visible = visible; this.dirty.add(id); } }

  /** An instance's parts: each opaque or cutout one under its batch's key (asset, geometry, materials, cell) with its matrix,
      shrunk to a point where it is hidden, and its shown blended ones as meshes of their own. Pure but for the root's world matrices. */
  private parts(asset: string, root: THREE.Group) {
    const opaque: {key: string; part: THREE.Mesh; matrix: THREE.Matrix4}[] = [], blended: THREE.Mesh[] = [];
    root.updateMatrixWorld(true);
    const p = new THREE.Vector3().setFromMatrixPosition(root.matrix), cell = `${Math.floor(p.x / BATCH_CELL_M)},${Math.floor(p.z / BATCH_CELL_M)}`;
    root.traverse(node => {
      if (!(node instanceof THREE.Mesh)) return;
      let visible = root.visible;
      for (let n: THREE.Object3D | null = node; n && n !== root; n = n.parent) visible &&= n.visible;
      const materials = Array.isArray(node.material) ? node.material : [node.material];
      if (materials.some(m => m.transparent)) {
        if (!visible) return;
        const part = this.tinted.has(root.userData.modelInstance + "#0")
          ? new THREE.InstancedMesh(node.geometry, node.material, 1) : new THREE.Mesh(node.geometry, node.material);
        if (part instanceof THREE.InstancedMesh) tintSlot(part, 0, true);
        part.matrixAutoUpdate = false;
        part.matrix.copy(node.matrixWorld); part.receiveShadow = true; blended.push(part); return;
      }
      // (a hidden part keeps its slot as a point where it stands: no fragments, and the batch's bounds stay where its plants are)
      const matrix = visible ? node.matrixWorld.clone() : new THREE.Matrix4().makeScale(0, 0, 0).copyPosition(node.matrixWorld);
      opaque.push({key: `${asset}/${node.geometry.uuid}/${materials.map(m => m.uuid).join(",")}/${cell}`, part: node, matrix});
    });
    return {opaque, blended};
  }

  /** Submit repeated opaque/cutout parts per asset and cell; blended parts retain independent sorting. A model moved within
      its cell, hidden or shown rewrites only its own slots; a batch is built again only when instances leave or join it. */
  flush() {
    if (!this.dirty.size) return;
    const touched = new Set<string>(), parts = new Map<string, ReturnType<ModelDraw["parts"]>>(), stay: string[] = [];
    for (const id of this.dirty) {
      const instance = this.instances.get(id), own = instance ? this.parts(instance.asset, instance.root) : {opaque: [], blended: []};
      const before = this.keys.get(id) ?? [], after = own.opaque.map(o => o.key);
      parts.set(id, own);
      if (instance && this.slots.has(id) && before.length === after.length && before.every((key, i) => key === after[i])) { stay.push(id); continue; }
      for (const key of [...before, ...after]) touched.add(key);
    }
    const members = new Map([...touched].map(key => [key, new Set(this.members.get(key))]));
    for (const [id, own] of parts) if (!stay.includes(id)) {
      for (const key of this.keys.get(id) ?? []) members.get(key)!.delete(id);
      for (const {key} of own.opaque) members.get(key)!.add(id);
    }
    const groups = new Map<string, {part: THREE.Mesh; matrices: THREE.Matrix4[]; slots: [string, number][]}>();
    for (const id of new Set([...members.values()].flatMap(ids => [...ids]))) {
      const instance = this.instances.get(id)!, own = parts.get(id) ?? this.parts(instance.asset, instance.root);
      parts.set(id, own);
      own.opaque.forEach(({key, part, matrix}, i) => {
        if (!touched.has(key)) return;
        const group = groups.get(key) ?? {part, matrices: [] as THREE.Matrix4[], slots: [] as [string, number][]};
        group.matrices.push(matrix); group.slots.push([id, i]); groups.set(key, group);
      });
    }
    // Count the CPU transform buffer and its GPU upload; shared model resources are reserved separately.
    const size = (count: number) => count * 16 * 4 * 2, had = (key: string) => this.batches.get(key)?.instanceMatrix.count ?? 0;
    const delta = [...touched].reduce((n, key) => n - size(had(key)) + (groups.has(key) ? size(Math.max(groups.get(key)!.matrices.length, had(key))) : 0), 0);
    if (delta > 0 && !this.reserve(delta)) throw new Error("The model instances exceed the Editor memory limit");
    for (const key of touched) this.rebuild(key, groups.get(key), members.get(key)!);
    const moved = new Set<THREE.InstancedMesh>();
    for (const id of stay) parts.get(id)!.opaque.forEach(({key, matrix}, i) => {
      const batch = this.batches.get(key)!; const slot = this.slots.get(id)![i];
      batch.setMatrixAt(slot, matrix); tintSlot(batch, slot, this.tinted.has(id + "#0")); moved.add(batch);
    });
    for (const batch of moved) { batch.instanceMatrix.needsUpdate = true; batch.computeBoundingSphere(); }
    for (const [id, own] of parts) if (this.dirty.has(id)) {
      for (const mesh of this.blended.get(id) ?? []) { this.scene.remove(mesh); if (mesh instanceof THREE.InstancedMesh) mesh.dispose(); }
      for (const mesh of own.blended) this.scene.add(mesh);
      if (this.instances.has(id)) { this.keys.set(id, own.opaque.map(o => o.key)); this.blended.set(id, own.blended); }
      else { this.keys.delete(id); this.blended.delete(id); this.slots.delete(id); }
    }
    if (delta < 0) this.reserve(delta);
    this.batchBytes += delta; this.dirty.clear();
  }

  /** One batch drawn anew from its group (none: it goes), in a larger buffer only when its instances outgrew the old one;
      each part's slot in it is noted for later moves. */
  private rebuild(key: string, group: {part: THREE.Mesh; matrices: THREE.Matrix4[]; slots: [string, number][]} | undefined, members: Set<string>) {
    const old = this.batches.get(key);
    if (!group || old && old.instanceMatrix.count < group.matrices.length) {
      if (old) { this.scene.remove(old); old.dispose(); }
      this.batches.delete(key); this.members.delete(key);
      if (!group) return;
    }
    let batch = this.batches.get(key);
    if (!batch) {
      batch = new THREE.InstancedMesh(group.part.geometry, group.part.material, group.matrices.length);
      batch.receiveShadow = true; batch.matrixAutoUpdate = false; batch.userData.modelBatch = true;
      this.scene.add(batch); this.batches.set(key, batch);
    }
    group.matrices.forEach((m, i) => batch.setMatrixAt(i, m)); batch.count = group.matrices.length;
    group.slots.forEach(([id, part], i) => { tintSlot(batch, i, this.tinted.has(id + "#0"));
      const slots = this.slots.get(id) ?? []; slots[part] = i; this.slots.set(id, slots); });
    batch.instanceMatrix.needsUpdate = true; batch.computeBoundingSphere();
    this.members.set(key, members);
  }

  nudge(id: string, pivot: number[], transform: THREE.Matrix4, initial?: THREE.Matrix4) {
    const matrix = this.matrix(id);
    if (!matrix) return;
    if (initial) matrix.copy(initial);
    matrix.premultiply(new THREE.Matrix4().makeTranslation(-pivot[0], -pivot[1], -pivot[2]))
      .premultiply(transform).premultiply(new THREE.Matrix4().makeTranslation(...pivot as [number, number, number]));
    const root = this.instances.get(id)?.root;
    if (root) { root.matrixWorldNeedsUpdate = true; this.dirty.add(id); }
    else this.onNativeTransform(id + "#0", matrix);
  }

  dispose() {
    this.version++;
    this.wanted.clear();
    for (const instance of this.instances.values()) this.scene.remove(instance.root);
    this.instances.clear(); this.native.clear();
    for (const batch of this.batches.values()) { this.scene.remove(batch); batch.dispose(); }
    for (const parts of this.blended.values()) for (const mesh of parts) { this.scene.remove(mesh); if (mesh instanceof THREE.InstancedMesh) mesh.dispose(); }
    this.batches.clear(); this.blended.clear(); this.members.clear(); this.keys.clear(); this.slots.clear(); this.dirty.clear();
    this.reserve(-this.batchBytes); this.batchBytes = 0;
    for (const asset of this.assets.values()) { releaseModel(asset); this.reserve(-asset.bytes); }
    this.assets.clear();
    this.held.clear();
    for (const pending of this.pending.values()) void pending.then(releaseModel, () => {});
    this.pending.clear();
  }
}
