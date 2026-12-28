// Mask categories come from the offline multiclass selfie model. Measure at
// multiple angles to avoid choosing a haircut based on one dark background.
function median(values) {
  return values.sort((a, b) => a - b)[Math.floor(values.length / 2)]
}
function palette(samples, fallback) {
  return samples.length ? axes.map((k) => Math.round(median(samples.map((c) => c[k])))) : fallback
}
function haircut(views) {
  const cuts = [],
    colors = []
  for (const v of views) {
    if (!v.mask || Math.abs(v.p[0]) > 0.75) continue
    const mid = v.obs[168],
      span = Math.hypot(...v.obs[33].map((x, k) => x - v.obs[263][k]))
    const top = [],
      line = []
    for (let i = -12; i <= 12; i++) {
      const x = Math.round(v.w / 2 + mid[0] + (span * i) / 20)
      if (x < 0 || x >= v.w) continue
      const strip = []
      for (let j = 7; j < 94; j++) {
        const y = Math.round(v.h / 2 - mid[1] - (span * j) / 50)
        if (y < 1 || y >= v.h - 1 || v.mask[y * v.w + x] !== 1) continue
        strip.push(j / 50)
        const rgb = sample(v, x, y)
        if (rgb) colors.push(rgb)
      }
      if (strip.length > 3) {
        top.push(strip.at(-1))
        if (Math.abs(i) < 7) line.push(strip[0])
      }
    }
    cuts.push({ top: median(top) || 0, line: median(line) || 0.58, coverage: top.length })
  }
  // A cropped crown in side views must not override a visible frontal hairline.
  const detected = cuts.filter((c) => c.coverage >= 3)
  const enough = detected.length >= Math.max(2, Math.ceil(cuts.length * 0.25))
  const stat = (k) => median(detected.map((c) => c[k])) || 0
  const style = !enough
    ? 0
    : stat('top') - stat('line') < 0.23
      ? 1
      : stat('line') < 0.39
        ? 3
        : stat('top') < 1.27
          ? 2
          : 4
  return {
    style,
    hair: palette(colors, [52, 40, 33]),
    line: clamp(Math.round(38 + (stat('line') || 0.58) * 86), 72, 109),
  }
}
function features(base, views, shape) {
  const { texture, width: w, height: h, skin } = base,
    v = views[0],
    map = shape.map[0]
  // Invert the front projection locally. Sub-cell interpolation keeps the
  // eyelids and brows aligned even for narrow eyes.
  function uv(index) {
    const x = v.w * 0.5 + v.obs[index][0],
      y = v.h * 0.5 - v.obs[index][1]
    let best = Infinity,
      at = 0
    for (let j = 30; j < 83; j++)
      for (let i = 43; i < 118; i++) {
        const k = 2 * (j * cols + i),
          d = (map[k] - x) ** 2 + (map[k + 1] - y) ** 2
        if (d < best) {
          best = d
          at = k
        }
      }
    const dx = Math.max(1, (map[at + 2] - map[at - 2]) / 2),
      dy = Math.max(1, (map[at + 2 * cols + 1] - map[at - 2 * cols + 1]) / 2)
    return [
      (((at / 2) % cols) + clamp((x - map[at]) / dx, -1, 1)) / (cols - 1),
      (Math.floor(at / 2 / cols) + clamp((y - map[at + 1]) / dy, -1, 1)) / (rows - 1),
    ]
  }
  const iris = []
  const eyes = [
    [33, 133, 159, 145, 468],
    [362, 263, 386, 374, 473],
  ].map(([l, r, t, b, i], side) => {
    const a = uv(l),
      d = uv(r),
      up = uv(t),
      down = uv(b)
    for (const f of views.filter((q) => Math.abs(q.p[0]) < 0.43)) {
      if (!f.obs[i]) continue
      for (let j = i + 1; j <= i + 4; j++) {
        const [x, y] = mix(f.obs[i], f.obs[j], 0.64)
        const c = sample(f, f.w / 2 + x, f.h / 2 - y)
        if (c) iris.push(c)
      }
    }
    return [
      clamp((a[0] + d[0]) / 2, side ? 0.52 : 0.37, side ? 0.63 : 0.48),
      clamp((up[1] + down[1]) / 2, 0.38, 0.53),
      clamp((d[0] - a[0]) * 0.48, 0.017, 0.05),
      clamp((down[1] - up[1]) * 0.54, 0.006, 0.023),
    ]
  })
  const brow = [
    [70, 63, 105, 66, 107, 46, 53, 52, 65, 55],
    [336, 296, 334, 293, 300, 285, 295, 282, 283, 276],
  ].flatMap((ids) => ids.map(uv))
  const lip = uv(13),
    nose = uv(2)
  const lum = (c) => 0.3 * c[0] + 0.59 * c[1] + 0.11 * c[2]
  const masks = [[], []],
    swatches = [[], []],
    total = [0, 0]
  for (let y = Math.floor(h * 0.28); y < h * 0.76; y++)
    for (let x = Math.floor(w * 0.29); x < w * 0.71; x++) {
      const u = x / w,
        z = y / h
      let m, region
      if (z < 0.48) {
        if (z > Math.min(...eyes.map((e) => e[1] - e[3] * 1.6))) continue
        let nearest = Infinity
        for (const [a, b] of brow) nearest = Math.min(nearest, ((a - u) / 0.015) ** 2 + ((b - z) / 0.01) ** 2)
        m = ease(2, 0.1, nearest)
        region = 0
      } else {
        const dx = Math.abs(u - lip[0]),
          dy = z - lip[1]
        const lips = ease(0.87, 1.3, Math.hypot(dx / 0.065, dy / 0.024))
        m = lips * ease(nose[1] + 0.003, nose[1] + 0.026, z) * ease(0.76, 0.68, z) * ease(0.19, 0.13, dx)
        region = 1
      }
      if (!m) continue
      const idx = 3 * (y * w + x),
        rgb = texture.subarray(idx, idx + 3)
      const amount = m * ease(0.08, 0.51, 1 - lum(rgb) / Math.max(1, lum(skin)))
      total[region] += m
      if (amount > 0.05) masks[region].push([idx, amount])
      if (amount > 0.5) swatches[region].push(rgb)
    }
  const hair = haircut(views)
  const accents = masks.map((pixels, i) => ({
    pixels,
    color: palette(swatches[i], hair.hair),
    density: clamp(pixels.reduce((sum, p) => sum + p[1], 0) / Math.max(1, total[i]), 0, 1),
  }))
  return { ...hair, eyes, iris: palette(iris, [78, 58, 43]), accents }
}
function groom(base, details, style, hair, levels, beardColor, layered = false) {
  const { width: w, height: h } = base,
    texture = base.texture.slice()
  const { line, eyes, iris, accents } = details
  // Korner shades the scalp dynamically when the player switches hairstyles.
  const mask = layered ? new Float32Array(512 * 384) : null
  for (let y = 0; !layered && y < h * 0.69; y++)
    for (let x = 0; x < w && style; x++) {
      const s = Math.abs(x / w - 0.5) * Math.PI * 2,
        a = s - 0.42 * Math.sin(s)
      const edge = scalp(line, a)
      const r = (y / h) * (rows - 1),
        i = Math.floor(r) * cols + Math.round((x / w) * (cols - 1))
      const py =
        base.mesh[i][1] * (1 - (r % 1)) + base.mesh[i + cols][1] * (r % 1) + 0.09 * Math.sin(x * 13.8)
      if (py < edge - 0.48) continue
      const j = 3 * (y * w + x),
        m = ease(edge - 0.48, edge + 0.28, py)
      const sheen = 0.79 + 0.17 * Math.sin(x * 11 + y * 0.47) + 0.08 * Math.sin(y * 31 - x)
      for (let k = 0; k < 3; k++)
        texture[j + k] = clamp(Math.round(texture[j + k] * (1 - m) + hair[k] * m * sheen), 0, 255)
    }
  accents.forEach(({ pixels, color, density }, n) => {
    for (const [i, strength] of pixels) {
      const x = (i / 3) % w,
        y = Math.floor(i / 3 / w)
      const strand = Math.sin((n ? x + y * 0.22 : y + x * 0.37) * 4.3 + Math.sin(y * 0.75 + x * 0.53))
      if (n === 1) {
        // Approximate the skin below dark stubble from the cheek. The lip
        // exclusion in features() keeps the mask off the mouth.
        const lift = strength * 0.86
        const opacity = clamp(lift * levels[1] * 1.25, 0, 1)
        if (layered) {
          const scale = w / 512
          mask[Math.floor(y / scale) * 512 + Math.floor(x / scale)] += opacity / (scale * scale)
        }
        for (let k = 0; k < 3; k++) {
          const skin = texture[i + k] * (1 - lift) + base.skin[k] * lift
          texture[i + k] = Math.round(layered ? skin : skin * (1 - opacity) + beardColor[k] * opacity)
        }
        continue
      }
      const weight = strength * levels[n] * (0.34 + density * 0.45)
      for (let k = 0; k < 3; k++)
        texture[i + k] = clamp(
          Math.round(texture[i + k] * (1 - weight) + weight * (color[k] * 0.68 + strand * 17)),
          0,
          255,
        )
    }
  })
  const beard = layered ? { color: beardColor, mask: Uint8Array.from(mask, (x) => Math.round(x * 255)) } : undefined
  return { ...base, texture, style, hair, line, eyes, iris, beard }
}
function scalp(line, a) {
  return line / 10 + 0.25 - 0.22 * Math.cos(a * 7) - 5.8 * ease(0.49, 1.43, a) - 6 * ease(1.56, 2.4, a)
}
