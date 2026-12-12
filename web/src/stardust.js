import * as T from 'three'

// Particles live in the miniature's own coordinates. One point cloud holds
// the branch tips, the spiral of sparks, ruby beads and rising motes.
export function stardust(origin, random) {
  const polar = [],
    attrs = []
  const tau = Math.PI * 2
  function dot(a, y, r, kind, size, brightness) {
    polar.push(a, y, r)
    attrs.push(kind, size, brightness, random())
  }

  // Softer interior lights provide depth when viewed against the window.
  for (let i = 0; i < 590; i++) {
    const y = 79 + random() * 421
    dot(random() * tau, y, Math.sqrt(random()) * (180 - y * 0.324), 4, 56 + random() * 41, random())
  }

  // Drooping sprays that curve upwards at the tips, in eight whorls.
  for (let tier = 0; tier < 8; tier++) {
    const spread = 188 - 21 * tier
    const count = 28 - tier * 2
    for (let j = 0; j < count; j++) {
      const a = ((j + 0.25 * random()) * tau) / count + tier * 1.76
      const y = 66 + 55 * tier + random() * 20
      const reach = spread * (0.87 + random() * 0.2)
      for (let k = 0; k < 32; k++) {
        const u = Math.sqrt(random())
        const r = 4 + reach * u
        const h = y + (1 - u) ** 2 * 99 + 9 * Math.sin(u * 6) + (random() - 0.5) * 31
        dot(
          a + u * 0.17 + (random() - 0.5) * 0.21,
          h,
          r,
          0,
          k === 0 ? 32 : 9 + 13 * random(),
          0.35 * u + random() * 0.65,
        )
      }
      if (j % 2 === 0) dot(a + 0.15, y - 6, reach, 2, 31 + 18 * random(), 0.8)
    }
  }

  // A continuous trail of gold dust winds around the outside of the branches.
  for (let i = 0; i < 980; i++) {
    const u = i / 980
    const y = 63 + 458 * u
    const radius = 213 - 195 * u
    const scatter = random() ** 3
    dot(
      u * tau * 4.45,
      y + (random() - 0.5) * 29 * scatter,
      radius + (random() - 0.5) * 24 * scatter,
      1,
      i % 23 ? 8 + random() * 10 : 53,
      random(),
    )
  }
  for (let i = 0; i < 305; i++)
    dot(tau * random(), 15 + random() * 520, random(), 3, 8 + 10 * random(), random())

  // Pack polar coordinates for the vertex shader. The four traits encode the
  // particle family, sprite diameter, brightness and independent flicker phase.
  const geo = new T.BufferGeometry()
  geo.setAttribute('position', new T.Float32BufferAttribute(polar, 3))
  geo.setAttribute('traits', new T.Float32BufferAttribute(attrs, 4))
  const uniforms = {
    clock: { value: 0 },
    power: { value: 0 },
    wave: { value: 0 },
    pulse: { value: 0 },
    pixels: { value: 1 },
  }
  const material = new T.ShaderMaterial({
    uniforms,
    transparent: true,
    depthWrite: false,
    vertexShader: `
      uniform float clock,power,wave,pulse,pixels;
      attribute vec4 traits;
      varying vec3 hue;
      varying vec3 light;
      void main() {
        float type=traits.x, value=traits.z, seed=traits.w;
        float phase=seed*6.283;
        float a=position.x;
        float y=position.y;
        float r=position.z;
        float twinkle=pow(.5+.5*sin(clock*(1.5+seed*3.)+phase*17.),7.);
        float petals=.5+.5*cos(5.*a+clock*1.62-y*.018);
        float burst=exp(-pow(abs(y-pulse)*.011,2.));
        float wind=clamp((wave-y+55.)*.009,0.,1.);
        float opacity=smoothstep(0.,.8,wind);
        float shimmer=.6+value*.31;
        if(type==3.){
          float drift=fract(position.y/550.+clock*(.07+value*.09));
          y=41.+drift*480.;
          r=205.-y*.27+position.z*66.;
          a+=clock*(.69+seed*.40);
          opacity*=smoothstep(.0,.15,min(drift,1.-drift))*(.48+twinkle);
          hue=mix(vec3(.22,1.,.86),vec3(1.,.78,.26),step(.45,value));
        } else if(type==1.){
          a+=clock*.83;
          y+=sin(a*2.+clock)*6.;
          r+=burst*17.+5.*sin(clock*1.7+y*.035);
          hue=mix(vec3(1.,.49,.075),vec3(1.,.89,.45),value);
          twinkle=max(twinkle,pow(.5+.5*cos(y*.094-clock*3.),10.));
        } else {
          a+=clock*.38+y*.001;
          y+=petals*(7.+power*13.)+burst*10.;
          r*=.94+petals*(.124+.108*power)+burst*(.14+.14*petals);
          hue=mix(vec3(.006,.32,.22),vec3(.3,1.,.72),value*value);
          if(type==4.) {
            hue=mix(vec3(.0,.085,.088),vec3(.0,.38,.28),value*value);
          }
          if(type==2.) {
            hue=vec3(1.,.045,.105);
            r+=9.;
          }
        }
        opacity*=1.-smoothstep(518.,541.,y);
        // Leave a gap under the glass even at maximum bloom.
        r=min(r,sqrt(max(1.,415.*415.-(y-275.)*(y-275.)))-103.);
        vec3 pos=vec3(sin(a)*r,y,cos(a)*r);
        vec4 view=modelViewMatrix*vec4(pos,1.);
        float scale=length(modelViewMatrix[0].xyz);
        float front=smoothstep(-65.,65.,(view.z-modelViewMatrix[3].z)/scale);
        float emphasis = type == 0. ? .45 : .81;
        opacity*=mix(1.-emphasis,1.,front);
        gl_Position=projectionMatrix*view;
        float size=traits.y*pixels*projectionMatrix[1][1]*.5*scale/gl_Position.w;
        size*=.83+.15*twinkle+.28*burst;
        gl_PointSize=max(1.,size);
        light=vec3(opacity*min(1.,size*.45),twinkle+burst,type);
        hue*=shimmer+.25*front+.16*burst;
      }`,
    fragmentShader: `
      varying vec3 hue;
      varying vec3 light;
      void main() {
        vec2 uv=gl_PointCoord*2.-1.;
        float r=length(uv);
        if(r>1.)discard;
        float glow=pow(1.-r,2.8);
        float flash=light.y;
        float flare=pow(1.-min(abs(uv.x),abs(uv.y)),28.)*(1.-r);
        float diamond=flare*min(1.,flash*1.5);
        float core=1.-smoothstep(.08,.34,r);
        vec3 color=hue;
        float alpha=core*.84+.48*glow;
        if(light.z==4.) {
          alpha=.47*pow(1.-r,2.);
        }else if(light.z==0.){
          color+=vec3(.57,.93,.69)*flash*core;
          alpha+=diamond*.82;
        }else if(light.z==2.){
          color+=vec3(.4,.15,.08)*core;
          color+=vec3(1.,.8,.5)*(1.-smoothstep(.02,.15,length(uv+vec2(.07))));
          alpha+=glow*.46+.47*diamond;
        }else{
          color+=vec3(.23,.34,.57)*(core+diamond);
          alpha+=glow*.65+diamond;
        }
        gl_FragColor=vec4(color,clamp(alpha,0.,1.)*light.x);
      }`,
  })
  const sparks = new T.Points(geo, material)
  const viewport = new T.Vector4()
  sparks.visible = false
  sparks.frustumCulled = false
  sparks.raycast = () => {}
  sparks.renderOrder = 1
  sparks.onBeforeRender = (renderer) => {
    renderer.getCurrentViewport(viewport)
    uniforms.pixels.value = viewport.w
  }
  origin.add(sparks)

  return (time, energy, height, pulse) => {
    sparks.visible = height > 0
    uniforms.clock.value = time
    uniforms.power.value = energy
    uniforms.wave.value = height
    uniforms.pulse.value = pulse
  }
}
