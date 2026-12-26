import { deflateSync } from 'node:zlib'
import { MeshoptEncoder } from 'meshoptimizer/encoder'
import { MeshoptSimplifier, type SimplifierFlags } from 'meshoptimizer/simplifier'
import { at } from './math'
import type { Mesh } from './mesher'

export interface BakedMesh extends Mesh {
  visibility: Float32Array
  uvs?: Float32Array
}

const STRIDE = 9

function weld(mesh: BakedMesh, indices: Uint32Array): BakedMesh {
  const remap = new Map<number, number>()
  const order: number[] = []
  const next = new Uint32Array(indices.length)
  indices.forEach((source, i) => {
    let target = remap.get(source)
    if (target === undefined) {
      target = order.length
      remap.set(source, target)
      order.push(source)
    }
    next[i] = target
  })
  const gather = (values: Float32Array, size: number): Float32Array => {
    const out = new Float32Array(order.length * size)
    order.forEach((source, i) => {
      for (let k = 0; k < size; k++) out[i * size + k] = at(values, source * size + k)
    })
    return out
  }
  return {
    positions: gather(mesh.positions, 3),
    normals: gather(mesh.normals, 3),
    visibility: gather(mesh.visibility, 4),
    indices: next,
    ...(mesh.uvs ? { uvs: gather(mesh.uvs, 2) } : {})
  }
}

export function dedupe(mesh: BakedMesh): BakedMesh {
  const { positions, normals, uvs } = mesh
  const seen = new Map<string, number>()
  const first = new Uint32Array(positions.length / 3)
  first.forEach((_, i) => {
    const key = [0, 1, 2]
      .flatMap((k) => [
        Math.round(at(positions, i * 3 + k) * 1e5),
        Math.round(at(normals, i * 3 + k) * 1e3)
      ])
      .concat(uvs ? [0, 1].map((k) => Math.round(at(uvs, i * 2 + k) * 1e4)) : [])
      .join()
    const known = seen.get(key) ?? i
    seen.set(key, known)
    first[i] = known
  })
  const indices: number[] = []
  for (let t = 0; t < mesh.indices.length; t += 3) {
    const [a, b, c] = [0, 1, 2].map((k) => at(first, at(mesh.indices, t + k)))
    if (a === undefined || b === undefined || c === undefined) continue
    if (a !== b && b !== c && c !== a) indices.push(a, b, c)
  }
  return weld(mesh, new Uint32Array(indices))
}

async function simplify(
  mesh: BakedMesh,
  triangles: number,
  error: number,
  flags: SimplifierFlags[] = []
): Promise<Uint32Array> {
  await MeshoptSimplifier.ready
  const count = mesh.positions.length / 3
  const attributes = new Float32Array(count * STRIDE)
  for (let i = 0; i < count; i++) {
    for (let k = 0; k < 3; k++) attributes[i * STRIDE + k] = at(mesh.normals, i * 3 + k)
    for (let k = 0; k < 4; k++) attributes[i * STRIDE + 3 + k] = at(mesh.visibility, i * 4 + k)
    for (let k = 0; k < 2; k++)
      attributes[i * STRIDE + 7 + k] = mesh.uvs ? at(mesh.uvs, i * 2 + k) : 0
  }
  const [indices] = MeshoptSimplifier.simplifyWithAttributes(
    mesh.indices,
    mesh.positions,
    3,
    attributes,
    STRIDE,
    [0.9, 0.9, 0.9, 0.35, 0.15, 0.15, 0.15, 0.5, 0.5],
    null,
    triangles * 3,
    error,
    flags
  )
  return indices
}

export async function reduce(
  mesh: BakedMesh,
  triangles: number,
  error: number
): Promise<BakedMesh> {
  if (mesh.indices.length / 3 <= triangles) return mesh
  return weld(mesh, await simplify(mesh, triangles, error))
}

