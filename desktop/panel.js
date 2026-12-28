// face-3d görüntüleyicisinin kendi modülü içinde, yalnız yerel kopyada çalışır.
function kornerPanel(v) {
  /*ENCODE*/
  const grid = null /*GRID*/
  const panel = document.createElement('details')
  panel.id = 'korner'
  panel.innerHTML = `
    <style>
    #korner{position:fixed;left:16px;top:16px;z-index:60;color:#f5fbfb;background:#142527f5;
      border:1px solid #48645f;border-radius:16px;font:14px/1.45 system-ui;box-shadow:0 10px 32px #0003}
    #korner summary{font-weight:650;cursor:pointer;padding:12px 16px;color:#c2f6d5}
    #korner article{width:min(280px,80vw);max-height:70vh;overflow:auto;padding:0 16px 14px;display:grid;gap:10px}
    #korner label,#korner section{display:flex;align-items:center;justify-content:space-between;gap:6px;margin:0;padding:0}
    #korner button,#korner select{background:#324949;border:none;border-radius:8px;color:inherit;padding:9px;cursor:pointer;font:inherit}
    #korner button:hover{background:#44615e}
    #korner #aktar{background:#b4f1c1;color:#102624;font-weight:650}
    #korner input[type=color]{width:40px;height:28px;border:none;padding:0;background:none;cursor:pointer}
    #korner small{font-size:12px;color:#bccdc7}
    #korner output{color:#d5f7c5;font-size:13px}
    </style>
    <summary>Korner · Kaydet ve aktar</summary>
    <article>
      <section><button id="kaydet">Ayarları kaydet</button><button id="ac">Ayarları aç</button></section>
      <input hidden type="file" id="dosya" accept=".klook">
      <small>.klook dosyasını bu modelde açarak düzenlemeye devam edebilirsin.</small>
      <section>Saç <input type="color" aria-label="Saç rengi" id="sac"><button id="sifirSac">Doğal</button></section>
      <section>Sakal <input type="color" aria-label="Sakal rengi" id="sakal"><button id="sifirSakal">Doğal</button></section>
      <small>Saç yalnızca önizlemede görünür. Oyunda karakterinin saçını ve rengini kullanırsın. Sakal ayrı kaydedilir.</small>
      <button id="aktar">Korner için .kface indir</button>
      <small>Yüz dosyanı özel tut. Karakter → Yüz → Yüz dosyası seç.</small>
      <output role="status"></output>
    </article>`
  if (grid.sparse || grid.partial) {
    panel.open = true
    const warning = document.createElement('small')
    warning.style.color = '#ffd8a1'
    warning.textContent = [
      grid.sparse && 'Yüzey ayrıntısı az. Burun ve çeneyi kontrol et.',
      grid.partial && 'Bir profil eksik. O taraftaki çene ve kulak tahmini.',
      'Gerekirse önden yumuşak ışıkta iki kulağı da gösterecek şekilde daha yavaş çek.'
    ].filter(Boolean).join(' ')
    panel.querySelector('article').prepend(warning)
  }
  document.body.append(panel)
  const el = id => panel.querySelector('#' + id)
  const say = s => { panel.querySelector('output').textContent = s }
  panel.onkeydown = e => e.stopPropagation()
  const rgb = s => [1,3,5].map(i => parseInt(s.slice(i,i+2),16))
  const hex = a => '#' + a.map(x => x.toString(16).padStart(2,'0')).join('')
  const colors = {sac:null, sakal:null}
  const natural = {}
  for (const [id,kind] of [['sac',0],['sakal',3]]) {
    const group = v.J.hair.groups.find(g => g.name === (kind ? 'beard' : 'scalp'))
    const dye = kind ? [1,1,1] : v.J.look.hairDye || [1,1,1]
    const base = group ? v.mean(v.pack.get(group.c0)) : [.04,.03,.02]
    natural[id] = hex(base.map((c,i) => Math.round(255*Math.sqrt(hold(.003,1,c*dye[i])))))
    function paint(value) {
      colors[id] = value
      el(id).value = value || natural[id]
      const tint = value ? rgb(value).map((x,i) => (x/255)**2/Math.max(.005,base[i])) : dye
      if (!kind) v.dye(tint)
      else for (const h of v.strands) if (h.kind === kind) h.u.uDye.value.set(...tint)
      v.dirty = 3
    }
    el(id).oninput = () => paint(el(id).value)
    el('sifir' + (kind ? 'Sakal' : 'Sac')).onclick = () => paint(null)
    paint(null)
  }

  function snapshot() {
    const {mood,strength,both,surface,follow,hair,light,wear} = v.state
    const face = Object.fromEntries(Object.keys(v.shape.slider).map(k => [k,[v.value(k,0),v.value(k,1)]]))
    return {format:'KLOOK1', mood,strength,both,surface,follow,hair,light,wear:{...wear}, face,
      set:{...v.set}, colors:{...colors}, camera:[...v.cam.position.toArray(),...v.ctl.target.toArray(),v.cam.fov]}
  }

  function restore(o) {
    // Dosyadan gelen anahtarları nesnelere kopyalama. Önce tüm alanları denetle.
    const check = ok => { if (!ok) throw Error('Ayar dosyası geçersiz veya uyumsuz.') }
    const between = (x,a,b) => Number.isFinite(x) && x >= a && x <= b
    check(o?.format === 'KLOOK1' && v.J.moods.some(m => m.key === o.mood) && v.J.light.sets.includes(o.light))
    check(['skin','clay','wire'].includes(o.surface) && between(o.strength,0,1.2))
    check(['both','follow','hair'].every(k => typeof o[k] === 'boolean'))
    check(Array.isArray(o.camera) && o.camera.length === 7 && o.camera.every(x => between(x,-1100,1100)) && between(o.camera[6],1,150))
    for (const k in colors) check(o.colors[k] === null || (typeof o.colors[k] === 'string' && /^#[0-9a-f]{6}$/.test(o.colors[k])))
    for (const k in v.items) check([0,1].includes(o.wear[k]))
    for (const [k,p] of Object.entries(PLAIN)) check(between(o.set[k],p.min,p.max))
    for (const [k,p] of Object.entries(v.shape.slider))
      check(Array.isArray(o.face[k]) && o.face[k].length === 2 && o.face[k].every(x => between(x,p.min,p.max)))
    v.setMood(o.mood,true)
    for (const k of ['strength','both','follow','hair','surface','light']) v.state[k] = o[k]
    for (const k in PLAIN) v.set[k] = o.set[k]
    for (const k in v.items) v.setWear(k,o.wear[k],true)
    for (const k in v.shape.slider) for (const side of [0,1]) {
      if (v.rest(k,side) !== o.face[k][side]) v.put(k,o.face[k][side],side)
    }
    for (const k in colors) {
      if (o.colors[k]) { el(k).value = o.colors[k]; el(k).oninput() }
      else el(k === 'sac' ? 'sifirSac' : 'sifirSakal').click()
    }
    v.fly = null
    v.moved = true
    v.cam.position.fromArray(o.camera)
    v.ctl.target.fromArray(o.camera,3)
    v.cam.fov = o.camera[6]
    v.ctl.maxDistance = Math.max(260,1.5*v.cam.position.distanceTo(v.ctl.target))
    v.lens()
    v.ctl.update()
    v.applyLight()
    v.key = null
  }

  function download(name,data) {
    const a = document.createElement('a')
    a.download = name
    a.href = URL.createObjectURL(new Blob([data],{type:'application/octet-stream'}))
    a.click()
    setTimeout(() => URL.revokeObjectURL(a.href),30000)
  }
  el('kaydet').onclick = () => {
    download('Korner.klook', JSON.stringify(snapshot()))
    say('Ayar dosyası hazır.')
  }
  el('ac').onclick = () => el('dosya').click()
  el('dosya').onchange = async e => {
    const f = e.target.files[0]
    e.target.value = ''
    if (!f) return
    try {
      if (f.size > 32768) throw Error()
      restore(JSON.parse(await f.text()))
      say('Ayarlar açıldı.')
    } catch { say('Ayar dosyası geçersiz veya uyumsuz.') }
  }

  // Oyuna bakış yönünü ve mimikleri taşı. Kamera ve lambalar yüzün parçası olmasın.
  function capture() {
    const before = snapshot()
    try {
      v.state.still = true
      v.state.surface = 'skin'
      v.state.hair = false
      for (const k in v.items) v.setWear(k,false,true)
      for (const [k,p] of Object.entries(PLAIN)) if (p.g === 'light' || p.g === 'head') v.set[k] = p.d
      v.set.grain = v.set.beard = 0
      v.setLight('Studio')
      v.own.uHairOn.value = 0
      v.key = null
      v.pose(0)
      const {pos,rest} = v.shape.part.skin
      const mesh = grid.mesh.map((xyz,i) => xyz.map((x,k) => {
        for (let j=i*4; j<i*4+4; j++) {
          const index = grid.ids[j]*3+k
          x += (pos[index]-rest[index])*grid.weights[j]
        }
        return x
      }))
      const side = 1280, radius = 65, span = 17
      const views = [-1.22,0,1.22].map(a => {
        const cam = new THREE.PerspectiveCamera(2*Math.atan(span/radius)/RAD,1,1,250)
        const s = Math.sin(a), c = Math.cos(a)
        cam.position.set(radius*s,0,radius*c)
        cam.lookAt(0,0,0)
        cam.updateMatrixWorld()
        return {cam,s,c}
      })
      const shoot = cam => v.shoot(side,side,cam).getContext('2d').getImageData(0,0,side,side).data
      for (const t of views) t.bare = shoot(t.cam)
      if (before.set.beard >= .15 && v.has.beard) {
        v.put('beard',before.set.beard)
        v.own.uHairOn.value = 0
        for (const t of views) t.full = shoot(t.cam)
      }
      if (v.r.getContext().isContextLost()) throw Error('Görüntü belleği yetersiz.')
      return bake(mesh,views,side,radius,span)
    } finally {
      v.state.still = false
      restore(before)
    }
  }
  function bake(mesh,views,side,radius,span) {
    const width = 2048, height = 1536
    const texture = new Uint8ClampedArray(width*height*3)
    const density = new Float32Array(512*384)
    const skin = v.J.look.skin.map(x => Math.round(255*Math.pow(hold(0,1,x),1/2.2)))
    const smooth = (a,b,x) => ease(hold(0,1,(x-a)/(b-a)))
    const beard = rgb(el('sakal').value)
    // Üç sanal kameradan yüzey konumuna göre örnek al. Alın ve ensede
    // arka planı taşımamak için en dış bantta doğal ten tonuna geç.
    const blend = (a,b,f) => a+(b-a)*f
    function sample(t,x,y,z,offset) {
      const q = side*.5*radius/(span*(radius-x*t.s-z*t.c))
      const px = side*.5+q*(x*t.c-z*t.s)-.5, py = side*.5-q*y-.5
      if (px<0 || px>=side-1 || py<0 || py>=side-1) return
      const i = ((py|0)*side+(px|0))*4, fx = px%1, fy = py%1
      const read = (a,j) => blend(blend(a[j],a[j+4],fx),blend(a[j+side*4],a[j+side*4+4],fx),fy)
      for (let k=0;k<3;k++) {
        const bare = read(t.bare,i+k)
        tmp[offset+k] = bare
        tmp[offset+3+k] = t.full && y<2 ? read(t.full,i+k) : bare
      }
    }
    const tmp = new Float32Array(12)
    for (let col=0;col<width;col++) {
      const u = (col+.5)/width, a = Math.abs(u-.5)*Math.PI*2
      const yaw = a-.42*Math.sin(a), sideWeight = smooth(.44,.9,yaw)
      const gx = u*160, edge = smooth(2.03,1.43,yaw)
      for (let row=0;row<height;row++) {
        const gy = (row+.5)/height*127, i = (gy|0)*161+(gx|0)
        const at = k => blend(blend(mesh[i][k],mesh[i+1][k],gx%1),blend(mesh[i+161][k],mesh[i+162][k],gx%1),gy%1)
        const x = at(0), y = at(1), z = at(2)
        const alpha = edge*smooth(-9,-6.8,y)*smooth(14,10,y)
        const j = (row*width+col)*3
        if (!alpha) { texture.set(skin,j); continue }
        if (sideWeight<1) sample(views[1],x,y,z,0)
        if (sideWeight>0) sample(views[u<.5?0:2],x,y,z,6)
        let dot = 0, norm = 0
        for (let k=0;k<3;k++) {
          const b = blend(tmp[k],tmp[k+6],sideWeight)
          const full = blend(tmp[k+3],tmp[k+9],sideWeight)
          texture[j+k] = blend(skin[k],b,alpha)
          dot += (full-b)*(beard[k]-b)
          norm += (beard[k]-b)**2
        }
        density[(row>>2)*512+(col>>2)] += alpha*hold(0,1,dot/Math.max(500,norm))/16
      }
    }
    return {mesh, texture, skin, style:0, hair:[0,0,0], line:88,
      eyes:grid.eyes, high:true,
      iris:v.J.look.iris.map(x => Math.round(255*(x <= .0031308 ? 12.92*x : 1.055*x**(1/2.4)-.055))),
      beard:{color:beard,mask:Uint8Array.from(density,x=>Math.round(x*255))}}
  }

  el('aktar').onclick = async () => {
    el('aktar').disabled = true
    say('3B yüz ve sakal katmanı hazırlanıyor…')
    try {
      await new Promise(resolve => setTimeout(resolve,60))
      const bytes = await encode(capture())
      download('Korner-Detay.kface',bytes)
      say('Yüz hazır. Düzenlemeye devam etmek için ayarları da kaydet.')
    } catch (e) {
      console.error(e)
      say('Aktarım tamamlanamadı. Görüntüyü ve ayarları kontrol et.')
    } finally { el('aktar').disabled = false }
  }
}
