import { isMainThread, parentPort } from 'node:worker_threads'
import { bakeVisibility, buildTree } from './bake'
import * as anatomy from '../../src/shared/lib/anatomy'
import type { Mesh } from './mesher'
import { dedupe, reduce, type BakedMesh } from './pack'
import { PARTS, type Part } from './parts'
import { mendNormals } from './surface'
import { placeWheel } from './wheels'

export type Job =
  | { kind: 'shape'; index: number; scale: number }
  | { kind: 'occluders'; meshes: Mesh[] }
  | { kind: 'light'; index: number; mesh: BakedMesh; samples: number }

export interface Done {
  index: number
  mesh: BakedMesh
}

export const onAxles = (mesh: Mesh): Mesh[] =>
  [1, -1].flatMap((side) => [
    placeWheel(
      mesh,
      [side * anatomy.FRONT_HUB, anatomy.FRONT_RADIUS, anatomy.FRONT_AXLE],
      [1, 1, 1],
      side < 0
    ),
    placeWheel(
      mesh,
      [side * anatomy.REAR_HUB, anatomy.REAR_RADIUS, anatomy.REAR_AXLE],
      [
        anatomy.REAR_WIDTH,
        anatomy.REAR_RADIUS / anatomy.FRONT_RADIUS,
        anatomy.REAR_RADIUS / anatomy.FRONT_RADIUS
      ],
      side < 0
    )
  ])

async function shape(part: Part, scale: number): Promise<BakedMesh> {
  const { uvs, ...mesh } = mendNormals(part.build(scale))
  const visibility = new Float32Array((mesh.positions.length / 3) * 4).fill(1)
  const whole = { ...mesh, visibility, ...(part.mapped && uvs ? { uvs } : {}) }
  return reduce(uvs ? dedupe(whole) : whole, Math.min(part.triangles * 3, 1e6), 0.0004)
}

let tree = buildTree([])

function light(part: Part, mesh: BakedMesh, samples: number): BakedMesh {
  const placed = part.wheel ? (onAxles(mesh)[0] ?? mesh) : mesh
  const visibility = bakeVisibility(
    part.set ? buildTree([mesh]) : tree,
    placed,
    samples,
    part.wheel ?? false
  )
  return { ...mesh, visibility }
}

async function answer(job: Job): Promise<Done | { index: -1 }> {
  if (job.kind === 'occluders') {
    tree = buildTree(job.meshes)
    return { index: -1 }
  }
  const part = PARTS[job.index]
  if (!part) throw new Error(`no part ${job.index}`)
  const mesh =
    job.kind === 'shape' ? await shape(part, job.scale) : light(part, job.mesh, job.samples)
  return { index: job.index, mesh }
}

if (!isMainThread)
  parentPort?.on('message', (job: Job) => {
    void answer(job).then((done) => parentPort?.postMessage(done, []))
  })