export async function reduceEvenly(mesh: BakedMesh, triangles: number): Promise<BakedMesh> {
  if (mesh.indices.length / 3 <= triangles) return mesh
  return weld(mesh, await simplify(mesh, triangles, 1, ['Regularize']))
}

const LIGHTER = [0.36, 0.08]
const WORTH_IT = 1000

export async function lighten(mesh: BakedMesh): Promise<Uint32Array[]> {
  const triangles = mesh.indices.length / 3
  if (triangles < WORTH_IT) return []
  const levels = await Promise.all(
    LIGHTER.map((share) => simplify(mesh, Math.round(triangles * share), 1, ['Regularize']))
  )
  return levels.filter((level, i) => level.length < (levels[i - 1] ?? mesh.indices).length * 0.7)
}

function edgeLength({ positions }: BakedMesh, indices: Uint32Array): number {
  let area = 0
  for (let t = 0; t < indices.length; t += 3) {
    const [a, b, c] = [0, 1, 2].map((k) => at(indices, t + k) * 3)
    if (a === undefined || b === undefined || c === undefined) continue
    const u = [0, 1, 2].map((k) => at(positions, b + k) - at(positions, a + k))
    const v = [0, 1, 2].map((k) => at(positions, c + k) - at(positions, a + k))
    area +=
      Math.hypot(
        at(u, 1) * at(v, 2) - at(u, 2) * at(v, 1),
        at(u, 2) * at(v, 0) - at(u, 0) * at(v, 2),
        at(u, 0) * at(v, 1) - at(u, 1) * at(v, 0)
      ) / 2
  }
  return Math.sqrt((area / (indices.length / 3)) * 2.31)
}

interface BufferViewSource {
  bytes: Uint8Array
  count: number
  stride: number
  mode: 'ATTRIBUTES' | 'TRIANGLES'
}

interface Accessor {
  bufferView: number
  componentType: number
  count: number
  type: string
  normalized?: boolean
  min?: number[]
  max?: number[]
}

const align4 = (value: number): number => (value + 3) & ~3

export interface Node {
  name: string
  mesh: BakedMesh
  glossy?: boolean
  lighter?: Uint32Array[]
}

const bytesOf = (array: Int16Array | Int8Array | Uint16Array): Uint8Array =>
  new Uint8Array(array.buffer)

