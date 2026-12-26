import type { Skin } from './skin'

/** Smooth weight propagation along the skin mesh so hands touching the torso don't pick up its color. */
function blurAlongSkin(skin: Skin, weights: Float32Array, share: Float32Array, passes = 5) {
  const { triangles } = skin
  const count = weights.length
  const next = new Float32Array(count)
  for (let pass = 0; pass < passes; pass++) {
    for (let i = 0; i < triangles.length; i += 3) {
      const sum = (weights[triangles[i]] + weights[triangles[i + 1]] + weights[triangles[i + 2]]) / 3
      for (let j = 0; j < 3; j++) next[triangles[i + j]] += sum
    }
    for (let i = 0; i < count; i++) weights[i] = next[i] * share[i]
    next.fill(0)
  }
  return weights
}

/**
 * How strongly each vertex of the seamless skin takes the muscle colour, from 0 to 1.
 * `opacity` has one number per muscle of the clip. `selected` is 0 for all muscles.
 */
export function paintMuscles(skin: Skin, opacity: number[], selected = 0) {
  const { triangles } = skin
  const count = skin.points.length / 3
  const weights = new Float32Array(count)
  const share = new Float32Array(count)
  let start = 0
  skin.clip.header.counts.forEach((size, group) => {
    const visible = group > 0 && (selected === 0 || selected === group)
    const t = Math.min(1, Math.max(0, (visible ? (opacity[group - 1] ?? 0) : 0) / 0.8))
    const level = t === 0 ? 0 : 0.5 - Math.sin(Math.asin(1 - 2 * t) / 3)
    for (let i = start; i < start + size; i++) {
      weights[triangles[i]] += level
      share[triangles[i]]++
    }
    start += size
  })
  for (let i = 0; i < count; i++) {
    share[i] = 1 / Math.max(1, share[i])
    weights[i] *= share[i]
  }
  return blurAlongSkin(skin, weights, share, 6)
}

/**
 * Splits muscle paint into two semantic channels:
 * - primary: muscles with share >= 0.7 (Volt #E6F05A)
 * - synergist: supporting muscles with share < 0.7 (Ice Blue #38BDF8)
 */
export function paintMusclesSplit(
  skin: Skin,
  shares: number[],
  selected = 0,
): { primary: Float32Array; synergist: Float32Array } {
  const { triangles } = skin
  const count = skin.points.length / 3
  const primary = new Float32Array(count)
  const synergist = new Float32Array(count)
  const share = new Float32Array(count)
  let start = 0

  skin.clip.header.counts.forEach((size, group) => {
    const visible = group > 0 && (selected === 0 || selected === group)
    const raw = visible ? (shares[group - 1] ?? 0) : 0
    const isPrimary = raw >= 0.7
    const t = Math.min(1, Math.max(0, raw))
    const level = t === 0 ? 0 : 0.5 - Math.sin(Math.asin(1 - 2 * t) / 3)
    for (let i = start; i < start + size; i++) {
      const idx = triangles[i]
      if (isPrimary) primary[idx] += level
      else synergist[idx] += level
      share[idx]++
    }
    start += size
  })

  for (let i = 0; i < count; i++) {
    const inv = 1 / Math.max(1, share[i])
    share[i] = inv
    primary[i] *= inv
    synergist[i] *= inv
  }

  return {
    primary: blurAlongSkin(skin, primary, share, 5),
    synergist: blurAlongSkin(skin, synergist, share, 5),
  }
}

/** Fades out from the marked spot of a mistake, measured along the skin of the current pose. */
export function paintSpot(skin: Skin, region: string, radius: number) {
  const { points: p, triangles, clip } = skin
  const count = p.length / 3
  const distance = new Float32Array(count).fill(Infinity)
  let frontier: number[] = []
  for (const side of ['L', 'R']) {
    if (clip.has(region + side)) frontier.push(...clip.array(region + side, Uint16Array))
  }
  if (!frontier.length) return null
  for (const i of frontier) distance[i] = 0
  const edges = Array.from({ length: count }, (): number[] => [])
  for (let i = 0; i < triangles.length; i += 3) {
    const [a, b, c] = triangles.subarray(i, i + 3)
    edges[a].push(b)
    edges[b].push(c)
    edges[c].push(a)
  }
  while (frontier.length) {
    const next: number[] = []
    for (const a of frontier) {
      for (const b of edges[a]) {
        const d = distance[a] + Math.hypot(p[3 * a] - p[3 * b], p[3 * a + 1] - p[3 * b + 1], p[3 * a + 2] - p[3 * b + 2])
        if (d < radius && d < distance[b]) {
          distance[b] = d
          next.push(b)
        }
      }
    }
    frontier = next
  }
  return distance.map((d) => Math.max(0, 1 - d / radius))
}
