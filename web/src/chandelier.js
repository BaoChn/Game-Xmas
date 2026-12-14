import * as T from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'

// The fixture shares the cached, defocused room. A single transparent draw
// adds the live highlights to the same world coordinates in the near pass.
export function makeChandelier(room, scene) {
  const origin = new T.Vector3(19, 234, -1440)
  const brass = [],
    crystals = [],
    lights = []
  const tau = 2 * Math.PI
  const position = (a, y, r) => new T.Vector3(Math.sin(a) * r, y, Math.cos(a) * r)
  function glow(point, size, brightness, tone = 0) {
    lights.push([point, size, brightness, tone])
  }
  function loop(y, r, w) {
    brass.push(new T.TorusGeometry(r, w, 8, 50).rotateX(Math.PI / 2).translate(0, y, 0))
  }
  function arm(points, r = 7) {
    brass.push(new T.TubeGeometry(new T.CatmullRomCurve3(points), 14, r, 6))
  }
  function pendant(p, size, scale, angle) {
    // A double-cut pear pendant, with a narrow bevel around the girdle.
    const shape = [
      [0, -1],
      [0.61, -0.38],
      [0.62, -0.25],
      [0.27, 0.56],
      [0, 1],
    ].map(([r, h]) => new T.Vector2(size * r, size * h * scale))
    const crystal = new T.LatheGeometry(shape, 7)
      .rotateY(angle)
      .translate(...p.toArray())
      .toNonIndexed()
    crystal.computeVertexNormals()
    const normal = crystal.attributes.normal
    const colors = []
    for (let j = 0; j < normal.count; j++) {
      const edge = Math.abs(normal.getX(j) * 0.68 + normal.getY(j) * 0.56 + normal.getZ(j) * 0.47)
      const color = new T.Color(
        edge > 0.71 ? 0xffe3a5 : normal.getX(j) > 0.46 ? 0xffbb56 : normal.getY(j) < 0 ? 0x582322 : 0x6989a7,
      )
      colors.push(...color.toArray())
    }
    crystal.setAttribute('color', new T.Float32BufferAttribute(colors, 3))
    crystals.push(crystal)
  }

  // The upper double rail and two lower hoops support the pendants and swags.
  loop(0, 227, 12)
  loop(21, 227, 6)
  loop(-80, 137, 8)
  loop(-149, 49, 6)
  arm([new T.Vector3(0, 360, 0), new T.Vector3(0, 125, 0), new T.Vector3(0, -152, 0)], 14)
  for (let i = 0; i < 9; i++) {
    const a = ((i + 0.18) * tau) / 9
    const at = (r, y) => position(a, y, r)
    arm([at(12, 280), at(71, 147), at(137, 75), at(227, 6)], 5)
    arm([at(11, 11), at(125, -8), at(240, -8), at(297, 12), at(297, 48)], 7)
    const bulb = at(297, 99)
    brass.push(new T.CylinderGeometry(17, 22, 51, 10).translate(...at(297, 55).toArray()))
    pendant(bulb, 36, 1.13, a)
    glow(bulb, 232, 0.81)
    for (let j = 1; j < 7; j++) {
      const p = at(227 - 30 * j, 8 + 19 * j + j * j * 2.2)
      pendant(p, 16, 1, a)
      if (j % 2 === 0) glow(p, 77, 0.34, 1)
    }
    for (let j = 0; j < 3; j++) {
      const angle = a + (j * tau) / 27
      const p = position(angle, -33 - 12 * Math.cos(j * 2.1), 226)
      pendant(p, 30, 1.38, angle)
      glow(p, 118, 0.38 + Math.sin(i * 2 + j) * 0.22, j === 1 ? 1 : 0)
    }
    const lower = at(137, -111)
    pendant(lower, 35, 1.32, a)
    glow(lower, 123, 0.48, i % 4 === 0 ? 1 : 0)
    arm([at(227, -7), at(137, -80), at(49, -149)], 6)
  }
  const heart = new T.Vector3(0, -199, 0)
  pendant(heart, 51, 1.32, 0.7)
  glow(heart, 169, 0.81, 1)
  glow(new T.Vector3(0, 31, -60), 1570, 0.3, 2)
  const pool = new T.PointLight(0xff9a47, 2540000, 2810, 2)
  pool.position.set(-397, 155, -2212)
  room.add(pool)
  const fixture = new T.Group()
  fixture.position.copy(origin)
  room.add(fixture)
  fixture.add(
    new T.Mesh(
      mergeGeometries(brass),
      new T.MeshStandardMaterial({
        color: 0xffba49,
        metalness: 0.46,
        roughness: 0.3,
        emissive: 0x833a0d,
      }),
    ),
  )
  fixture.add(new T.Mesh(mergeGeometries(crystals), new T.MeshBasicMaterial({ vertexColors: true })))

  // Interleaved discs of warm light, with cooler fringes from the window.
  const pos = [],
    params = [],
    uv = []
  lights.forEach(([center, size, brightness, tone], i) => {
    for (const [u, v] of [
      [-1, -1],
      [1, -1],
      [1, 1],
      [-1, -1],
      [1, 1],
      [-1, 1],
    ]) {
      pos.push(...center.toArray())
      params.push(size, brightness, tone, i * 1.372)
      uv.push(u, v)
    }
  })
  const geo = new T.BufferGeometry()
  geo.setAttribute('position', new T.Float32BufferAttribute(pos, 3))
  geo.setAttribute('facet', new T.Float32BufferAttribute(params, 4))
  geo.setAttribute('uv', new T.Float32BufferAttribute(uv, 2))
  const time = { value: 0 }
  const material = new T.ShaderMaterial({
    uniforms: { time },
    depthWrite: false,
    transparent: true,
    blending: T.AdditiveBlending,
    vertexShader: `
      attribute vec4 facet;
      uniform float time;
      varying vec2 loc;
      varying vec3 beam;
      void main(){
        loc=uv;
        float glint=.5+.5*cos(facet.w+time*1.34+sin(facet.w*2.2+time*.84));
        beam=vec3(facet.y,facet.z,glint);
        vec4 p=modelViewMatrix*vec4(position,1.);
        p.xy+=uv*facet.x*.5;
        gl_Position=projectionMatrix*p;
      }
    `,
    fragmentShader: `
      varying vec2 loc;
      varying vec3 beam;
      void main(){
        vec2 p=abs(loc);
        float radius=length(p);
        float iris=max(p.y,dot(p,vec2(.866,.5)));
        float halo=pow(max(0.,1.-radius),3.);
        float glow=.82+beam.z*.26;
        float disc=1.-smoothstep(.15,.31,iris);
        vec3 warm=vec3(1.,.37,.04);
        vec3 col=warm*halo*.61;
        if(beam.y<1.5){
          vec3 core=beam.y>.5?vec3(.59,.85,1.):vec3(1.,.79,.44);
          float focus=1.-smoothstep(.02,.13,radius);
          col+=core*(disc*.53+focus*.46);
          col+=vec3(1.,.73,.38)*exp(-min(p.x,p.y)*25.)*halo*pow(beam.z,6.);
          // Lateral colour separation at the edges of the brightest highlights.
          col+=vec3(.12,.41,.69)*exp(-abs(iris-.24)*31.)*beam.z*max(0.,loc.x*3.);
          col+=vec3(.90,.36,.11)*exp(-abs(iris-.24)*31.)*beam.z*max(0.,-loc.x*3.);
        }
        gl_FragColor=vec4(col,beam.x*glow);
      }
    `,
  })
  const sparkle = new T.Mesh(geo, material)
  // The halo extends outside the centers used to form the bounding sphere.
  sparkle.frustumCulled = false
  sparkle.position.copy(origin)
  sparkle.renderOrder = -6
  sparkle.raycast = () => {}
  scene.add(sparkle)
  return (t) => {
    time.value = t
  }
}
