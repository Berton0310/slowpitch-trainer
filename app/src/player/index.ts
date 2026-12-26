import * as THREE from 'three'
import { OrbitControls } from 'three/addons/controls/OrbitControls.js'
import { Library, type Asset, type Framing, type Header, type Sex } from './asset'
import { paintMusclesSplit, paintSpot } from './paint'
import { Skin, type Weights } from './skin'

export { Library, readClip } from './asset'
export type { ClipHeader, Framing, Header, RigHeader, Sex } from './asset'
export { Skin } from './skin'
export type { Weights } from './skin'

export interface Mistake {
  id: string
  region: string
}

export type CameraPreset = 'home' | 'front' | 'side' | 'angle45'

export interface PlayerOptions {
  data: string
  /** Primary working muscle color (default Volt #E6F05A). */
  accent?: THREE.ColorRepresentation
  /** Synergist supporting muscle color (default Ice Blue #38BDF8). */
  synergist?: THREE.ColorRepresentation
  background?: THREE.ColorRepresentation | null
  onFrame?: (frame: number) => void
  onMuscle?: (muscle: number) => void
  onContextLost?: () => void
  onContextRestored?: () => void
}

const FOV = 6
const GOOD = 0x34d399 // Emerald
const BAD = 0xf87171 // Coral Red
const VOLT = 0xe6f05a // Volt Yellow
const ICE = 0x38bdf8 // Ice Blue
const AMBER = 0xffb020 // Amber (ankle / forefoot)
const STEEL = [0xd4dcde, 0xbac1c2]
const ease = (t: number) => t * t * (3 - 2 * t)
const still = () => typeof matchMedia !== 'undefined' && matchMedia('(prefers-reduced-motion: reduce)').matches

interface View {
  target: THREE.Vector3
  from: THREE.Vector3
  distance: number
}

interface Loaded {
  id: string
  skin: Skin
  group: THREE.Group
  body: THREE.BufferGeometry
  props: [joint: number | null, object: THREE.Object3D][]
  parts: THREE.Mesh[]
  rigid: THREE.Mesh[]
  ankleRing: THREE.Mesh | null
}

/**
 * Plays one exercise at a time in a single WebGL canvas.
 * Adapted for Platework v2 (MIT License, Copyright (c) 2026 Mustafa Cihat Aykaş).
 */
export class ExercisePlayer {
  readonly library: Library
  private readonly renderer: THREE.WebGLRenderer
  private readonly scene = new THREE.Scene()
  private readonly camera = new THREE.PerspectiveCamera(FOV, 1, 0.1, 200)
  private readonly controls: OrbitControls
  private readonly size: ResizeObserver
  private readonly paint = {
    tintA: { value: new THREE.Color(VOLT) },
    tintB: { value: new THREE.Color(ICE) },
    most: { value: 0.85 },
    gain: { value: 1 },
  }
  private readonly accent = new THREE.Color(VOLT)
  private readonly synergist = new THREE.Color(ICE)
  private readonly skins = new Map<Sex, Promise<THREE.Texture>>()
  private readonly onLost: (e: Event) => void
  private readonly onRestored: () => void
  private loaded: Loaded | null = null
  private request: AbortController | null = null
  private raf = 0
  private last = 0
  private clock = 0
  private running = true
  private suspended = false
  private musclesEnabled = true
  private ankleRingEnabled = false
  private weights: Weights = { good: 1 }
  private change: { from: Weights; to: string; time: number } | null = null
  private move: { from: View; to: View; time: number } | null = null
  private home: View | null = null
  private shares: number[] = []
  private muscle = 0
  private mistake: Mistake | null = null
  private wrong = false
  private pulseTime = 0
  speed = 1

