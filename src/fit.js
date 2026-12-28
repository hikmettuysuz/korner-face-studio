// Coordinates are cm, +Y up, +Z toward the viewer. No video data in the template.
export const cols = 161,
  rows = 128,
  width = 1024,
  height = 768
export const clamp = (x, a, b) => Math.max(a, Math.min(x, b))
const ease = (a, b, x) => {
  const u = clamp((x - a) / (b - a), 0, 1)
  return u * u * (3 - 2 * u)
}
const axes = [0, 1, 2]
function system(n) {
  const A = Array.from({ length: n }, () => new Float64Array(n + 1))
  return {
    add(j, r, w) {
      for (let i = 0; i < n; i++) {
        for (let k = 0; k < n; k++) A[i][k] += w * j[i] * j[k]
        A[i][n] += w * j[i] * r
      }
    },
    solve(lambda) {
      for (let i = 0; i < n; i++) A[i][i] += lambda
      for (let i = 0; i < n; i++) {
        const d = A[i][i]
        for (let k = i; k <= n; k++) A[i][k] /= d
        for (let h = 0; h < n; h++)
          if (i !== h) {
            const m = A[h][i]
            for (let k = i; k <= n; k++) A[h][k] -= m * A[i][k]
          }
      }
      return A.map((row) => row[n])
    },
  }
}

export function project([yaw, pitch, roll, dx, dy, d, f]) {
  const cy = Math.cos(yaw),
    sy = Math.sin(yaw),
    cx = Math.cos(pitch),
    sx = Math.sin(pitch)
  const c = Math.cos(roll),
    s = Math.sin(roll)
  return ([x, y, z]) => {
    const a = cy * x + sy * (z - 8),
      b = -sy * x + cy * (z - 8)
    const h = cx * y - sx * b,
      scale = f / Math.max(4, d - sx * y - cx * b)
    return [(c * a - s * h + dx) * scale, (s * a + c * h + dy) * scale]
  }
}

export function fit(landmarks, obs, f) {
  const mid = (k) => (obs[33][k] + obs[263][k]) / 2
  const w = Math.hypot(obs[33][0] - obs[263][0], obs[33][1] - obs[263][1])
  if (w < f * 0.055) return null
  let p = [
    clamp(((obs[1][0] - mid(0)) * 1.6) / w, -1.15, 1.15),
    0,
    0,
    (mid(0) * 8) / w,
    (mid(1) * 8) / w - 3.5,
    clamp((f * 8) / w, 14, 140),
    f,
  ]
  for (let iter = 0; iter < 13; iter++) {
    const eq = system(6),
      base = project(p)
    const dif = p.slice(0, 6).map((_, k) => project(p.map((x, i) => (i === k ? x + 0.0001 : x))))
    for (let i = 0; i < 468; i += 2) {
      const x = landmarks[i],
        pred = base(x),
        delta = dif.map((fn) => fn(x))
      for (const k of [0, 1]) {
        const err = obs[i][k] - pred[k]
        eq.add(
          delta.map((q) => (q[k] - pred[k]) * 10000),
          err,
          1 / (1 + (err / (w * 0.06)) ** 2),
        )
      }
    }
    const change = eq.solve(0.01)
    p = change.map((v, k) => p[k] + clamp(v, k < 3 ? -0.32 : -12, k < 3 ? 0.32 : 12)).concat(f)
    p[5] = clamp(p[5], 10, 180)
  }
  const cam = project(p)
  const error =
    landmarks.reduce((s, x, i) => {
      const a = cam(x)
      return s + Math.hypot(a[0] - obs[i][0], a[1] - obs[i][1])
    }, 0) /
    468 /
    w
  return error < 0.135 && Math.abs(p[0]) < 1.38 && Math.abs(p[1]) < 0.7 ? { p, obs, error, cam } : null
}

