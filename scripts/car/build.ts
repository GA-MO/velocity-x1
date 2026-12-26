import { mkdirSync, writeFileSync } from 'node:fs'
import { availableParallelism } from 'node:os'
import path from 'node:path'
import { Worker } from 'node:worker_threads'
import { bakeGround, buildTree } from './bake'
import {
  encodeGlb,
  encodeGreyPng,
  lighten,
  reduce,
  reduceEvenly,
  type BakedMesh,
  type Node
} from './pack'
import { PARTS } from './parts'
import { onAxles, type Done, type Job } from './worker'

const OUT = path.join(import.meta.dirname, '../../public/film')
const draft = process.argv.includes('--draft')
const scale = draft ? 1.7 : 1
const samples = draft ? 24 : 64

const crew = Array.from(
  { length: Math.max(2, availableParallelism() - 3) },
  () => new Worker(new URL('./worker.ts', import.meta.url))
)

const ask = (worker: Worker, job: Job): Promise<Done> =>
  new Promise((resolve, reject) => {
    worker.once('error', reject)
    worker.once('message', (done: Done) => {
      worker.off('error', reject)
      resolve(done)
    })
    worker.postMessage(job, [])
  })

async function share(jobs: Job[]): Promise<Done[]> {
  const queue = [...jobs]
  const done: Done[] = []
  const work = async (worker: Worker): Promise<void> => {
    const job = queue.shift()
    if (!job) return
    done.push(await ask(worker, job))
    return work(worker)
  }
  await Promise.all(crew.map(work))
  return done
}

const started = performance.now()
const since = () => `${((performance.now() - started) / 1000).toFixed(0).padStart(4)} s`
mkdirSync(OUT, { recursive: true })

const heavyFirst = PARTS.map((part, index) => ({ part, index })).toSorted(
  (a, b) => (b.part.triangles % 1e6) - (a.part.triangles % 1e6)
)
const shapes: BakedMesh[] = []
for (const { index, mesh } of await share(
  heavyFirst.map((part) => ({ kind: 'shape', index: part.index, scale }))
))
  shapes[index] = mesh
console.log(since(), 'shapes')

const spareRim = (name: string) => name.startsWith('rim') && name !== 'rimBlade'
const occluders = PARTS.flatMap((part, i) => {
  const mesh = shapes[i]
  if (!mesh || part.occludes === false || part.set || spareRim(part.name)) return []
  return part.wheel ? onAxles(mesh) : [mesh]
}).map(({ positions, normals, indices }) => ({ positions, normals, indices }))
await Promise.all(crew.map((worker) => ask(worker, { kind: 'occluders', meshes: occluders })))
console.log(
  since(),
  'occluders',
  occluders.reduce((sum, m) => sum + m.indices.length / 3, 0),
  'triangles'
)

const lit = await share(
  heavyFirst.flatMap(({ index }) => {
    const mesh = shapes[index]
    return mesh ? [{ kind: 'light' as const, index, mesh, samples }] : []
  })
)
await Promise.all(crew.map((worker) => worker.terminate()))
console.log(since(), 'light')

const ground = bakeGround(buildTree(occluders), draft ? 24 : 96)
writeFileSync(
  path.join(OUT, 'ground.png'),
  encodeGreyPng(ground.width, ground.height, ground.pixels)
)

const finish = async ({ index, mesh }: Done): Promise<Node[]> => {
  const part = PARTS[index]
  if (!part) return []
  const { name, triangles, glossy = false, error = 0.002 } = part
  const final = await (glossy ? reduceEvenly(mesh, triangles) : reduce(mesh, triangles, error))
  return [{ name, mesh: final, glossy, lighter: await lighten(final) }]
}
const nodes = (await Promise.all(lit.toSorted((a, b) => a.index - b.index).map(finish))).flat()
const file = await encodeGlb(nodes)
writeFileSync(path.join(OUT, 'x1.glb'), file)
for (const { name, mesh } of nodes) console.log(name.padEnd(18), mesh.indices.length / 3)
console.log(
  since(),
  `${(file.length / 1024).toFixed(0)} kB`,
  nodes.reduce((sum, n) => sum + n.mesh.indices.length / 3, 0),
  'triangles'
)