  constructor(
    readonly canvas: HTMLCanvasElement,
    private readonly options: PlayerOptions,
  ) {
    this.library = new Library(options.data.replace(/\/$/, ''))
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'high-performance' })
    this.renderer.setPixelRatio(Math.min(2, devicePixelRatio || 1))
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping
    this.renderer.toneMappingExposure = 1.05

    this.setColors(options.accent ?? VOLT, options.background ?? null, options.synergist ?? ICE)

    // 3-point dark studio lighting + Volt-tinted rim light
    this.scene.add(new THREE.HemisphereLight(0xdce4f0, 0x1b2029, 1.35))
    const keyLight = new THREE.DirectionalLight(0xf3f7fc, 2.2)
    keyLight.position.set(-2.5, 5.2, 3.8)
    this.scene.add(keyLight)

    const fillLight = new THREE.DirectionalLight(0x9fb8d8, 0.95)
    fillLight.position.set(2.8, 2.0, 1.6)
    this.scene.add(fillLight)

    const rimLight = new THREE.DirectionalLight(0xe6f05a, 0.72)
    rimLight.position.set(1.8, 2.4, -3.4)
    this.scene.add(rimLight)

    this.controls = new OrbitControls(this.camera, canvas)
    this.controls.enablePan = false
    this.controls.enableZoom = false
    this.controls.enableDamping = true
    this.controls.dampingFactor = 0.08
    this.controls.autoRotateSpeed = 0.8
    // Keep vertical page scrolling usable on touch screens (OrbitControls sets touch-action: none in constructor)
    this.canvas.style.touchAction = 'pan-y'
    this.controls.addEventListener('start', () => {
      this.move = null
      this.controls.autoRotate = false
    })
    this.controls.addEventListener('change', () => this.wake())

    this.size = new ResizeObserver(() => this.resize())
    this.size.observe(canvas)

    this.onLost = (e) => {
      e.preventDefault()
      cancelAnimationFrame(this.raf)
      this.raf = 0
      this.options.onContextLost?.()
    }
    this.onRestored = () => {
      this.options.onContextRestored?.()
      this.resize()
      this.wake()
    }
    canvas.addEventListener('webglcontextlost', this.onLost)
    canvas.addEventListener('webglcontextrestored', this.onRestored)

    let down = [0, 0]
    canvas.addEventListener('pointerdown', (e) => (down = [e.clientX, e.clientY]))
    canvas.addEventListener('pointerup', (e) => {
      if (Math.hypot(e.clientX - down[0], e.clientY - down[1]) < 5) this.pick(e)
    })
  }

  get playing() {
    return this.running
  }

  get currentId() {
    return this.loaded?.id ?? null
  }

  get frame() {
    return Math.floor(this.clock)
  }

  get frames() {
    return this.loaded?.skin.frames ?? 0
  }

  get fps() {
    return this.loaded?.skin.clip.header.fps ?? 30
  }

  async load(id: string, sex: Sex, shares: number[] = [], opts?: { showAnkleRing?: boolean }) {
    this.request?.abort()
    const request = (this.request = new AbortController())
    const clip = await this.library.clip(id, sex, request.signal)
    const { rig, prop, stationary, pieces = [], rigid = [] } = clip.header
    const [bones, moving, fixed, texture, ...machine] = await Promise.all([
      this.library.rig(rig),
      prop ? this.library.equipment(prop) : null,
      stationary ? this.library.equipment(stationary) : null,
      this.texture(sex),
      ...[...pieces.map(([name]) => name), ...rigid].map((name) => this.library.equipment(name)),
    ])
    if (request.signal.aborted) return false
    const skin = new Skin(clip, bones)
    this.clear()

    const group = new THREE.Group()
    const body = new THREE.BufferGeometry()
    const count = skin.weld.length
    for (const [name, size] of [
      ['position', 3],
      ['normal', 3],
      ['paintA', 1],
      ['paintB', 1],
    ] as const) {
      body.setAttribute(name, new THREE.BufferAttribute(new Float32Array(count * size), size))
    }
    body.setAttribute('uv', new THREE.BufferAttribute(bones.array('uv', Uint16Array), 2, true))
    body.setIndex(new THREE.BufferAttribute(skin.indices, 1))
    const figure = new THREE.Mesh(body, this.skinMaterial(texture))
    figure.frustumCulled = false
    group.add(figure)

    if (fixed) group.add(equipment(fixed))
    const props: Loaded['props'] = []
    if (moving) {
      const mesh = equipment(moving)
      const joints = skin.propJoints.length ? skin.propJoints : [null]
      joints.forEach((joint, i) => props.push([joint, i ? mesh.clone() : mesh]))
      group.add(...props.map(([, object]) => object))
    }
    const parts: THREE.Mesh[] = []
    for (const part of clip.header.parts ?? []) {
      const mesh = primitive(part)
      group.add(mesh)
      if (part.length === 4) parts.push(mesh)
      else stretch(mesh, part, 4)
    }
    machine.forEach((asset, i) => {
      const mesh = equipment(asset)
      if (i < pieces.length) place(mesh, pieces[i].slice(1) as number[], 0)
      group.add(mesh)
    })
    const turning = rigid.length ? (group.children.slice(-rigid.length) as THREE.Mesh[]) : []

    // Circular studio plinth & contact shadows
    if (!clip.header.water) {
      group.add(studioPlinth())
      if (clip.header.shadows) group.add(floor(clip.header.shadows))
    } else {
      group.add(surface(clip.header.water))
    }

    // Optional amber forefoot / right ankle caution ring
    const ankleRing = makeAnkleRing()
    this.ankleRingEnabled = Boolean(opts?.showAnkleRing)
    ankleRing.visible = this.ankleRingEnabled
    group.add(ankleRing)

    this.scene.add(group)
    this.loaded = { id, skin, group, body, props, parts, rigid: turning, ankleRing }

    this.clock = 0
    this.last = 0
    this.weights = { good: 1 }
    this.change = this.move = this.mistake = null
    this.wrong = false
    this.muscle = 0
    this.shares = shares.slice()
    this.home = this.view(clip.header.camera)
    this.controls.autoRotate = false
    this.resize()
    this.look(this.home)
    this.draw()
    this.repaint()
    this.wake()
    return true
  }

  /** Releases active exercise geometry/materials while keeping the WebGL context alive. */
  clearClip() {
    this.request?.abort()
    this.request = null
    cancelAnimationFrame(this.raf)
    this.raf = 0
    this.last = 0
    this.clear()
    this.renderer.clear()
  }

  play() {
    this.running = true
    this.wake()
  }

  pause() {
    this.running = false
    this.wake()
  }

  setSuspended(suspended: boolean) {
    this.suspended = suspended
    if (suspended) {
      cancelAnimationFrame(this.raf)
      this.raf = 0
      this.last = 0
    } else {
      this.wake()
    }
  }

  setMusclesEnabled(enabled: boolean) {
    this.musclesEnabled = enabled
    this.repaint()
    this.wake()
  }

  setAnkleRing(enabled: boolean) {
    this.ankleRingEnabled = enabled
    if (this.loaded?.ankleRing) {
      this.loaded.ankleRing.visible = enabled
    }
    this.wake()
  }

  setCameraPreset(preset: CameraPreset) {
    if (!this.home) return
    const target = this.home.target
    const dist = this.home.distance
    if (preset === 'home') {
      this.go({ target: target.clone(), from: this.home.from.clone(), distance: dist })
      return
    }
    // Keep slight elevation (y ~ 0.16) so silhouette reads cleanly on dark studio floor
    const angleMap: Record<'front' | 'side' | 'angle45', number> = {
      front: 0,
      angle45: Math.PI / 4,
      side: Math.PI / 2,
    }
    const az = angleMap[preset]
    const elev = 0.16
    const from = new THREE.Vector3(Math.sin(az), elev, Math.cos(az)).normalize()
    this.go({ target: target.clone(), from, distance: dist })
  }

  seek(frame: number) {
    if (!this.frames) return
    this.clock = ((Math.round(frame) % this.frames) + this.frames) % this.frames
    this.draw()
    this.wake()
  }

  select(muscle: number) {
    this.muscle = muscle
    this.repaint()
    this.wake()
  }

  compare(mistake: Mistake | null, wrong = true) {
    if (!this.loaded) return
    const placeChanged = mistake?.id !== this.mistake?.id
    this.mistake = mistake
    this.wrong = Boolean(mistake) && wrong
    const to = this.wrong ? mistake!.id : 'good'
    if (still()) {
      this.change = null
      this.weights = { [to]: 1 }
      this.draw()
    } else if (this.weights[to] !== 1) {
      this.change = { from: { ...this.weights }, to, time: 0 }
    } else {
      this.change = null
    }
    if (placeChanged) {
      const guide = mistake && this.loaded.skin.clip.header.guides?.[mistake.id]
      const view = guide ? this.view(guide) : this.home
      if (view) this.go(view)
    }
    this.repaint()
    this.wake()
  }

  setColors(
    accent: THREE.ColorRepresentation,
    background: THREE.ColorRepresentation | null,
    synergist: THREE.ColorRepresentation = ICE,
  ) {
    this.accent.set(accent)
    this.synergist.set(synergist)
    this.scene.background = background === null ? null : new THREE.Color(background)
    this.repaint()
    this.wake()
  }

  renderNow() {
    this.renderer.render(this.scene, this.camera)
  }

  dispose() {
    this.request?.abort()
    cancelAnimationFrame(this.raf)
    this.size.disconnect()
    this.controls.dispose()
    this.canvas.removeEventListener('webglcontextlost', this.onLost)
    this.canvas.removeEventListener('webglcontextrestored', this.onRestored)
    this.clear()
    for (const skin of this.skins.values()) void skin.then((t) => t.dispose())
    this.renderer.dispose()
  }

  private clear() {
    if (!this.loaded) return
    this.scene.remove(this.loaded.group)
    this.loaded.group.traverse((object) => {
      if (!(object instanceof THREE.Mesh)) return
      object.geometry.dispose()
      for (const material of [object.material].flat() as THREE.Material[]) {
        if (material instanceof THREE.MeshBasicMaterial) material.map?.dispose()
        material.dispose()
      }
    })
    this.loaded = null
  }

  private texture(sex: Sex) {
    let skin = this.skins.get(sex)
    if (!skin) {
      skin = new THREE.TextureLoader().loadAsync(this.library.skin(sex)).then((texture) => {
        texture.colorSpace = THREE.SRGBColorSpace
        texture.flipY = false
        texture.needsUpdate = true
        texture.anisotropy = 4
        return texture
      })
      skin.catch(() => this.skins.delete(sex))
      this.skins.set(sex, skin)
    }
    return skin
  }

  private skinMaterial(map: THREE.Texture) {
    // Desaturated cool graphite sculptural tone
    const material = new THREE.MeshStandardMaterial({
      map,
      color: 0x9aa4b2,
      roughness: 0.64,
      metalness: 0.08,
      side: THREE.DoubleSide,
    })
    material.onBeforeCompile = (shader) => {
      for (const [name, uniform] of Object.entries(this.paint)) shader.uniforms['paint_' + name] = uniform
      shader.vertexShader = shader.vertexShader
        .replace('#include <common>', '#include <common>\nattribute float paintA;\nattribute float paintB;\nvarying float vPaintA;\nvarying float vPaintB;')
        .replace('#include <begin_vertex>', '#include <begin_vertex>\nvPaintA = paintA;\nvPaintB = paintB;')
      shader.fragmentShader = shader.fragmentShader
        .replace(
          '#include <common>',
          '#include <common>\nvarying float vPaintA;\nvarying float vPaintB;\nuniform vec3 paint_tintA;\nuniform vec3 paint_tintB;\nuniform float paint_most, paint_gain;',
        )
        .replace(
          '#include <map_fragment>',
          `#include <map_fragment>
          float gray = dot(diffuseColor.rgb, vec3(0.299, 0.587, 0.114));
          diffuseColor.rgb = mix(diffuseColor.rgb, vec3(gray * 0.72), 0.72);
          float mA = smoothstep(0.0, 1.0, clamp(vPaintA * paint_gain, 0.0, 1.0));
          float mB = smoothstep(0.0, 1.0, clamp(vPaintB * paint_gain, 0.0, 1.0));
          diffuseColor.rgb = mix(diffuseColor.rgb, paint_tintB, paint_most * 0.78 * mB);
          diffuseColor.rgb = mix(diffuseColor.rgb, paint_tintA, paint_most * mA);`,
        )
    }
    return material
  }

  private repaint() {
    if (!this.loaded) return
    const { skin, body } = this.loaded
    const attrA = body.getAttribute('paintA') as THREE.BufferAttribute
    const attrB = body.getAttribute('paintB') as THREE.BufferAttribute
    const { tintA, tintB, most, gain } = this.paint

    const radius = this.mistake && skin.clip.header.guides?.[this.mistake.id]?.radius
    const spot = this.mistake && radius ? paintSpot(skin, this.mistake.region, radius) : null

    if (spot) {
      tintA.value.set(this.wrong ? BAD : GOOD)
      tintB.value.copy(this.synergist)
      most.value = 0.92
      gain.value = 1.25
      for (let i = 0; i < skin.weld.length; i++) {
        attrA.setX(i, spot[skin.weld[i]])
        attrB.setX(i, 0)
      }
    } else if (this.musclesEnabled) {
      const { primary, synergist } = paintMusclesSplit(skin, this.shares, this.muscle)
      tintA.value.copy(this.accent)
      tintB.value.copy(this.synergist)
      most.value = 0.86
      gain.value = 1.05
      for (let i = 0; i < skin.weld.length; i++) {
        const id = skin.weld[i]
        attrA.setX(i, primary[id])
        attrB.setX(i, synergist[id])
      }
    } else {
      for (let i = 0; i < skin.weld.length; i++) {
        attrA.setX(i, 0)
        attrB.setX(i, 0)
      }
    }
    attrA.needsUpdate = true
    attrB.needsUpdate = true
  }

  private draw() {
    if (!this.loaded) return
    const { skin, body, props, parts, rigid, ankleRing } = this.loaded
    skin.pose(this.frame, this.weights)
    const position = body.getAttribute('position').array as Float32Array
    const normal = body.getAttribute('normal').array as Float32Array
    for (let i = 0; i < skin.weld.length; i++) {
      const k = 3 * skin.weld[i]
      for (let c = 0; c < 3; c++) {
        position[3 * i + c] = skin.points[k + c]
        normal[3 * i + c] = skin.normals[k + c]
      }
    }
    body.getAttribute('position').needsUpdate = true
    body.getAttribute('normal').needsUpdate = true
    for (const [joint, object] of props) {
      if (joint === null) object.position.copy(skin.bar)
      else skin.hold(joint, object.position, object.quaternion)
    }
    parts.forEach((part, i) => stretch(part, skin.ends, 6 * i))
    rigid.forEach((part, i) => place(part, skin.places, 7 * i))

    if (ankleRing && ankleRing.visible) {
      // Track per-frame right foot/ankle centroid so ring is never buried under a step/footplate
      if (skin.rightFootCenter(head)) {
        ankleRing.position.set(head.x, head.y + 0.02, head.z)
      }
      const scale = 1 + 0.08 * Math.sin(this.pulseTime * 4)
      ankleRing.scale.set(scale, scale, 1)
      const mat = ankleRing.material as THREE.MeshBasicMaterial
      mat.opacity = 0.72 + 0.25 * (0.5 + 0.5 * Math.sin(this.pulseTime * 4))
    }

    this.options.onFrame?.(this.frame)
  }

  private wake() {
    if (this.suspended) return
    this.raf ||= requestAnimationFrame((time) => this.tick(time))
  }

  private tick(time: number) {
    this.raf = 0
    if (this.suspended) return
    const dt = Math.min(1 / 12, this.last ? (time - this.last) / 1000 : 0)
    this.last = time
    let stale = false
    if (this.loaded) {
      if (this.ankleRingEnabled && this.running && !still()) {
        this.pulseTime += dt
        stale = true
      }
      if (this.change) {
        const change = this.change
        change.time += dt
        const t = Math.min(1, change.time / 0.5)
        this.weights = Object.fromEntries(Object.entries(change.from).map(([k, w]) => [k, w * (1 - ease(t))]))
        this.weights[change.to] = (this.weights[change.to] ?? 0) + ease(t)
        if (t === 1) {
          this.weights = { [change.to]: 1 }
          this.change = null
        }
        stale = true
      }
      if (this.move) {
        const move = this.move
        move.time += dt
        const t = ease(Math.min(1, move.time / 0.38))
        this.look({
          target: move.from.target.clone().lerp(move.to.target, t),
          from: move.from.from.clone().lerp(move.to.from, t).normalize(),
          distance: move.from.distance + (move.to.distance - move.from.distance) * t,
        })
        if (t === 1) this.move = null
      }
      if (this.running) {
        const before = this.frame
        const rush = this.loaded.skin.rushes ? (this.weights.tempo ?? 0) : 0
        this.clock = (this.clock + dt * this.fps * this.speed * (1 + rush)) % this.frames
        stale ||= before !== this.frame
      }
      if (stale) this.draw()
      this.controls.update(dt)
    }
    this.renderer.render(this.scene, this.camera)
    if (this.loaded && (this.running || this.change || this.move)) this.wake()
    else this.last = 0
  }

  private view({ center, from, height, width }: Framing): View {
    const aspect = Math.max(0.5, this.camera.aspect || 1.6)
    const tall = Math.max(height, width / aspect) * 1.08
    return {
      target: new THREE.Vector3(...center),
      from: new THREE.Vector3(...from).normalize(),
      distance: tall / (2 * Math.tan(THREE.MathUtils.degToRad(FOV / 2))),
    }
  }

  private look({ target, from, distance }: View) {
    this.controls.target.copy(target)
    this.camera.position.copy(target).addScaledVector(from, distance)
    this.camera.lookAt(target)
  }

  private go(to: View) {
    if (still()) {
      this.look(to)
      this.wake()
      return
    }
    const from = this.camera.position.clone().sub(this.controls.target)
    const distance = from.length() || to.distance
    this.move = { from: { target: this.controls.target.clone(), from: from.normalize(), distance }, to, time: 0 }
    this.wake()
  }

  private resize() {
    const { clientWidth, clientHeight } = this.canvas
    if (!clientWidth || !clientHeight) return
    this.renderer.setSize(clientWidth, clientHeight, false)
    this.camera.aspect = clientWidth / clientHeight
    this.camera.updateProjectionMatrix()
    const header = this.loaded?.skin.clip.header
    if (header) {
      this.home = this.view(header.camera)
      const guide = this.mistake && header.guides?.[this.mistake.id]
      this.move = null
      this.look(guide ? this.view(guide) : this.home)
    }
    this.wake()
  }

  private pick(event: PointerEvent) {
    if (!this.loaded || !this.options.onMuscle) return
    const box = this.canvas.getBoundingClientRect()
    const ray = new THREE.Raycaster()
    ray.setFromCamera(
      new THREE.Vector2(((event.clientX - box.left) / box.width) * 2 - 1, 1 - ((event.clientY - box.top) / box.height) * 2),
      this.camera,
    )
    const { points, triangles, clip } = this.loaded.skin
    const [a, b, c, hit] = [0, 0, 0, 0].map(() => new THREE.Vector3())
    let nearest = Infinity
    let muscle = 0
    let start = 0
    clip.header.counts.forEach((size, group) => {
      for (let i = start; i < start + size; i += 3) {
        a.fromArray(points, 3 * triangles[i])
        b.fromArray(points, 3 * triangles[i + 1])
        c.fromArray(points, 3 * triangles[i + 2])
        if (!ray.ray.intersectTriangle(a, b, c, false, hit)) continue
        const distance = hit.distanceTo(ray.ray.origin)
        if (distance < nearest) {
          nearest = distance
          muscle = group
        }
      }
      start += size
    })
    this.options.onMuscle(muscle)
  }
}

