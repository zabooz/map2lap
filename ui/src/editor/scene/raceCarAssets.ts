import * as THREE from "three";
import {fetchBytes, fetchJson} from "./requests";
import {oneByOne} from "./taskQueue";
import {makeTexture} from "./texture";

interface Batch {material: number; vertices: number; indices: number}
interface Appearance {geometry: string; materials: {map: string | null; blend: boolean; cutoff: number}[]}

/** One interleaved geometry per visible KN5 material, in metres with the nose along negative Z. */
function batches(bytes: ArrayBuffer) {
  const size = new DataView(bytes).getUint32(0, true);
  const parts: Batch[] = JSON.parse(new TextDecoder().decode(new Uint8Array(bytes, 4, size)));
  let offset = 4 + size;
  return parts.map(({material, vertices, indices}) => {
    const geometry = new THREE.BufferGeometry();
    const data = new THREE.InterleavedBuffer(new Float32Array(bytes, offset, vertices * 8), 8);
    geometry.setAttribute("position", new THREE.InterleavedBufferAttribute(data, 3, 0));
    geometry.setAttribute("normal", new THREE.InterleavedBufferAttribute(data, 3, 3));
    geometry.setAttribute("uv", new THREE.InterleavedBufferAttribute(data, 2, 6));
    offset += vertices * 32;
    geometry.setIndex(new THREE.BufferAttribute(new Uint32Array(bytes, offset, indices), 1));
    offset += indices * 4;
    return {geometry, material};
  });
}

/** Coalesce requests, including concurrent skins that need the same geometry or base texture. */
function shared<T>(cache: Map<string, Promise<T>>, url: string, load: () => Promise<T>) {
  let resource = cache.get(url);
  if (!resource) {
    resource = load().catch(error => { cache.delete(url); throw error; });
    cache.set(url, resource);
  }
  return resource;
}

export class RaceCarAssets {
  private imageTurn = oneByOne(6);
  private abort = new AbortController();
  private geometry = new Map<string, Promise<ReturnType<typeof batches>>>();
  private textures = new Map<string, Promise<THREE.Texture>>();
  private materials = new Set<THREE.Material>();

  async load(model: string, skin: string) {
    const url = `/api/multiplayer/car/${encodeURIComponent(model)}/appearance?skin=${encodeURIComponent(skin)}`;
    const signal = this.abort.signal;
    const info = await fetchJson<Appearance>(url, signal);
    signal.throwIfAborted();
    const parts = await shared(this.geometry, info.geometry, async () => batches(await fetchBytes(info.geometry, signal)));
    signal.throwIfAborted();
    const group = new THREE.Group();
    await Promise.all(parts.map(async ({geometry, material}) => {
      const {map, blend, cutoff} = info.materials[material];
      const texture = map && await shared(this.textures, map, () => this.imageTurn(async () => {
        const bytes = await fetchBytes(map, signal);
        return makeTexture(bytes, "diffuse.webp", 2);
      })).catch(() => null);
      if (this.abort.signal.aborted) return;
      const paint = new THREE.MeshStandardMaterial({map: texture || null, color: texture ? 0xffffff : 0x888888,
        roughness: 0.6, transparent: blend, depthWrite: !blend, alphaTest: cutoff});
      this.materials.add(paint);
      group.add(new THREE.Mesh(geometry, paint));
    }));
    return group;
  }

  dispose() {
    this.abort.abort();
    for (const promise of this.geometry.values())
      void promise.then(parts => parts.forEach(p => p.geometry.dispose()), () => {});
    for (const promise of this.textures.values())
      void promise.then(t => { t.dispose(); if (t.image instanceof ImageBitmap) t.image.close(); }, () => {});
    for (const m of this.materials) m.dispose();
    this.geometry.clear();
    this.textures.clear();
    this.materials.clear();
  }
}