export function select(samples, high = false) {
  const selected = []
  const targets = high
    ? [0, 0.14, 0.28, 0.42, 0.56, 0.7, 0.84, 0.98, 1.12, 1.26]
    : [0, 0.28, 0.56, 0.84, 1.12]
  for (const angle of targets.flatMap((a) => (a ? [a, -a] : [0]))) {
    const cost = (a) => Math.abs(a.p[0] - angle) + a.error * 1.6 + Math.abs(a.p[1]) * 0.16 + (a.penalty || 0)
    const best = samples.filter((a) => Math.abs(a.p[0] - angle) < 0.25).sort((a, b) => cost(a) - cost(b))[0]
    if (best && !selected.includes(best)) selected.push(best)
  }
  if (
    selected.length < 3 ||
    !selected.some((v) => Math.abs(v.p[0]) < 0.19) ||
    !selected.some((v) => v.p[0] < -0.48) ||
    !selected.some((v) => v.p[0] > 0.48)
  )
    throw Error('Ön ve iki yan açı gerekli. Başını sabit tutup telefonu iki kulağına kadar götür.')
  return selected
}

// Recover a shared 3D displacement per landmark from different camera rays.
// The regularizer limits depth changes when the views are nearly parallel.
function displacements(landmarks, views, prior = 0.18) {
  return landmarks.map((x, i) => {
    const eq = system(3)
    for (const { cam, obs, p } of views) {
      const pred = cam(x)
      const delta = axes.map((k) => cam(x.map((c, h) => (h === k ? c + 0.01 : c))))
      for (const k of [0, 1]) {
        const w = p[5] / p[6]
        const diff = (obs[i][k] - pred[k]) * w
        eq.add(
          delta.map((d) => (d[k] - pred[k]) * 100 * w),
          diff,
          1 / (1 + (diff / 0.48) ** 2),
        )
      }
    }
    // Nearby frames are correlated. Doubling the views must not halve the prior.
    return eq.solve(views.length * prior).map((x) => clamp(x, -0.64, 0.64))
  })
}
function neighbours([x, y, z], lm) {
  const top = []
  for (let i = 0; i < lm.length; i++) {
    const a = lm[i],
      d = (a[0] - x) ** 2 + (a[1] - y) ** 2 + (a[2] - z) ** 2
    if (top.length === 8 && top[7].d <= d) continue
    let j = top.length
    while (j > 0 && top[j - 1].d > d) {
      top[j] = top[j - 1]
      j--
    }
    top[j] = { d, i, w: 1 / (0.045 + d) ** 1.65 }
    if (top.length > 8) top.pop()
  }
  const sum = top.reduce((s, t) => s + t.w, 0)
  for (const t of top) t.w /= sum
  return top
}