function equipment(asset: Asset<Header>) {
  const geometry = new THREE.BufferGeometry()
  geometry.setAttribute('position', new THREE.BufferAttribute(asset.floats('positions'), 3))
  geometry.setAttribute('normal', new THREE.BufferAttribute(asset.floats('normals'), 3))
  geometry.setIndex(new THREE.BufferAttribute(asset.array('indices', Uint16Array), 1))
  let start = 0
  const materials = asset.header.colors.map((color, i) => {
    geometry.addGroup(start, asset.header.counts[i], i)
    start += asset.header.counts[i]
    // Slightly darker matte iron look for dark studio aesthetic
    const c = new THREE.Color(color).multiplyScalar(0.72)
    return new THREE.MeshStandardMaterial({ color: c, roughness: 0.52, metalness: 0.25, side: THREE.DoubleSide })
  })
  return new THREE.Mesh(geometry, materials)
}

function primitive([shape, width, depth, color]: number[]) {
  const geometry =
    shape === 0 ? new THREE.CylinderGeometry(0.5, 0.5, 1, 24) : shape === 1 ? new THREE.BoxGeometry() : new THREE.SphereGeometry(0.5, 24, 16)
  const roughness = STEEL.includes(color) ? 0.38 : 0.72
  const mesh = new THREE.Mesh(geometry, new THREE.MeshStandardMaterial({ color: new THREE.Color(color).multiplyScalar(0.8), roughness, metalness: STEEL.includes(color) ? 0.3 : 0.05 }))
  mesh.scale.set(width, 1, depth)
  return mesh
}

