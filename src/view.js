// The preview uses a procedural training kit and hair, never game assets.
let renderer
function preview({ mesh, texture, width, height, hair, line, style, eyes, iris }) {
  const canvas = $('preview'),
    gl = canvas.getContext('webgl2', { antialias: true })
  if (!gl) throw Error('3B önizleme için WebGL 2 destekli bir tarayıcı gerekli.')
  if (!renderer) renderer = createRenderer(gl, canvas)
  const verts = [],
    indices = []
  function surface(n, m, kind, point) {
    const first = verts.length / 6
    for (let b = 0; b < m; b++)
      for (let a = 0; a < n; a++) {
        const u = a / (n - 1),
          v = b / (m - 1),
          i = first + b * n + a
        verts.push(...point(u, v, b * n + a), u, v, kind)
        if (a && b) indices.push(i - n - 1, i - 1, i, i, i - n, i - n - 1)
      }
  }
  surface(cols, rows, 0, (_, v, i) => mesh[i])
  if (style) {
    // Follow this head's crown. Short, swept and waved cuts have distinct profiles.
    surface(241, 62, 1, (u, v) => {
      const t = (u - 0.5) * Math.PI * 2,
        a = t - 0.42 * Math.sin(t)
      const edge = scalp(line, Math.abs(a)) - 0.12 * Math.sin(a * 44) - 0.09 * Math.sin(a * 67)
      const x = u * (cols - 1),
        j = Math.min(cols - 2, Math.floor(x))
      let end = 1
      while (end < rows - 1 && mesh[end * cols + j][1] > edge) end++
      const idx = (end - 1) * cols + j
      const extent =
        end - 1 + clamp((mesh[idx][1] - edge) / Math.max(0.01, mesh[idx][1] - mesh[idx + cols][1]), 0, 1)
      const y = extent * v,
        r = Math.floor(y) * cols + j
      const p = mix(mix(mesh[r], mesh[r + 1], x - j), mix(mesh[r + cols], mesh[r + cols + 1], x - j), y % 1)
      const f = [0, 0.18, 0.95, 1.35, 1.9][style],
        fringe = ease(1, 0.75, v)
      const wave =
        style === 4
          ? 0.25 * Math.sin(a * 21 + v * 16)
          : 0.16 * Math.sin(a * 34 - v * 7) + 0.095 * Math.cos(a * 57 + v * 5)
      const lift = f * (1 + wave * v + 0.48 * Math.cos(a * 2) * v + 0.42 * Math.sin(a * 4) * v) * fringe
      return [
        p[0] * (1 + lift * 0.07) + (style === 3 ? 1.8 * fringe * (1 - v) : 0),
        p[1] + lift * (1 - v * 0.65),
        p[2] * (1 + 0.072 * lift),
      ]
    })
  }
  surface(129, 41, 2, (u, v) => {
    const a = 2 * Math.PI * (u - 0.5),
      f = ease(0, 0.68, v),
      front = Math.max(0, Math.cos(a))
    return [
      (6.4 + 16 * f) * Math.sin(a),
      -11.2 - 15 * v - 2.8 * front ** 4 * (1 - f),
      0.6 + (6.6 + 6.6 * f) * Math.cos(a),
    ]
  })
  renderer({ verts, indices, texture, width, height, hair, iris, eyes, style })
}
function createRenderer(gl, canvas) {
  const program = gl.createProgram()
  for (const [type, body] of [
    [
      gl.VERTEX_SHADER,
      `in vec3 p;in vec2 uv;in float kind;out vec2 v;out vec3 pos;flat out int part;uniform float turn;
    void main(){
      float c=cos(turn),s=sin(turn);v=uv;part=int(kind);
      pos=vec3(c*p.x+s*p.z,p.y,c*p.z-s*p.x);
      gl_Position=vec4(pos.x/21.,(p.y+2.25)/21.,-pos.z/40.,1.);
    }`,
    ],
    [
      gl.FRAGMENT_SHADER,
      `precision highp float;in vec2 v;in vec3 pos;flat in int part;out vec4 color;
    uniform sampler2D tex;uniform float clockTime,cut;uniform vec3 tint,iris;uniform vec4 eyeL,eyeR;
    vec3 face(){
      vec4 e=v.x<.5?eyeL:eyeR;
      vec2 d=(v-e.xy)/e.zw;
      float blink=1.-smoothstep(.0,.115,abs(mod(clockTime,5.3)-4.5));
      float zone=1.-smoothstep(.66,1.08,length(d));
      vec2 q=v;
      q.x+=e.z*.106*zone*sin(clockTime*1.35);
      q.y-=e.w*1.86*blink*zone;
      vec3 rgb=texture(tex,q).rgb;
      float ring=(1.-smoothstep(.2,.48,abs((q.x-e.x)/e.z)))*zone*(1.-blink);
      return mix(rgb,iris,.18*ring);
    }
    void main(){
      vec3 n=normalize(cross(dFdx(pos),dFdy(pos)));
      float light=.76+.30*max(0.,dot(n,normalize(vec3(-.4,.74,.85))))+.11*max(0.,n.z);
      vec3 c;
      if(part==0)c=face();
      else if(part==1){
        float u=v.x*6.283185;
        float k=u*195.+v.y*(cut==3.?60.:14.)+8.*sin(25.*u+v.y*9.)+15.*sin(6.*u-v.y*4.);
        float strand=.9+.14*sin(k)+.15*cos(k*.73)+.16*sin(u*51.-v.y*6.);
        c=tint*strand+vec3(.09,.08,.07)*pow(max(0.,n.y),5.);
      }else{
        float stripe=step(.51,fract(v.x*12.));
        c=mix(vec3(.05,.13,.175),vec3(.045,.31,.32),stripe);
        if(v.y<.14)c=vec3(.065,.115,.15);
        if(abs(v.y-.115)<.018||abs(v.y-.018)<.014)c=vec3(.74,.97,.55);
      }
      color=vec4(c*light,1.);
    }`,
    ],
  ]) {
    const sh = gl.createShader(type)
    gl.shaderSource(sh, '#version 300 es\n' + body)
    gl.compileShader(sh)
    if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) throw Error('3B çizim başlatılamadı.')
    gl.attachShader(program, sh)
    gl.deleteShader(sh)
  }
  gl.linkProgram(program)
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) throw Error('3B görüntü oluşturulamadı.')
  gl.useProgram(program)
  for (const target of [gl.ARRAY_BUFFER, gl.ELEMENT_ARRAY_BUFFER]) gl.bindBuffer(target, gl.createBuffer())
  for (const [attr, n, off] of [
    ['p', 3, 0],
    ['uv', 2, 12],
    ['kind', 1, 20],
  ]) {
    const loc = gl.getAttribLocation(program, attr)
    gl.enableVertexAttribArray(loc)
    gl.vertexAttribPointer(loc, n, gl.FLOAT, false, 24, off)
  }
  gl.bindTexture(gl.TEXTURE_2D, gl.createTexture())
  gl.enable(gl.DEPTH_TEST)
  const uniform = (k) => gl.getUniformLocation(program, k)
  const turn = uniform('turn'),
    clock = uniform('clockTime')
  let size = 0,
    last = -100
  const reduce = matchMedia('(prefers-reduced-motion: reduce)')
  function draw() {
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT)
    gl.uniform1f(turn, (Number($('turn').value) * Math.PI) / 180)
    gl.uniform1f(clock, reduce.matches ? 0 : performance.now() / 1000)
    gl.drawElements(gl.TRIANGLES, size, gl.UNSIGNED_SHORT, 0)
  }
  function animate(now) {
    if (!reduce.matches && now - last > 40) {
      draw()
      last = now
    }
    requestAnimationFrame(animate)
  }
  requestAnimationFrame(animate)
  $('turn').oninput = draw
  canvas.onpointerdown = (e) => canvas.setPointerCapture(e.pointerId)
  canvas.onpointermove = (e) => {
    if (canvas.hasPointerCapture(e.pointerId)) {
      $('turn').value = +$('turn').value + e.movementX * 0.7
      draw()
    }
  }
  return ({ verts, indices, texture, width, height, hair, eyes, iris, style }) => {
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(verts), gl.STATIC_DRAW)
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array(indices), gl.STATIC_DRAW)
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, width, height, 0, gl.RGB, gl.UNSIGNED_BYTE, texture)
    gl.generateMipmap(gl.TEXTURE_2D)
    gl.uniform3fv(
      uniform('tint'),
      hair.map((x) => x / 255),
    )
    gl.uniform3fv(
      uniform('iris'),
      iris.map((x) => x / 255),
    )
    gl.uniform4fv(uniform('eyeL'), eyes[0])
    gl.uniform4fv(uniform('eyeR'), eyes[1])
    gl.uniform1f(uniform('cut'), style)
    size = indices.length
    draw()
  }
}