// Smooth changes relative to the neutral head, not the nose or lip surface.
// Large residuals at the hairline can otherwise fold the forehead over the brow.
function relax(delta, n, rounds) {
  let buf = delta.slice()
  for (let step = 0; step < rounds; step++) {
    for (let i = cols + 1; i < cols * (rows - 1); i++) {
      if (i % cols === 0 || i % cols === cols - 1) continue
      for (let k = i * n; k < (i + 1) * n; k++) {
        buf[k] =
          delta[k] * 0.4 + 0.15 * (delta[k - n] + delta[k + n] + delta[k - cols * n] + delta[k + cols * n])
      }
    }
    delta.set(buf)
  }
}
export function reconstruct(template, views, neutral = template.points, prior = 0.72) {
  const { landmarks, points } = template
  const offset = displacements(landmarks, views, prior)
  const adjusted = landmarks.map((x, i) => x.map((v, k) => v + offset[i][k]))
  const residual = views.map(({ cam, obs }) => adjusted.map((x, i) => cam(x).map((v, k) => obs[i][k] - v)))
  const map = views.map(() => new Float32Array(points.length * 2))
  const delta = new Float32Array(points.length * 3)
  points.forEach((point, h) => {
    const [x, y, z] = point
    const near = neighbours(point, landmarks)
    const amount = ease(4, 0.9, Math.sqrt(near[0].d)) * ease(-9, -6, y)
    const q = point.map((v, k) => v + amount * near.reduce((s, t) => s + t.w * offset[t.i][k], 0))
    for (const k of axes) delta[h * 3 + k] = q[k] - neutral[h][k]
    views.forEach((_, j) => {
      for (const k of [0, 1]) {
        const error = near.reduce((s, t) => s + t.w * residual[j][t.i][k], 0)
        map[j][h * 2 + k] =
          amount *
          clamp(error, (-views[j].p[6] / views[j].p[5]) * 0.38, (views[j].p[6] / views[j].p[5]) * 0.38)
      }
    })
  })
  relax(delta, 3, 7)
  const mesh = neutral.map((p, i) => p.map((x, k) => x + delta[i * 3 + k]))
  for (let i = cols; i < mesh.length; i++) {
    const [x, y, z] = mesh[i]
    if (Math.abs(x) < 6 && z > 6 && y > -4 && y < 10) mesh[i][1] = Math.min(y, mesh[i - cols][1] - 0.13)
  }
  views.forEach(({ cam, w, h }, j) => {
    relax(map[j], 2, 5)
    mesh.forEach((q, i) => {
      const uv = cam(q)
      map[j][i * 2] += w * 0.5 + uv[0]
      map[j][i * 2 + 1] = h * 0.5 - uv[1] - map[j][i * 2 + 1]
    })
  })
  return { mesh, map }
}

function sample(view, x, y) {
  if (x < 1 || y < 1 || x >= view.w - 1 || y >= view.h - 1) return null
  const i = ((y | 0) * view.w + (x | 0)) * 4
  const d = view.data,
    j = i + view.w * 4,
    a = x % 1,
    b = y % 1
  return axes.map(
    (k) => (d[i + k] * (1 - a) + d[i + k + 4] * a) * (1 - b) + (d[j + k] * (1 - a) + d[j + k + 4] * a) * b,
  )
}
function mix(a, b, t) {
  return a.map((v, k) => v + (b[k] - v) * t)
}
export function paint({ mesh, map }, views, high) {
  const width = high ? 2048 : 1024,
    height = high ? 1536 : 768
  const front = views.find((v) => Math.abs(v.p[0]) < 0.19)
  const cheek = [50, 101, 205, 280, 330, 425]
    .map((i) => sample(front, front.w / 2 + front.obs[i][0], front.h / 2 - front.obs[i][1]))
    .filter(Boolean)
  if (cheek.length < 4) throw Error('Yüzünü kadrajın ortasında tut.')
  const skin = axes.map((k) => Math.round(cheek.reduce((s, c) => s + c[k], 0) / cheek.length))
  const texture = new Uint8Array(width * height * 3)
  for (let y = 0; y < height; y++)
    for (let x = 0; x < width; x++) {
      const u = (x + 0.5) / width,
        v = (y + 0.5) / height
      const col = u * (cols - 1),
        row = v * (rows - 1),
        i = (row | 0) * cols + (col | 0)
      const a = col % 1,
        b = row % 1
      function interp(arr, n, k) {
        const h = i * n + k,
          r = cols * n
        return (arr[h] * (1 - a) + arr[h + n] * a) * (1 - b) + (arr[h + r] * (1 - a) + arr[h + r + n] * a) * b
      }
      const t = (u - 0.5) * Math.PI * 2,
        angle = t - 0.42 * Math.sin(t),
        side = Math.abs(angle)
      const py = mesh[i][1]
      let color = skin
      // Feather into a procedural scalp and neck. Never copy a frame into the file.
      const mask = ease(1.27, 0.91, side) * ease(-8, -6.2, py) * ease(9.15, 7.3, py) * ease(0.8, 0.73, v)
      if (mask > 0) {
        const rgb = [0, 0, 0]
        let sum = 0
        for (let j = 0; j < views.length; j++) {
          const view = views[j]
          const diff = angle + view.p[0]
          const weight = Math.exp(
            -((diff / (high ? 0.133 : 0.21)) ** 2) -
              3 * view.error -
              4.5 * ease(0.76, 0.45, side) * Math.abs(view.p[0]),
          )
          if (weight < 0.003) continue
          const c = sample(view, interp(map[j], 2, 0), interp(map[j], 2, 1))
          if (!c) continue
          // Do not blend background into the forehead when a view misses the silhouette.
          if (
            view.mask &&
            py > 5 &&
            ![1, 2, 3].includes(view.mask[(interp(map[j], 2, 1) | 0) * view.w + (interp(map[j], 2, 0) | 0)])
          )
            continue
          for (let k = 0; k < 3; k++) rgb[k] += weight * c[k]
          sum += weight
        }
        if (sum)
          color = mix(
            color,
            rgb.map((c) => c / sum),
            mask,
          )
      }
      const start = (y * width + x) * 3
      for (let k = 0; k < 3; k++) texture[start + k] = Math.round(color[k])
    }
  return { mesh, skin, texture, high, width, height }
}