const up = new THREE.Vector3(0, 1, 0)
const head = new THREE.Vector3()
const tail = new THREE.Vector3()

function stretch(mesh: THREE.Mesh, ends: ArrayLike<number>, at: number) {
  tail.set(ends[at], ends[at + 1], ends[at + 2])
  head.set(ends[at + 3], ends[at + 4], ends[at + 5])
  const length = tail.distanceTo(head)
  mesh.visible = length > 0.0001
  if (!mesh.visible) return
  mesh.position.lerpVectors(tail, head, 0.5)
  mesh.scale.y = length
  mesh.quaternion.setFromUnitVectors(up, head.sub(tail).divideScalar(length))
}

function place(mesh: THREE.Mesh, at: ArrayLike<number>, i: number) {
  mesh.position.set(at[i], at[i + 1], at[i + 2])
  mesh.quaternion.set(at[i + 3], at[i + 4], at[i + 5], at[i + 6]).normalize()
}

function surface(height: number) {
  const water = new THREE.MeshStandardMaterial({ color: 0x38bdf8, roughness: 0.15, transparent: true, opacity: 0.25, depthWrite: false, side: THREE.DoubleSide })
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(1.6, 3.3), water)
  mesh.rotation.x = -Math.PI / 2
  mesh.position.y = height
  mesh.renderOrder = 5
  return mesh
}

