import {
  BufferAttribute,
  CylinderGeometry,
  Group,
  InstancedBufferAttribute,
  InstancedMesh,
  Matrix4,
  Mesh,
  MeshPhysicalMaterial,
  type BufferGeometry,
  type Material
} from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { CELLS, MOTORS, PACK_BAYS, PACK_FLOOR, PACK_LAYER } from '../../shared/lib/anatomy'
import type { Detail } from './detail'
import { createCarbon, createPlain, createSpotlit, lightByStage } from './materials'
import type { Rig } from './rig'
import type { StageState } from './state'

const PITCH = 0.048
const CELL_RADIUS = 0.0215
const CELL_HEIGHT = 0.08
const LIFT = 0.17

const ROLL_CALL = [2, 3, 1, 0]

export type Nodes = Map<string, Mesh<BufferGeometry, Material>>

function openSky(geometry: BufferGeometry): BufferGeometry {
  const count = geometry.getAttribute('position').count
  const open = new Float32Array(count * 4)
  for (let i = 0; i < count; i++) open[i * 4] = 0.5
  geometry.setAttribute('_visibility', new BufferAttribute(open, 4))
  return geometry
}

function createCells(rig: Rig, uniforms: { uCharge: { value: number } }, detail: number) {
  const can = new CylinderGeometry(CELL_RADIUS, CELL_RADIUS, CELL_HEIGHT, detail)
  const terminal = new CylinderGeometry(
    CELL_RADIUS * 0.36,
    CELL_RADIUS * 0.4,
    0.004,
    Math.max(8, detail >> 1)
  )
  terminal.translate(0, CELL_HEIGHT / 2 + 0.002, 0)
  const geometry = openSky(mergeGeometries([can, terminal]))
  const lift = new Float32Array(CELLS)
  const order = new Float32Array(CELLS)
  const material = lightByStage(
    new MeshPhysicalMaterial({ roughness: 0.34, metalness: 0.75 }),
    rig,
    {
      key: 'cells',
      layer: 'chassis',
      uniforms,
      vertexDeclarations: `
      attribute float aLift;
      attribute float aOrder;
      uniform float uPack;
      varying vec3 vCell;
      varying float vOrder;`,
      vertex: `
      vCell = position;
      vOrder = aOrder;
      transformed.y += aLift * uPack;`,
      declarations: `
      uniform float uCharge;
      varying vec3 vCell;
      varying float vOrder;`,
      surface: `
      float radius = length(vCell.xz) / ${CELL_RADIUS.toFixed(4)};
      float top = smoothstep(0.0385, 0.0395, vCell.y);
      float sleeve = 1.0 - top;
      diffuseColor.rgb = mix(vec3(0.62, 0.61, 0.59), vec3(0.055, 0.055, 0.058), sleeve);
      float washer = top * smoothstep(0.42, 0.47, radius) * (1.0 - smoothstep(0.79, 0.84, radius));
      diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.03), washer);
      metalnessFactor = mix(0.95, 0.3, max(sleeve, washer));
      float depth = smoothstep(-0.05, 0.045, vCell.y);
      diffuseColor.rgb *= mix(0.12, 1.0, depth);
      float reached = uCharge * 1.25 - vOrder;
      float front = exp(-sq(reached * 14.0));
      float full = smoothstep(0.0, 0.12, reached);
      float pulse = 0.72 + 0.28 * sin(uTime * 2.2 - vOrder * 26.0);
      float ringGlow = top * smoothstep(0.8, 0.86, radius) * (1.0 - smoothstep(0.95, 1.0, radius));
      float band = sleeve * (1.0 - smoothstep(0.0015, 0.004, abs(vCell.y - 0.031)));
      vec3 glow = mix(vec3(1.0, 0.24, 0.01), vec3(1.0, 0.72, 0.42), front);
      totalEmissiveRadiance += glow * (ringGlow * 3.4 + band * 2.2 + washer * 0.1) * (full * pulse + front * 2.6);`
    }
  )
  const mesh = new InstancedMesh(geometry, material, CELLS)
  const matrix = new Matrix4()
  let index = 0
  for (const bay of PACK_BAYS)
    for (let layer = 0; layer < bay.layers; layer++)
      for (let row = 0; row < bay.rows; row++)
        for (let k = 0; k < bay.across; k++) {
          const x = bay.x + (k - (bay.across - 1) / 2 + (row % 2 === 0 ? -0.25 : 0.25)) * PITCH
          const z = bay.z + (row - (bay.rows - 1) / 2) * PITCH * 0.866
          matrix.makeTranslation(x, PACK_FLOOR + CELL_HEIGHT / 2 + layer * PACK_LAYER, z)
          mesh.setMatrixAt(index, matrix)
          lift[index] = 0.05 + layer * LIFT
          order[index] = (z + 1.02) / 1.9
          index++
        }
  geometry.setAttribute('aLift', new InstancedBufferAttribute(lift, 1))
  geometry.setAttribute('aOrder', new InstancedBufferAttribute(order, 1))
  mesh.frustumCulled = false
  return mesh
}

