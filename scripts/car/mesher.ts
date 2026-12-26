import { at, clamp, gradient, slopeOf, type Field, type Vec3 } from './math'

export interface Mesh {
  positions: Float32Array
  normals: Float32Array
  indices: Uint32Array
}

export interface Bounds {
  min: Vec3
  max: Vec3
}

interface MeshOptions {
  bounds: Bounds
  cell: number
  mirror: boolean
  lipschitz?: number
  creaseDot?: number
  rounded?: boolean
}

const EDGES: [number, number][] = [
  [0, 1],
  [2, 3],
  [4, 5],
  [6, 7],
  [0, 2],
  [1, 3],
  [4, 6],
  [5, 7],
  [0, 4],
  [1, 5],
  [2, 6],
  [3, 7]
]

const BLOCK = 8

function solveQef(normals: Vec3[], points: Vec3[], centre: Vec3): Vec3 {
  let a00 = 0
  let a01 = 0
  let a02 = 0
  let a11 = 0
  let a12 = 0
  let a22 = 0
  let b0 = 0
  let b1 = 0
  let b2 = 0
  normals.forEach((n, i) => {
    const p = points[i] ?? centre
    const d = n[0] * (p[0] - centre[0]) + n[1] * (p[1] - centre[1]) + n[2] * (p[2] - centre[2])
    a00 += n[0] * n[0]
    a01 += n[0] * n[1]
    a02 += n[0] * n[2]
    a11 += n[1] * n[1]
    a12 += n[1] * n[2]
    a22 += n[2] * n[2]
    b0 += n[0] * d
    b1 += n[1] * d
    b2 += n[2] * d
  })
  const ridge = 0.02 * normals.length
  a00 += ridge
  a11 += ridge
  a22 += ridge
  const c00 = a11 * a22 - a12 * a12
  const c01 = a02 * a12 - a01 * a22
  const c02 = a01 * a12 - a02 * a11
  const det = a00 * c00 + a01 * c01 + a02 * c02
  if (Math.abs(det) < 1e-12) return centre
  const c11 = a00 * a22 - a02 * a02
  const c12 = a01 * a02 - a00 * a12
  const c22 = a00 * a11 - a01 * a01
  return [
    centre[0] + (c00 * b0 + c01 * b1 + c02 * b2) / det,
    centre[1] + (c01 * b0 + c11 * b1 + c12 * b2) / det,
    centre[2] + (c02 * b0 + c12 * b1 + c22 * b2) / det
  ]
}

const mx = (v: Vec3, m: boolean) => (m ? -v[0] : v[0])