function studioPlinth() {
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = 512
  const ctx = canvas.getContext('2d')!
  const cx = 256
  const cy = 256
  const grad = ctx.createRadialGradient(cx, cy, 40, cx, cy, 240)
  grad.addColorStop(0, 'rgba(38, 46, 60, 0.65)')
  grad.addColorStop(0.65, 'rgba(20, 24, 32, 0.32)')
  grad.addColorStop(1, 'rgba(11, 13, 16, 0)')
  ctx.fillStyle = grad
  ctx.fillRect(0, 0, 512, 512)

  ctx.strokeStyle = 'rgba(230, 240, 90, 0.16)'
  ctx.lineWidth = 2
  ctx.beginPath()
  ctx.arc(cx, cy, 152, 0, Math.PI * 2)
  ctx.stroke()

  ctx.strokeStyle = 'rgba(255, 255, 255, 0.08)'
  ctx.lineWidth = 1.5
  ctx.beginPath()
  ctx.arc(cx, cy, 198, 0, Math.PI * 2)
  ctx.stroke()

  const map = new THREE.CanvasTexture(canvas)
  const mesh = new THREE.Mesh(
    new THREE.PlaneGeometry(2.6, 2.6),
    new THREE.MeshBasicMaterial({ map, transparent: true, depthWrite: false }),
  )
  mesh.rotation.x = -Math.PI / 2
  mesh.position.y = -0.002
  return mesh
}