export async function encodeGlb(nodes: Node[]): Promise<Uint8Array> {
  await MeshoptEncoder.ready
  const views: BufferViewSource[] = []
  const accessors: Accessor[] = []
  const meshes: unknown[] = []
  const gltfNodes: unknown[] = []

  for (const { name, mesh: source, glossy = false, lighter = [] } of nodes) {
    const indices = source.indices.slice()
    const [remap, unique] = MeshoptEncoder.reorderMesh(indices, true, true)
    const place = (values: Float32Array, size: number): Float32Array => {
      const out = new Float32Array(unique * size)
      for (let i = 0; i < values.length / size; i++) {
        const target = at(remap, i)
        if (target >= unique) continue
        for (let k = 0; k < size; k++) out[target * size + k] = at(values, i * size + k)
      }
      return out
    }
    const positions = place(source.positions, 3)
    const normals = place(source.normals, 3)
    const visibility = place(source.visibility, 4)
    const low = [Infinity, Infinity, Infinity]
    const high = [-Infinity, -Infinity, -Infinity]
    for (let i = 0; i < positions.length; i++) {
      low[i % 3] = Math.min(at(low, i % 3), at(positions, i))
      high[i % 3] = Math.max(at(high, i % 3), at(positions, i))
    }
    const centre = low.map((v, k) => (v + at(high, k)) / 2)
    const extent = Math.max(...low.map((v, k) => (at(high, k) - v) / 2), 1e-6)
    const quantized = new Int16Array(unique * 4)
    for (let i = 0; i < unique; i++)
      for (let k = 0; k < 3; k++)
        quantized[i * 4 + k] = Math.round(
          ((at(positions, i * 3 + k) - at(centre, k)) / extent) * 32767
        )
    const [steps, scale] = glossy ? [2047, 16] : [127, 1]
    const packedNormals = glossy ? new Int16Array(unique * 4) : new Int8Array(unique * 4)
    const packedVisibility = new Int8Array(unique * 4)
    for (let i = 0; i < unique; i++) {
      for (let k = 0; k < 3; k++)
        packedNormals[i * 4 + k] = Math.round(at(normals, i * 3 + k) * steps) * scale
      for (let k = 0; k < 4; k++)
        packedVisibility[i * 4 + k] = Math.round(
          Math.max(-1, Math.min(1, at(visibility, i * 4 + k) / 2)) * 127
        )
    }
    const attributes: Record<string, number> = {}
    const addAttribute = (
      key: string,
      bytes: Uint8Array,
      stride: number,
      accessor: Omit<Accessor, 'bufferView' | 'count'>
    ) => {
      attributes[key] = accessors.length
      accessors.push({ bufferView: views.length, count: unique, ...accessor })
      views.push({ bytes, count: unique, stride, mode: 'ATTRIBUTES' })
    }
    const bound = (sign: number): number[] =>
      [0, 1, 2].map((k) => {
        let best = sign > 0 ? -32767 : 32767
        for (let i = 0; i < unique; i++) {
          const v = at(quantized, i * 4 + k)
          best = sign > 0 ? Math.max(best, v) : Math.min(best, v)
        }
        return best
      })
    addAttribute('POSITION', bytesOf(quantized), 8, {
      componentType: 5122,
      type: 'VEC3',
      normalized: true,
      min: bound(-1),
      max: bound(1)
    })
    addAttribute('NORMAL', bytesOf(packedNormals), glossy ? 8 : 4, {
      componentType: glossy ? 5122 : 5120,
      type: 'VEC3',
      normalized: true
    })
    addAttribute('_VISIBILITY', bytesOf(packedVisibility), 4, {
      componentType: 5120,
      type: 'VEC4',
      normalized: true
    })
    if (source.uvs) {
      const uvs = place(source.uvs, 2)
      const packed = Uint16Array.from(uvs, (v) => Math.round(Math.max(0, Math.min(1, v)) * 65535))
      addAttribute('TEXCOORD_0', bytesOf(packed), 4, {
        componentType: 5123,
        type: 'VEC2',
        normalized: true
      })
    }
    const wide = unique > 65535
    const addNode = (suffix: string, order: Uint32Array, edge: number) => {
      const index = accessors.length
      accessors.push({
        bufferView: views.length,
        componentType: wide ? 5125 : 5123,
        count: order.length,
        type: 'SCALAR'
      })
      views.push({
        bytes: new Uint8Array(wide ? new Uint32Array(order).buffer : new Uint16Array(order).buffer),
        count: order.length,
        stride: wide ? 4 : 2,
        mode: 'TRIANGLES'
      })
      gltfNodes.push({
        name: name + suffix,
        mesh: meshes.length,
        translation: centre,
        scale: [extent, extent, extent],
        extras: { edge: Number(edge.toFixed(4)) }
      })
      meshes.push({ name: name + suffix, primitives: [{ attributes, indices: index }] })
    }
    addNode('', indices, edgeLength(source, source.indices))
    lighter.forEach((level, i) => {
      const order = level.map((vertex) => at(remap, vertex))
      const [moved, used] = MeshoptEncoder.reorderMesh(order, true, true)
      const back = new Uint32Array(used)
      moved.forEach((to, from) => {
        if (to < used) back[to] = from
      })
      addNode(
        `@${i + 1}`,
        order.map((vertex) => at(back, vertex)),
        edgeLength(source, level)
      )
    })
  }

  const chunks: Uint8Array[] = []
  let offset = 0
  let fallback = 0
  const bufferViews = views.map(({ bytes, count, stride, mode }) => {
    const encoded = MeshoptEncoder.encodeGltfBuffer(bytes, count, stride, mode)
    const view = {
      buffer: 1,
      byteOffset: fallback,
      byteLength: bytes.length,
      ...(mode === 'ATTRIBUTES' ? { byteStride: stride, target: 34962 } : { target: 34963 }),
      extensions: {
        EXT_meshopt_compression: {
          buffer: 0,
          byteOffset: offset,
          byteLength: encoded.length,
          byteStride: stride,
          count,
          mode
        }
      }
    }
    const padded = new Uint8Array(align4(encoded.length))
    padded.set(encoded)
    chunks.push(padded)
    offset += padded.length
    fallback += align4(bytes.length)
    return view
  })

  const json = {
    asset: { version: '2.0', generator: 'velocity-x1 scripts/car' },
    extensionsUsed: ['KHR_mesh_quantization', 'EXT_meshopt_compression'],
    extensionsRequired: ['KHR_mesh_quantization', 'EXT_meshopt_compression'],
    scene: 0,
    scenes: [{ nodes: gltfNodes.map((_, i) => i) }],
    nodes: gltfNodes,
    meshes,
    accessors,
    bufferViews,
    buffers: [
      { byteLength: offset },
      { byteLength: fallback, extensions: { EXT_meshopt_compression: { fallback: true } } }
    ]
  }
  const text = new TextEncoder().encode(JSON.stringify(json))
  const jsonLength = align4(text.length)
  const total = 12 + 8 + jsonLength + 8 + offset
  const file = new Uint8Array(total)
  const view = new DataView(file.buffer)
  view.setUint32(0, 0x46546c67, true)
  view.setUint32(4, 2, true)
  view.setUint32(8, total, true)
  view.setUint32(12, jsonLength, true)
  view.setUint32(16, 0x4e4f534a, true)
  file.fill(0x20, 20, 20 + jsonLength)
  file.set(text, 20)
  view.setUint32(20 + jsonLength, offset, true)
  view.setUint32(24 + jsonLength, 0x004e4942, true)
  let cursor = 28 + jsonLength
  for (const chunk of chunks) {
    file.set(chunk, cursor)
    cursor += chunk.length
  }
  return file
}

