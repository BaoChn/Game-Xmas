import * as T from 'three'

// Cache the opaque scenery, including its depth. Animated models use the same
// perspective and are still occluded by the cabin, hearth and furniture.
export function moving(object) {
  object.traverse((child) => child.layers.set(1))
}

export class Scenery {
  constructor() {
    const depthTexture = new T.DepthTexture(1, 1)
    this.stage = new T.WebGLRenderTarget(1, 1, { depthTexture })
    this.graded = new T.WebGLRenderTarget(1, 1, { depthBuffer: false })
    this.stage.texture.colorSpace = T.SRGBColorSpace
    this.graded.texture.colorSpace = T.SRGBColorSpace
    this.lens = new T.OrthographicCamera(-1, 1, 1, -1, 0, 1)
    this.plane = new T.PlaneGeometry(2, 2)
    this.quad = new T.Mesh(this.plane)
    this.quad.frustumCulled = false
    const vertexShader = `
      varying vec2 coord;
      void main(){ coord=uv; gl_Position=vec4(position.xy,0.,1.); }
    `
    this.grade = new T.ShaderMaterial({
      vertexShader,
      uniforms: {
        image: { value: this.stage.texture },
        depthMap: { value: depthTexture },
        pitch: { value: new T.Vector2() },
        inside: { value: 0 },
      },
      fragmentShader: `
        varying vec2 coord;
        uniform sampler2D image,depthMap;
        uniform vec2 pitch;
        uniform float inside;
        // Near=10, far=12000. Compare in scene units, not screen-space depth.
        float depth(vec2 p){
          return 120000. / (12000. - texture2D(depthMap,p).r * 11990.);
        }
        void main(){
          vec3 col=texture2D(image,coord).rgb;
          float z=depth(coord);
          float shade=0.;
          vec3 bloom=vec3(0.);
          vec2 dir=vec2(.84,.5426);
          const mat2 turn=mat2(-.737,.676,-.676,-.737);
          for(int i=0;i<16;i++){
            vec2 delta=dir*(1.6+float(i)*.91)*pitch;
            float a=z-depth(coord+delta), b=z-depth(coord-delta);
            // Opposing samples ignore continuous slopes such as floors and roofs.
            float nearer=max(a,b);
            float concavity=a+b;
            shade+=smoothstep(6.,26.,concavity)*(1.-smoothstep(65.,310.,nearer));
            vec3 light=texture2D(image,coord+delta*1.75).rgb;
            bloom+=light*smoothstep(.52,.98,max(light.r,light.g));
            dir=turn*dir;
          }
          col*=1.-.52*shade/16.;
          col+=bloom*.016;
          // Cool moonlight, warmer highlights. Preserve detail in shadow.
          col=pow(max(col,0.),vec3(1.13,1.10,1.055));
          col*=mix(vec3(1.08,1.02,1.08),vec3(1.15,1.0,.85),inside);
          gl_FragColor=vec4(col,1.);
        }`,
      depthTest: false,
      depthWrite: false,
    })
    this.copy = new T.ShaderMaterial({
      vertexShader,
      uniforms: { image: { value: this.graded.texture }, depthMap: { value: depthTexture } },
      fragmentShader: `
        varying vec2 coord;
        uniform sampler2D image,depthMap;
        void main(){
          gl_FragDepth=texture2D(depthMap,coord).r;
          gl_FragColor=vec4(texture2D(image,coord).rgb,1.);
          #include <colorspace_fragment>
        }`,
      depthFunc: T.AlwaysDepth,
    })
    this.view = new T.Matrix4()
    this.projection = new T.Matrix4()
  }
  draw(renderer, scene, camera, game, revision) {
    const { width: w, height: h } = renderer.domElement
    const original = scene.background
    if (
      this.scene !== scene ||
      this.revision !== revision ||
      w !== this.stage.width ||
      h !== this.stage.height ||
      !this.view.equals(camera.matrixWorld) ||
      !this.projection.equals(camera.projectionMatrix)
    ) {
      this.scene = scene
      this.revision = revision
      this.view.copy(camera.matrixWorld)
      this.projection.copy(camera.projectionMatrix)
      this.stage.samples = game.config.quality === 0 ? 0 : 2
      this.stage.setSize(w, h)
      this.graded.setSize(w, h)
      const uniforms = this.grade.uniforms
      uniforms.pitch.value.set(h / 810 / w, 1 / 810)
      uniforms.inside.value = game.scene === 'room' ? 1 : 0
      renderer.setRenderTarget(this.stage)
      renderer.render(scene, camera)
      // The depth-of-field shader uses perspective depth. Keep the entire
      // orthographic playfield sharp, including treads and distant doors.
      const grade = !game.exploring && camera.isPerspectiveCamera
      if (grade) {
        renderer.setRenderTarget(this.graded)
        this.quad.material = this.grade
        renderer.render(this.quad, this.lens)
      }
      this.copy.uniforms.image.value = grade ? this.graded.texture : this.stage.texture
      renderer.setRenderTarget(null)
    }
    this.quad.material = this.copy
    renderer.render(this.quad, this.lens)
    renderer.autoClear = false
    scene.background = null
    camera.layers.set(1)
    renderer.render(scene, camera)
    camera.layers.set(0)
    scene.background = original
    renderer.autoClear = true
  }
  dispose() {
    for (const resource of [this.stage, this.graded, this.plane, this.copy, this.grade]) resource.dispose()
  }
}
