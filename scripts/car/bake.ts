import { BufferAttribute, BufferGeometry, DoubleSide, Ray, Vector3 } from 'three'
import { MeshBVH } from 'three-mesh-bvh'
import { at, type Vec3 } from './math'
import { mergeMeshes, type Mesh } from './mesher'

const REACH = 2.2

function directions(count: number): Vec3[] {
  const golden = Math.PI * (3 - Math.sqrt(5))
  return Array.from({ length: count }, (_, i): Vec3 => {
    const y = 1 - ((i + 0.5) / count) * 2
    const r = Math.sqrt(1 - y * y)
    return [Math.cos(golden * i) * r, y, Math.sin(golden * i) * r]
  })
}

export function buildTree(meshes: Mesh[]): MeshBVH {
  const merged = mergeMeshes(meshes)
  const geometry = new BufferGeometry()
  geometry.setAttribute('position', new BufferAttribute(merged.positions, 3))
  geometry.setIndex(new BufferAttribute(merged.indices, 1))
  return new MeshBVH(geometry)
}

function solve4(m: number[][], v: number[]): [number, number, number, number] {
  const a = m.map((row, i) => [...row, at(v, i)])
  for (let i = 0; i < 4; i++) {
    const row = a[i] ?? []
    const pivot = at(row, i) || 1e-9
    for (let j = i; j < 5; j++) row[j] = at(row, j) / pivot
    for (let k = 0; k < 4; k++) {
      if (k === i) continue
      const other = a[k] ?? []
      const f = at(other, i)
      for (let j = i; j < 5; j++) other[j] = at(other, j) - f * at(row, j)
    }
  }
  const pick = (i: number) => at(a[i] ?? [], 4)
  return [pick(0), pick(1), pick(2), pick(3)]
}

const ROTATIONS = 16

export function bakeVisibility(
  tree: MeshBVH,
  mesh: Mesh,
  samples: number,
  spin: boolean
): Float32Array {
  const count = mesh.positions.length / 3
  const out = new Float32Array(count * 4)
  const base = directions(samples * 2)
  const sets = Array.from({ length: ROTATIONS }, (_, k) => {
    const angle = (k / ROTATIONS) * Math.PI * 2
    const c = Math.cos(angle)
    const s = Math.sin(angle)
    return base.map(([x, y, z]): Vec3 => [x * c - z * s, y, x * s + z * c])
  })
  const ray = new Ray(new Vector3(), new Vector3())
  for (let i = 0; i < count; i++) {
    const n: Vec3 = [
      at(mesh.normals, i * 3),
      at(mesh.normals, i * 3 + 1),
      at(mesh.normals, i * 3 + 2)
    ]
    ray.origin.set(
      at(mesh.positions, i * 3) + n[0] * 0.0025,
      at(mesh.positions, i * 3 + 1) + n[1] * 0.0025,
      at(mesh.positions, i * 3 + 2) + n[2] * 0.0025
    )
    const set = sets[(i * 7) % ROTATIONS] ?? base
    const m = [
      [0.4, 0, 0, 0],
      [0, 0.4, 0, 0],
      [0, 0, 0.4, 0],
      [0, 0, 0, 0.4]
    ]
    const v = [0.4, 0, 0, 0]
    let open = 0
    let total = 0
    for (const d of set) {
      const cos = d[0] * n[0] + d[1] * n[1] + d[2] * n[2]
      if (cos <= 0.02) continue
      ray.direction.set(...d)
      const hit = tree.raycastFirst(ray, DoubleSide, 0, REACH)
      const visible = hit ? 0 : 1
      open += visible
      total++
      const row = [1, d[0], d[1], d[2]]
      for (let a = 0; a < 4; a++) {
        const line = m[a] ?? []
        for (let b = 0; b < 4; b++) line[b] = at(line, b) + at(row, a) * at(row, b)
        v[a] = at(v, a) + at(row, a) * visible
      }
    }
    if (open === total) out.set([1, 0, 0, 0], i * 4)
    else if (open === 0) out.set([0, 0, 0, 0], i * 4)
    else {
      const [a, bx, by, bz] = solve4(m, v)
      if (spin) out.set([a, bx, 0, 0], i * 4)
      else out.set([a, bx, by, bz], i * 4)
    }
  }
  return smooth(mesh, out, 2)
}

function smooth(mesh: Mesh, values: Float32Array, rounds: number): Float32Array {
  const count = mesh.positions.length / 3
  let current = values
  for (let round = 0; round < rounds; round++) {
    const sum = current.slice()
    const weight = new Float32Array(count).fill(1)
    const link = (a: number, b: number) => {
      for (let k = 0; k < 4; k++) {
        sum[a * 4 + k] = at(sum, a * 4 + k) + at(current, b * 4 + k)
        sum[b * 4 + k] = at(sum, b * 4 + k) + at(current, a * 4 + k)
      }
      weight[a] = at(weight, a) + 1
      weight[b] = at(weight, b) + 1
    }
    for (let t = 0; t < mesh.indices.length; t += 3) {
      const a = at(mesh.indices, t)
      const b = at(mesh.indices, t + 1)
      const c = at(mesh.indices, t + 2)
      link(a, b)
      link(b, c)
      link(c, a)
    }
    for (let i = 0; i < count; i++)
      for (let k = 0; k < 4; k++) sum[i * 4 + k] = at(sum, i * 4 + k) / at(weight, i)
    current = sum
  }
  return current
}

interface GroundShade {
  width: number
  height: number
  halfX: number
  halfZ: number
  pixels: Uint8Array
}

export function bakeGround(tree: MeshBVH, samples: number): GroundShade {
  const width = 160
  const height = 320
  const halfX = 1.8
  const halfZ = 3.6
  const raw = new Float32Array(width * height)
  const set = directions(samples * 2).filter(([, y]) => y > 0.02)
  const ray = new Ray(new Vector3(), new Vector3())
  for (let j = 0; j < height; j++)
    for (let i = 0; i < width; i++) {
      const spin = ((i * 13 + j * 7) % 32) * 0.1963
      const c = Math.cos(spin)
      const s = Math.sin(spin)
      ray.origin.set(
        ((i + 0.5) / width - 0.5) * 2 * halfX,
        0.001,
        ((j + 0.5) / height - 0.5) * 2 * halfZ
      )
      let open = 0
      let total = 0
      for (const [x, y, z] of set) {
        ray.direction.set(x * c - z * s, y, x * s + z * c)
        total += y
        if (!tree.raycastFirst(ray, DoubleSide, 0, 4)) open += y
      }
      raw[i + j * width] = open / total
    }
  let current = raw
  for (let round = 0; round < 2; round++) {
    const next = new Float32Array(width * height)
    for (let j = 0; j < height; j++)
      for (let i = 0; i < width; i++) {
        let sum = 0
        let weight = 0
        for (let dj = -1; dj <= 1; dj++)
          for (let di = -1; di <= 1; di++) {
            const x = i + di
            const y = j + dj
            if (x < 0 || y < 0 || x >= width || y >= height) continue
            const w = (2 - Math.abs(di)) * (2 - Math.abs(dj))
            sum += at(current, x + y * width) * w
            weight += w
          }
        next[i + j * width] = sum / weight
      }
    current = next
  }
  return {
    width,
    height,
    halfX,
    halfZ,
    pixels: Uint8Array.from(current, (v) => Math.round(Math.min(1, v) * 255))
  }
}