function crc32(bytes: Uint8Array): number {
  let crc = 0xffffffff
  for (const byte of bytes) {
    crc ^= byte
    for (let k = 0; k < 8; k++) crc = crc & 1 ? (crc >>> 1) ^ 0xedb88320 : crc >>> 1
  }
  return (crc ^ 0xffffffff) >>> 0
}

function pngChunk(type: string, data: Uint8Array): Uint8Array {
  const out = new Uint8Array(12 + data.length)
  const view = new DataView(out.buffer)
  view.setUint32(0, data.length)
  out.set(new TextEncoder().encode(type), 4)
  out.set(data, 8)
  view.setUint32(8 + data.length, crc32(out.subarray(4, 8 + data.length)))
  return out
}

export function encodeGreyPng(width: number, height: number, pixels: Uint8Array): Uint8Array {
  const raw = new Uint8Array((width + 1) * height)
  for (let y = 0; y < height; y++)
    raw.set(pixels.subarray(y * width, (y + 1) * width), y * (width + 1) + 1)
  const header = new Uint8Array(13)
  const view = new DataView(header.buffer)
  view.setUint32(0, width)
  view.setUint32(4, height)
  header.set([8, 0, 0, 0, 0], 8)
  const parts = [
    new Uint8Array([137, 80, 78, 71, 13, 10, 26, 10]),
    pngChunk('IHDR', header),
    pngChunk('IDAT', new Uint8Array(deflateSync(raw, { level: 9 }))),
    pngChunk('IEND', new Uint8Array())
  ]
  const file = new Uint8Array(parts.reduce((sum, p) => sum + p.length, 0))
  let offset = 0
  for (const part of parts) {
    file.set(part, offset)
    offset += part.length
  }
  return file
}