export function createDrivetrain(rig: Rig, nodes: Nodes, cellDetail: number, detail: Detail) {
  const group = new Group()
  const uniforms = { uCharge: { value: 0 } }

  const alloy = createPlain(rig, { color: '#5b5b5d', roughness: 0.42, metalness: 0.88 }, 'chassis')
  const dark = createPlain(rig, { color: '#1b1b1c', roughness: 0.5, metalness: 0.5 }, 'chassis')
  const carbon = createCarbon(rig, 'chassis')
  const copper = createPlain(rig, { color: '#e09a72', roughness: 0.34, metalness: 1 }, 'chassis')
  const cable = lightByStage(new MeshPhysicalMaterial({ color: '#ff4d00', roughness: 0.5 }), rig, {
    key: 'cable',
    layer: 'chassis',
    uniforms,
    vertexDeclarations: 'varying float vAlong;',
    vertex: 'vAlong = uv.x;',
    declarations: 'varying float vAlong;\nuniform float uCharge;',
    surface: `
      float pulse = fract(vAlong * 1.6 - uTime * 0.9);
      totalEmissiveRadiance += vec3(1.0, 0.42, 0.12) * (0.25 + 5.0 * exp(-sq((pulse - 0.5) / 0.07))) * uGhost;`
  })

  const take = (name: string, material: Material): Mesh | null => {
    const mesh = nodes.get(name)
    if (!mesh) return null
    mesh.material = material
    detail.track(name, mesh)
    return mesh
  }
  const add = (name: string, material: Material) => {
    const mesh = take(name, material)
    if (mesh) group.add(mesh)
    return mesh
  }
  add('chassisArms', alloy)
  add('chassisFrames', dark)
  add('chassisInverters', alloy)
  add('cables', cable)
  add('packTray', dark)
  const lid = add('packLid', carbon)
  const lidRest = lid?.position.y ?? 0

  const layered = (name: string, material: Material, offset: number) => {
    const source = take(name, material)
    if (!source) return []
    return [0, 1, 2].map((layer) => {
      const mesh = new Mesh(source.geometry, material)
      mesh.scale.copy(source.scale)
      mesh.position.copy(source.position)
      const rest = source.position.y + PACK_FLOOR + layer * PACK_LAYER + offset
      group.add(mesh)
      return { mesh, rest, lift: 0.05 + layer * LIFT + (offset < 0 ? -0.055 : 0.06) }
    })
  }
  const sheets = [
    ...layered('packPlate', alloy, -0.006),
    ...layered('packBars', copper, CELL_HEIGHT + 0.0055)
  ]

  const cells = createCells(rig, uniforms, cellDetail)
  group.add(cells)

  const inside = {
    motorRotor: createPlain(rig, { color: '#b4b3b0', roughness: 0.3, metalness: 1 }, 'solo'),
    motorMagnets: createPlain(rig, { color: '#2a2a2c', roughness: 0.34, metalness: 0.9 }, 'solo'),
    motorCoils: lightByStage(
      new MeshPhysicalMaterial({ color: '#ffae84', roughness: 0.27, metalness: 1 }),
      rig,
      {
        key: 'coils',
        layer: 'solo',
        surface: `
        float turns = vWorld.x * 2900.0;
        float keepTurns = (1.0 - smoothstep(0.8, 2.4, fwidth(turns)));
        normal = normalize(normal + (viewMatrix * vec4(cos(turns), 0.0, 0.0, 0.0)).xyz * 0.32 * keepTurns);
        diffuseColor.rgb *= mix(0.92, 0.76 + 0.24 * sin(turns), keepTurns);`
      }
    ),
    motorCores: createPlain(rig, { color: '#969593', roughness: 0.4, metalness: 0.95 }, 'solo'),
    motorShaft: createPlain(rig, { color: '#d3d2ce', roughness: 0.24, metalness: 1 }, 'solo')
  }

  interface Placed {
    holder: Group
    spread: number
    rest: number
    spins: boolean
  }

  const motors = MOTORS.map(([x, y, z], i) => {
    const motor = new Group()
    motor.position.set(x, y, z)
    const lit = { value: 0 }
    const layer = i === 0 ? 'solo' : 'motor'
    const bell = createSpotlit(
      rig,
      { color: '#9f9e9b', roughness: 0.36, metalness: 0.92 },
      layer,
      lit
    )
    const ring = createSpotlit(
      rig,
      { color: '#ff4d00', roughness: 0.34, metalness: 0.45 },
      layer,
      lit
    )
    const placed: Placed[] = []
    const put = (name: string, material: Material, rest: number, spread: number, spins = false) => {
      const source = nodes.get(name)
      if (!source) return
      const holder = new Group()
      const mesh = new Mesh(source.geometry, material)
      mesh.scale.copy(source.scale)
      mesh.position.copy(source.position)
      detail.track(name, mesh)
      holder.add(mesh)
      if (rest < 0) holder.rotation.y = Math.PI
      holder.position.x = rest
      motor.add(holder)
      placed.push({ holder, spread, rest, spins })
    }
    for (const side of [1, -1]) {
      put('motorBell', bell, side * 0.012, side * 0.36)
      if (i > 0) continue
      put('motorRotor', inside.motorRotor, side * 0.0215, side * 0.22, true)
      put('motorMagnets', inside.motorMagnets, side * 0.0215, side * 0.185, true)
    }
    if (i === 0) {
      put('motorCoils', inside.motorCoils, 0, 0)
      put('motorCores', inside.motorCores, 0, 0)
      put('motorShaft', inside.motorShaft, 0, 0.62, true)
    }
    put('motorRing', ring, 0, 0)
    group.add(motor)
    return { placed, lit, rank: ROLL_CALL.indexOf(i) }
  })

  let turn = 0

  function update(state: StageState, delta: number) {
    const shown = state.ghost > 0.001 || state.pack > 0.001
    group.visible = shown
    if (!shown) return
    uniforms.uCharge.value = state.charge
    if (lid) lid.position.y = lidRest + state.pack * 0.78
    for (const { mesh, rest, lift } of sheets) mesh.position.y = rest + lift * state.pack
    turn += delta * (2.2 + state.speed)
    for (const { placed, lit, rank } of motors) {
      lit.value = Math.min(1, Math.max(0, state.roll - rank)) * (1 - state.daylight)
      for (const { holder, rest, spread, spins } of placed) {
        holder.position.x = rest + (rank === ROLL_CALL.length - 1 ? spread * state.motor : 0)
        if (spins) holder.rotation.x = turn
      }
    }
  }

  return { group, update }
}