export function meshField(field: Field, options: MeshOptions): Mesh {
  const { bounds, cell, mirror } = options
  const lipschitz = options.lipschitz ?? 2.2
  const creaseDot = options.creaseDot ?? 0.86
  const eps = cell * 0.08
  const minX = mirror ? 0 : bounds.min[0]
  const nx = Math.ceil((bounds.max[0] - minX) / cell / BLOCK) * BLOCK
  const ny = Math.ceil((bounds.max[1] - bounds.min[1]) / cell / BLOCK) * BLOCK
  const nz = Math.ceil((bounds.max[2] - bounds.min[2]) / cell / BLOCK) * BLOCK
  const px = (i: number) => minX + i * cell
  const py = (j: number) => bounds.min[1] + j * cell
  const pz = (k: number) => bounds.min[2] + k * cell
  const key = (i: number, j: number, k: number) => i + nx * (j + ny * k)

  const vertexOf = new Map<number, number>()
  const vertices: Vec3[] = []
  const smooth: boolean[] = []
  const quads: { cells: [number, number, number, number]; flip: boolean; seam: boolean }[] = []

  const side = BLOCK + 1
  const samples = new Float64Array(side * side * side)
  const sampleAt = (i: number, j: number, k: number) => at(samples, i + side * (j + side * k))
  const halfDiagonal = (Math.sqrt(3) * BLOCK * cell) / 2

  for (let bk = 0; bk < nz; bk += BLOCK) {
    for (let bj = 0; bj < ny; bj += BLOCK) {
      for (let bi = 0; bi < nx; bi += BLOCK) {
        const middle = field(px(bi + BLOCK / 2), py(bj + BLOCK / 2), pz(bk + BLOCK / 2))
        if (Math.abs(middle) > halfDiagonal * lipschitz) {
          let mixed = false
          for (let c = 0; c < 8 && !mixed; c++) {
            const corner = field(
              px(bi + (c & 1) * BLOCK),
              py(bj + ((c >> 1) & 1) * BLOCK),
              pz(bk + ((c >> 2) & 1) * BLOCK)
            )
            mixed = corner < 0 !== middle < 0 || Math.abs(corner) < halfDiagonal * 0.8
          }
          if (!mixed) continue
        }
        for (let k = 0; k < side; k++)
          for (let j = 0; j < side; j++)
            for (let i = 0; i < side; i++)
              samples[i + side * (j + side * k)] = field(px(bi + i), py(bj + j), pz(bk + k))

        for (let k = 0; k < BLOCK; k++) {
          for (let j = 0; j < BLOCK; j++) {
            for (let i = 0; i < BLOCK; i++) {
              let mask = 0
              for (let c = 0; c < 8; c++)
                if (sampleAt(i + (c & 1), j + ((c >> 1) & 1), k + ((c >> 2) & 1)) < 0)
                  mask |= 1 << c
              if (mask === 0 || mask === 255) continue

              const gi = bi + i
              const gj = bj + j
              const gk = bk + k
              const points: Vec3[] = []
              const normals: Vec3[] = []
              for (const [from, to] of EDGES) {
                if (((mask >> from) & 1) === ((mask >> to) & 1)) continue
                const ax = px(gi + (from & 1))
                const ay = py(gj + ((from >> 1) & 1))
                const az = pz(gk + ((from >> 2) & 1))
                const bx = px(gi + (to & 1))
                const by = py(gj + ((to >> 1) & 1))
                const bz = pz(gk + ((to >> 2) & 1))
                let low = 0
                let high = 1
                let fLow = sampleAt(i + (from & 1), j + ((from >> 1) & 1), k + ((from >> 2) & 1))
                let fHigh = sampleAt(i + (to & 1), j + ((to >> 1) & 1), k + ((to >> 2) & 1))
                let t = 0.5
                for (let step = 0; step < 5; step++) {
                  t =
                    step % 2 === 0 ? low + ((high - low) * fLow) / (fLow - fHigh) : (low + high) / 2
                  const value = field(ax + (bx - ax) * t, ay + (by - ay) * t, az + (bz - az) * t)
                  if (value < 0 === fLow < 0) {
                    low = t
                    fLow = value
                  } else {
                    high = t
                    fHigh = value
                  }
                }
                t = low + ((high - low) * fLow) / (fLow - fHigh)
                const p: Vec3 = [ax + (bx - ax) * t, ay + (by - ay) * t, az + (bz - az) * t]
                points.push(p)
                normals.push(gradient(field, p[0], p[1], p[2], eps))
              }
              const centre: Vec3 = [0, 0, 0]
              for (const p of points) {
                centre[0] += p[0] / points.length
                centre[1] += p[1] / points.length
                centre[2] += p[2] / points.length
              }
              const mean: Vec3 = [0, 0, 0]
              for (const n of normals) {
                mean[0] += n[0]
                mean[1] += n[1]
                mean[2] += n[2]
              }
              const meanLength = Math.hypot(...mean) || 1
              let spread = 1
              for (const n of normals)
                spread = Math.min(
                  spread,
                  (n[0] * mean[0] + n[1] * mean[1] + n[2] * mean[2]) / meanLength
                )
              const isSmooth = (options.rounded ?? false) || spread > 0.93
              let vertex = solveQef(normals, points, centre)
              vertex = [
                clamp(vertex[0], px(gi), px(gi + 1)),
                clamp(vertex[1], py(gj), py(gj + 1)),
                clamp(vertex[2], pz(gk), pz(gk + 1))
              ]
              if (isSmooth) {
                for (let step = 0; step < 2; step++) {
                  const value = field(...vertex)
                  const slope = slopeOf(field, vertex[0], vertex[1], vertex[2], eps)
                  if (slope < 0.05) break
                  const n = gradient(field, vertex[0], vertex[1], vertex[2], eps)
                  const move = clamp(value / slope, -cell, cell)
                  vertex = [
                    vertex[0] - n[0] * move,
                    vertex[1] - n[1] * move,
                    vertex[2] - n[2] * move
                  ]
                }
              }
              if (mirror && vertex[0] < 0) vertex = [0, vertex[1], vertex[2]]
              vertexOf.set(key(gi, gj, gk), vertices.length)
              vertices.push(vertex)
              smooth.push(isSmooth)
            }
          }
        }

        for (let k = 0; k < BLOCK; k++) {
          for (let j = 0; j < BLOCK; j++) {
            for (let i = 0; i < BLOCK; i++) {
              const inside = sampleAt(i, j, k) < 0
              const gi = bi + i
              const gj = bj + j
              const gk = bk + k
              if (inside !== sampleAt(i + 1, j, k) < 0 && gj > 0 && gk > 0)
                quads.push({
                  cells: [
                    key(gi, gj - 1, gk - 1),
                    key(gi, gj, gk - 1),
                    key(gi, gj, gk),
                    key(gi, gj - 1, gk)
                  ],
                  flip: !inside,
                  seam: false
                })
              if (inside !== sampleAt(i, j + 1, k) < 0 && gk > 0 && (gi > 0 || mirror))
                quads.push({
                  cells: [
                    key(Math.max(gi - 1, 0), gj, gk - 1),
                    key(Math.max(gi - 1, 0), gj, gk),
                    key(gi, gj, gk),
                    key(gi, gj, gk - 1)
                  ],
                  flip: !inside,
                  seam: gi === 0
                })
              if (inside !== sampleAt(i, j, k + 1) < 0 && gj > 0 && (gi > 0 || mirror))
                quads.push({
                  cells: [
                    key(Math.max(gi - 1, 0), gj - 1, gk),
                    key(gi, gj - 1, gk),
                    key(gi, gj, gk),
                    key(Math.max(gi - 1, 0), gj, gk)
                  ],
                  flip: !inside,
                  seam: gi === 0
                })
            }
          }
        }
      }
    }
  }

  const outPositions: number[] = []
  const outNormals: number[] = []
  const outIndices: number[] = []
  const shared = new Map<number, number>()
  const split = new Map<number, { normal: Vec3; index: number }[]>()

  const push = (p: Vec3, n: Vec3, flipX: boolean): number => {
    const s = flipX ? -1 : 1
    outPositions.push(p[0] * s, p[1], p[2])
    outNormals.push(n[0] * s, n[1], n[2])
    return outPositions.length / 3 - 1
  }

  const cornerIndex = (vertex: number, towards: Vec3, flipX: boolean): number => {
    const p = vertices[vertex]
    if (!p) return 0
    const slot = vertex * 2 + (flipX ? 1 : 0)
    if (smooth[vertex]) {
      const known = shared.get(slot)
      if (known !== undefined) return known
      const index = push(p, gradient(field, p[0], p[1], p[2], eps), flipX)
      shared.set(slot, index)
      return index
    }
    const pull = 0.4
    const q: Vec3 = [
      p[0] + (towards[0] - p[0]) * pull,
      p[1] + (towards[1] - p[1]) * pull,
      p[2] + (towards[2] - p[2]) * pull
    ]
    const n = gradient(field, q[0], q[1], q[2], eps)
    const known = split.get(slot) ?? []
    const match = known.find(
      ({ normal }) => normal[0] * n[0] + normal[1] * n[1] + normal[2] * n[2] > creaseDot
    )
    if (match) return match.index
    const index = push(p, n, flipX)
    known.push({ normal: n, index })
    split.set(slot, known)
    return index
  }

  const triangle = (
    a: number,
    b: number,
    c: number,
    flip: boolean,
    sides: [boolean, boolean, boolean]
  ) => {
    const va = vertices[a]
    const vb = vertices[b]
    const vc = vertices[c]
    if (!va || !vb || !vc) return
    const centroid: Vec3 = [
      Math.abs((mx(va, sides[0]) + mx(vb, sides[1]) + mx(vc, sides[2])) / 3),
      (va[1] + vb[1] + vc[1]) / 3,
      (va[2] + vb[2] + vc[2]) / 3
    ]
    const ia = cornerIndex(a, centroid, sides[0])
    const ib = cornerIndex(b, centroid, sides[1])
    const ic = cornerIndex(c, centroid, sides[2])
    if (ia === ib || ib === ic || ia === ic) return
    if (flip) outIndices.push(ia, ic, ib)
    else outIndices.push(ia, ib, ic)
  }

  const distance = (a: number, b: number): number => {
    const va = vertices[a]
    const vb = vertices[b]
    return va && vb ? Math.hypot(va[0] - vb[0], va[1] - vb[1], va[2] - vb[2]) : 0
  }

  for (const { cells, flip, seam } of quads) {
    const ids = cells.map((c) => vertexOf.get(c))
    const [a, b, c, d] = ids
    if (a === undefined || b === undefined || c === undefined || d === undefined) continue
    const shortAc = distance(a, c) <= distance(b, d)
    const emit = (mirrored: boolean) => {
      const f = mirrored ? !flip : flip
      const m: [boolean, boolean, boolean, boolean] = seam
        ? [cells[0] === cells[3] || cells[0] === cells[1], false, false, false]
        : [mirrored, mirrored, mirrored, mirrored]
      if (seam) {
        const isY = cells[0] === cells[3]
        m[0] = true
        m[1] = isY
        m[2] = false
        m[3] = !isY
      }
      if (shortAc || seam) {
        triangle(a, b, c, f, [m[0], m[1], m[2]])
        triangle(a, c, d, f, [m[0], m[2], m[3]])
      } else {
        triangle(a, b, d, f, [m[0], m[1], m[3]])
        triangle(b, c, d, f, [m[1], m[2], m[3]])
      }
    }
    emit(false)
    if (mirror && !seam) emit(true)
  }

  return {
    positions: new Float32Array(outPositions),
    normals: new Float32Array(outNormals),
    indices: new Uint32Array(outIndices)
  }
}

export function mergeMeshes(meshes: Mesh[]): Mesh {
  const vertexTotal = meshes.reduce((sum, m) => sum + m.positions.length, 0)
  const indexTotal = meshes.reduce((sum, m) => sum + m.indices.length, 0)
  const merged: Mesh = {
    positions: new Float32Array(vertexTotal),
    normals: new Float32Array(vertexTotal),
    indices: new Uint32Array(indexTotal)
  }
  let vertexOffset = 0
  let indexOffset = 0
  for (const mesh of meshes) {
    merged.positions.set(mesh.positions, vertexOffset)
    merged.normals.set(mesh.normals, vertexOffset)
    merged.indices.set(
      mesh.indices.map((i) => i + vertexOffset / 3),
      indexOffset
    )
    vertexOffset += mesh.positions.length
    indexOffset += mesh.indices.length
  }
  return merged
}