// Alternating bundle fit. All cameras see the same regularized identity.
// Fit the low-frequency shape first, then recover local residuals in reconstruct().
export async function identity(template, views, bytes, high, tick = async () => {}) {
  if (high) {
    // Solve for one focal length across the clip. Ignore candidates that
    // lose a view, and prefer the initial estimate if evidence is weak.
    let best = views.reduce((s, v) => s + v.error, 0)
    const focal = views[0].p[6]
    for (const scale of [0.8, 0.9, 1.1, 1.2]) {
      const trial = views.map((v) => fit(template.landmarks, v.obs, focal * scale))
      if (trial.some((v) => !v)) continue
      const cost = trial.reduce((s, v) => s + v.error, 0) + views.length * 0.025 * (scale - 1) ** 2
      if (cost < best) {
        best = cost
        trial.forEach((v, i) => Object.assign(views[i], v))
      }
    }
  }
  const count = high ? 100 : 24,
    steps = high ? 5 : 2
  const stride = 4 + 3 * (468 + template.points.length)
  if (bytes.byteLength !== stride * 100) throw Error('Yüz modeli eksik.')
  const reader = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength)
  const modes = Array.from({ length: count }, (_, i) => ({
    scale: reader.getFloat32(i * stride, true),
    data: new Int8Array(bytes.buffer, bytes.byteOffset + i * stride + 4, stride - 4),
  }))
  const basis = Array.from({ length: 468 * 3 }, (_, j) => modes.map((m) => m.scale * m.data[j]))
  let adjusted = template.landmarks,
    coeff = modes.map(() => 0)
  function deform(x, i) {
    return x.map((v, k) => {
      let sum = 0
      for (let j = 0; j < count; j++) sum += coeff[j] * modes[j].scale * modes[j].data[i * 3 + k]
      return v + clamp(sum, -1.15, 1.15)
    })
  }
  for (let iter = 0; iter < steps; iter++) {
    await tick(iter / steps)
    const delta = displacements(adjusted, views),
      eq = system(count)
    template.landmarks.forEach((point, i) => {
      for (const k of axes) {
        const err = delta[i][k]
        eq.add(basis[i * 3 + k], adjusted[i][k] + err - point[k], 1 / (1 + (err / 0.48) ** 2))
      }
    })
    coeff = eq.solve(3).map((x) => clamp(x, -2.7, 2.7))
    adjusted = template.landmarks.map(deform)
    for (const v of views) {
      const update = fit(adjusted, v.obs, v.p[6])
      if (update && update.error <= v.error * 1.12) Object.assign(v, update)
    }
  }
  const points = template.points.map((x, i) => deform(x, 468 + i))
  return reconstruct({ landmarks: adjusted, points }, views, template.points, high ? 1.05 : 0.72)
}