function makeAnkleRing() {
  // Torus stays legible from front, side, and 45° views; depthTest: false prevents occlusion by platforms/steps
  const geo = new THREE.TorusGeometry(0.115, 0.014, 12, 40)
  const mat = new THREE.MeshBasicMaterial({
    color: AMBER,
    transparent: true,
    opacity: 0.9,
    depthTest: false,
    depthWrite: false,
    side: THREE.DoubleSide,
  })
  const mesh = new THREE.Mesh(geo, mat)
  mesh.rotation.x = Math.PI / 2
  mesh.position.set(-0.14, 0.08, 0.04)
  mesh.renderOrder = 10
  return mesh
}

function floor(spots: [number, number, number, number][]) {
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = 512
  const ctx = canvas.getContext('2d')!
  for (const [x, z, radius, opacity] of spots) {
    const [cx, cy, r] = [(x + 1.25) * 204.8, (z + 1.25) * 204.8, radius * 204.8]
    const fade = ctx.createRadialGradient(cx, cy, 0, cx, cy, r)
    fade.addColorStop(0, `rgba(0, 0, 0, ${Math.min(0.85, opacity * 1.3)})`)
    fade.addColorStop(1, 'rgba(0, 0, 0, 0)')
    ctx.fillStyle = fade
    ctx.fillRect(0, 0, 512, 512)
  }
  const map = new THREE.CanvasTexture(canvas)
  const mesh = new THREE.Mesh(
    new THREE.PlaneGeometry(2.5, 2.5),
    new THREE.MeshBasicMaterial({ map, transparent: true, depthWrite: false }),
  )
  mesh.rotation.x = -Math.PI / 2
  mesh.position.y = 0.001
  return mesh
}
