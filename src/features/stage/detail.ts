import { Sphere, type BufferGeometry, type Mesh, type PerspectiveCamera } from 'three'

export interface Level {
  geometry: BufferGeometry
  edge: number
}

export function createDetail(levels: Map<string, Level[]>) {
  const tracked: { mesh: Mesh; levels: Level[]; bounds: Sphere }[] = []
  const sphere = new Sphere()

  function track(name: string, mesh: Mesh) {
    const own = levels.get(name)
    if (!own || own.length < 2) return
    mesh.geometry.computeBoundingSphere()
    tracked.push({ mesh, levels: own, bounds: mesh.geometry.boundingSphere ?? new Sphere() })
  }

  function choose(camera: PerspectiveCamera, rows: number, finest: number) {
    const focal = (camera.projectionMatrix.elements[5] * rows) / 2
    for (const { mesh, levels: own, bounds } of tracked) {
      sphere.copy(bounds).applyMatrix4(mesh.matrixWorld)
      const reach = Math.max(sphere.distanceToPoint(camera.position), camera.near)
      const enough = own.find(({ edge }) => (edge * focal) / reach > finest) ?? own.at(-1)
      if (enough) mesh.geometry = enough.geometry
    }
  }

  return { track, choose }
}

export type Detail = ReturnType<typeof createDetail>
