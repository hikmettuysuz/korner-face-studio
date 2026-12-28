function preview({ mesh, texture }) {
  const canvas = $('preview'),
    gl = canvas.getContext('webgl2', { antialias: true })
  if (!gl) throw Error('3B önizleme için WebGL 2 destekli bir tarayıcı gerekli.')
  const program = gl.createProgram()
  for (const [type, body] of [
    [
      gl.VERTEX_SHADER,
      `in vec3 p;in vec2 uv;out vec2 v;uniform float turn;
  void main(){float c=cos(turn),s=sin(turn);v=uv;
  gl_Position=vec4((c*p.x+s*p.z)/19.,(p.y+2.6)/19.,(s*p.x-c*p.z)/32.,1.);}`,
    ],
    [
      gl.FRAGMENT_SHADER,
      `precision highp float;in vec2 v;out vec4 color;uniform sampler2D tex;
    void main(){color=texture(tex,v);}`,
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
  gl.useProgram(program)
  const verts = [],
    indices = []
  mesh.forEach(([x, y, z], i) => {
    const a = i % cols,
      b = Math.floor(i / cols)
    verts.push(x, y, z, a / (cols - 1), b / (rows - 1))
    if (a && b) indices.push(i - cols - 1, i - 1, i, i, i - cols, i - cols - 1)
  })
  for (const [target, data] of [
    [gl.ARRAY_BUFFER, new Float32Array(verts)],
    [gl.ELEMENT_ARRAY_BUFFER, new Uint16Array(indices)],
  ]) {
    gl.bindBuffer(target, gl.createBuffer())
    gl.bufferData(target, data, gl.STATIC_DRAW)
  }
  for (const [attr, n, off] of [
    ['p', 3, 0],
    ['uv', 2, 12],
  ]) {
    const loc = gl.getAttribLocation(program, attr)
    gl.enableVertexAttribArray(loc)
    gl.vertexAttribPointer(loc, n, gl.FLOAT, false, 20, off)
  }
  gl.bindTexture(gl.TEXTURE_2D, gl.createTexture())
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, width, height, 0, gl.RGB, gl.UNSIGNED_BYTE, texture)
  gl.generateMipmap(gl.TEXTURE_2D)
  gl.enable(gl.DEPTH_TEST)
  const loc = gl.getUniformLocation(program, 'turn')
  function draw() {
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT)
    gl.uniform1f(loc, (Number($('turn').value) * Math.PI) / 180)
    gl.drawElements(gl.TRIANGLES, indices.length, gl.UNSIGNED_SHORT, 0)
  }
  $('turn').oninput = draw
  canvas.onpointerdown = (e) => canvas.setPointerCapture(e.pointerId)
  canvas.onpointermove = (e) => {
    if (canvas.hasPointerCapture(e.pointerId)) {
      $('turn').value = +$('turn').value + e.movementX * 0.7
      draw()
    }
  }
  draw()
}
