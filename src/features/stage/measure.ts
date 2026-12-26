import {
  Box3,
  BoxGeometry,
  BufferAttribute,
  Color,
  Group,
  Mesh,
  Quaternion,
  ShaderMaterial,
  Vector3,
  type BufferGeometry
} from 'three'
import { FRONT_AXLE, REAR_AXLE } from '../../shared/lib/anatomy'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { createLettering, type Lettering } from './lettering'

interface CarSize {
  length: number
  width: number
  height: number
  wheelbase: number
  nose: number
  tail: number
}

export function measureCar(parts: Iterable<Mesh>): CarSize {
  const box = new Box3()
  const shell = new Box3()
  for (const mesh of parts) {
    if (/^(shell|carbon(Wing|Flap|Splitter|Diffuser)|glass)$/.test(mesh.name))
      box.expandByObject(mesh, true)
    if (mesh.name === 'shell') shell.expandByObject(mesh, true)
  }
  return {
    length: box.max.z - box.min.z,
    width: shell.max.x - shell.min.x,
    height: box.max.y,
    wheelbase: FRONT_AXLE - REAR_AXLE,
    nose: box.max.z,
    tail: box.min.z
  }
}

const WHITE = new Color(1.15, 1.12, 1.06)
const ORANGE = new Color(2.4, 0.42, 0.02)
const X = new Vector3(1, 0, 0)

function bar(
  from: Vector3,
  to: Vector3,
  thickness: number,
  start: number,
  end: number
): BufferGeometry {
  const span = to.clone().sub(from)
  const geometry = new BoxGeometry(span.length(), thickness, thickness)
  const position = geometry.getAttribute('position')
  const order = new Float32Array(position.count)
  const length = span.length()
  for (let i = 0; i < position.count; i++)
    order[i] = start + (position.getX(i) / length + 0.5) * (end - start)
  geometry.setAttribute('aOrder', new BufferAttribute(order, 1))
  geometry.applyQuaternion(new Quaternion().setFromUnitVectors(X, span.normalize()))
  const middle = from.clone().add(to).multiplyScalar(0.5)
  return geometry.translate(middle.x, middle.y, middle.z)
}

function ruler(
  from: Vector3,
  to: Vector3,
  lean: Vector3,
  stems: [Vector3, Vector3][],
  color: Color,
  gap = 0
) {
  const centre = from.clone().add(to).multiplyScalar(0.5)
  const part = to
    .clone()
    .sub(from)
    .normalize()
    .multiplyScalar(gap / 2)
  const slash = (at: Vector3) => bar(at.clone().sub(lean), at.clone().add(lean), 0.011, 0.92, 1)
  const material = new ShaderMaterial({
    uniforms: { uDraw: { value: 0 }, uColor: { value: color } },
    vertexShader: `
      attribute float aOrder;
      varying float vOrder;
      void main() {
        vOrder = aOrder;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }`,
    fragmentShader: `
      varying float vOrder;
      uniform float uDraw;
      uniform vec3 uColor;
      void main() {
        if (vOrder > uDraw || uDraw < 0.001) discard;
        gl_FragColor = vec4(uColor * (1.0 + 3.0 * exp(-(uDraw - vOrder) * 30.0) * step(uDraw, 0.999)), 1.0);
      }`
  })
  const mesh = new Mesh(
    mergeGeometries([
      bar(centre.clone().sub(part), from, 0.0065, 0, 0.92),
      bar(centre.clone().add(part), to, 0.0065, 0, 0.92),
      slash(from),
      slash(to),
      ...stems.map(([a, b]) => bar(a, b, 0.004, 0.3, 0.9))
    ]),
    material
  )
  return { mesh, material }
}

const millimetres = (metres: number): string =>
  `${String(Math.round(metres * 1000)).replace(/(\d)(\d{3})$/, '$1,$2')} mm`

const v = (x: number, y: number, z: number) => new Vector3(x, y, z)

export function createMeasures(size: CarSize) {
  const group = new Group()
  const flat = (
    text: string,
    [x, z]: [number, number],
    height: number,
    turn: number,
    color = WHITE
  ): Lettering => {
    const label = createLettering(text, height, color, 2.1)
    label.mesh.rotation.set(-Math.PI / 2, 0, turn)
    label.mesh.position.set(x, 0.006, z)
    return label
  }
  const half = size.width / 2
  const side = half + 0.42
  const middle = (size.nose + size.tail) / 2

  const long = {
    line: ruler(
      v(side, 0.012, size.nose),
      v(side, 0.012, size.tail),
      v(0.07, 0, 0.03),
      [
        [v(0.2, 0.012, size.nose), v(side + 0.14, 0.012, size.nose)],
        [v(half - 0.2, 0.012, size.tail), v(side + 0.14, 0.012, size.tail)]
      ],
      WHITE
    ),
    label: flat(millimetres(size.length), [side + 0.62, middle], 0.36, Math.PI / 2)
  }
  const base = {
    line: ruler(
      v(half + 0.16, 0.012, FRONT_AXLE),
      v(half + 0.16, 0.012, REAR_AXLE),
      v(0.05, 0, 0.022),
      [],
      ORANGE,
      0.86
    ),
    label: flat(
      millimetres(size.wheelbase),
      [half + 0.16, (FRONT_AXLE + REAR_AXLE) / 2],
      0.125,
      Math.PI / 2,
      ORANGE
    )
  }
  const tall = {
    line: ruler(
      v(half, 0.012, size.nose + 0.42),
      v(half, size.height, size.nose + 0.42),
      v(0, 0.03, 0.07),
      [[v(half * 0.4, size.height, -0.4), v(half, size.height, size.nose + 0.56)]],
      WHITE
    ),
    label: createLettering(millimetres(size.height), 0.24, WHITE)
  }
  tall.label.mesh.rotation.y = Math.PI / 2
  tall.label.mesh.position.set(half, size.height + 0.2, size.nose + 0.46 - tall.label.width / 2)
  const wide = {
    line: ruler(
      v(-half, 0.012, size.nose + 0.5),
      v(half, 0.012, size.nose + 0.5),
      v(0.03, 0, 0.07),
      [
        [v(-half, 0.012, 1.9), v(-half, 0.012, size.nose + 0.64)],
        [v(half, 0.012, 1.9), v(half, 0.012, size.nose + 0.64)]
      ],
      WHITE
    ),
    label: flat(millimetres(size.width), [0, size.nose + 1.02], 0.3, 0)
  }
  const all = { long, tall, wide, base }
  const upright = new Group()
  group.add(upright)
  for (const { line, label } of Object.values(all)) {
    const home = line === tall.line ? upright : group
    home.add(line.mesh)
    home.add(label.mesh)
  }

  function update(draws: Record<keyof typeof all, number>) {
    let any = false
    for (const key of ['long', 'tall', 'wide', 'base'] as const) {
      const { line, label } = all[key]
      const amount = draws[key]
      any ||= amount > 0.001
      line.mesh.visible = amount > 0.001
      if (line.material.uniforms['uDraw'])
        line.material.uniforms['uDraw'].value = Math.min(1, amount * 1.6)
      label.mesh.visible = amount > 0.3
      label.uniforms.uReveal.value = Math.max(0, amount * 1.6 - 0.6)
    }
    group.visible = any
  }
  const setTall = (isTall: boolean) => {
    upright.visible = !isTall
  }

  return { group, update, setTall }
}
