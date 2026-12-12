// Renderer + post stack: bloom, then a final grade pass that also carries the
// drunk / trip effects (Shady Eddie's merchandise).
import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { Pass, FullScreenQuad } from 'three/addons/postprocessing/Pass.js';

// Feedback trails: each frame keeps a fading ghost of the last ones (trip effect).
class TrailPass extends Pass {
  constructor() {
    super();
    const o = { type: THREE.HalfFloatType };
    this.a = new THREE.WebGLRenderTarget(1, 1, o); this.b = new THREE.WebGLRenderTarget(1, 1, o);
    this.mat = new THREE.ShaderMaterial({
      uniforms: { tCur: { value: null }, tPrev: { value: null }, uDamp: { value: 0.8 }, uTime: { value: 0 }, uZoom: { value: 0 } },
      vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.0); }',
      fragmentShader: `uniform sampler2D tCur, tPrev; uniform float uDamp, uTime, uZoom; varying vec2 vUv;
        vec3 hue(vec3 c, float a){ const vec3 k = vec3(0.57735); float ca = cos(a); return c*ca + cross(k,c)*sin(a) + k*dot(k,c)*(1.0-ca); }
        void main(){
          vec3 cur = texture2D(tCur, vUv).rgb;
          vec2 pu = 0.5 + (vUv-0.5)*(1.0 - uZoom*0.012) + vec2(sin(uTime*0.7), cos(uTime*0.5))*0.0015*uZoom;
          vec3 prev = hue(texture2D(tPrev, pu).rgb, 0.12);
          gl_FragColor = vec4(max(cur, prev*uDamp), 1.0);
        }`,
    });
    this.copy = new THREE.MeshBasicMaterial(); this.fsq = new FullScreenQuad(this.mat);
  }
  setSize(w, h) { this.a.setSize(w, h); this.b.setSize(w, h); }
  render(renderer, writeBuffer, readBuffer) {
    this.mat.uniforms.tCur.value = readBuffer.texture; this.mat.uniforms.tPrev.value = this.b.texture;
    renderer.setRenderTarget(this.a); this.fsq.render(renderer);
    this.fsq.material = this.copy; this.copy.map = this.a.texture;
    renderer.setRenderTarget(this.renderToScreen ? null : writeBuffer); this.fsq.render(renderer);
    this.fsq.material = this.mat;
    [this.a, this.b] = [this.b, this.a];
  }
}

const GradeShader = {
  uniforms: {
    tDiffuse: { value: null },
    uTime: { value: 0 },
    uRes: { value: new THREE.Vector2(1, 1) },
    uTrip: { value: 0 },      // 0..1 drug intensity
    uDrunk: { value: 0 },     // 0..1 alcohol intensity
    uHurt: { value: 0 },
    uDeath: { value: 0 },     // death: the picture drains to grey      // red flash / desaturate on damage
    uGrain: { value: 0.055 },
    uVignette: { value: 0.42 },
    uAberr: { value: 0 },
    uFlash: { value: 0 },     // white muzzle/explosion flash
    uKaleido: { value: 0 }, uMelt: { value: 0 }, uNeon: { value: 0 }, uInvert: { value: 0 }, uTunnel: { value: 0 }, uSwirl: { value: 0 },
    uDay: { value: 0 },
  },
  vertexShader: /* glsl */`
    varying vec2 vUv;
    void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }`,
  fragmentShader: /* glsl */`
    uniform sampler2D tDiffuse; uniform float uTime, uTrip, uDrunk, uHurt, uDeath, uGrain, uVignette, uAberr, uFlash, uKaleido, uMelt, uNeon, uInvert, uTunnel, uSwirl, uDay;
    uniform vec2 uRes; varying vec2 vUv;
    float hash(vec2 p){ p = fract(p*vec2(123.34,456.21)); p += dot(p,p+45.32); return fract(p.x*p.y); }
    vec3 hueShift(vec3 c, float a){
      const vec3 k = vec3(0.57735);
      float ca = cos(a);
      return c*ca + cross(k,c)*sin(a) + k*dot(k,c)*(1.0-ca);
    }
    vec3 samp(vec2 uv, float ab){
      return texture2D(tDiffuse, uv).rgb;
    }
    void main(){
      vec2 uv = vUv;
      float t = uTime;
      // ---- trip: breathing lens + liquid streets
      if (uTrip > 0.001){
        vec2 c = uv-0.5;
        float r = length(c);
        float breathe = sin(t*0.9)*0.06*uTrip;
        uv = 0.5 + c*(1.0 - breathe*r*2.0);
        uv += uTrip*0.012*vec2(sin(uv.y*18.0+t*2.1), cos(uv.x*15.0+t*1.7));
        uv += uTrip*0.006*vec2(sin(r*40.0-t*4.0));
      }
      // ---- kaleidoscope: fold the screen into mirrored wedges that slowly turn
      if (uKaleido > 0.001){
        vec2 c = uv-0.5; c.x *= uRes.x/uRes.y;
        float r = length(c), a = atan(c.y, c.x) + t*0.15;
        float seg = 6.2831853/6.0; a = mod(a, seg); a = abs(a - seg*0.5);
        vec2 k = vec2(cos(a), sin(a))*r; k.x /= uRes.x/uRes.y;
        uv = mix(uv, 0.5 + k*(1.0+0.15*sin(t*0.5)), uKaleido);
      }
      // ---- swirl: the world twists around Alex
      if (uSwirl > 0.001){
        vec2 c = uv-0.5; float r = length(c);
        float a = uSwirl*2.2*sin(t*0.35)*smoothstep(0.7, 0.0, r);
        uv = 0.5 + mat2(cos(a), -sin(a), sin(a), cos(a))*c;
      }
      // ---- melt: everything drips downward in uneven runs
      if (uMelt > 0.001){
        float col0 = floor(uv.x*90.0);
        float run = fract(sin(col0*12.9898)*43758.5453);
        float drip = (0.5+0.5*sin(t*0.6 + run*6.28))*run;
        uv.y += uMelt*0.09*drip*(1.0-uv.y) + uMelt*0.01*sin(uv.x*25.0+t*2.0);
        uv.x += uMelt*0.006*sin(uv.y*40.0 + t*3.0);
      }
      // ---- tunnel vision (powder): pulse zoom to the centre
      if (uTunnel > 0.001){
        vec2 c = uv-0.5; float beat = pow(abs(sin(t*3.4)), 8.0);
        uv = 0.5 + c*(1.0 - uTunnel*0.06*beat);
      }
      // ---- drunk: slow sway
      if (uDrunk > 0.001){
        uv += uDrunk*vec2(sin(t*0.8)*0.012, cos(t*0.63)*0.009);
      }
      float ab = 0.0; // no chromatic aberration (Atlas)
      vec3 col = samp(uv, ab*6.0);
      // double vision
      float dv = uDrunk*0.018 + uTrip*0.03;
      if (dv > 0.0005){
        vec2 o = vec2(sin(t*1.3), cos(t*0.9))*dv;
        vec3 g = samp(uv+o, ab*6.0);
        vec3 g2 = samp(uv-o*0.7, ab*6.0);
        col = mix(col, (g+g2)*0.5, 0.42*clamp(uDrunk+uTrip,0.0,1.0));
      }
      // trip colour: hue drift, kaleido glow, saturation
      if (uTrip > 0.001){
        float a = t*0.8 + length(uv-0.5)*6.0;
        vec3 hs = hueShift(col, a);
        col = mix(col, hs*1.25, uTrip*0.75);
        float l = dot(col, vec3(0.299,0.587,0.114));
        col = mix(vec3(l), col, 1.0+uTrip*0.9);
        // rainbow edge bands
        float band = sin(length(uv-0.5)*30.0 - t*3.0)*0.5+0.5;
        col += uTrip*0.08*band*vec3(sin(t)*.5+.5, sin(t+2.1)*.5+.5, sin(t+4.2)*.5+.5);
      }
      // neon outlines: edges light up in cycling colours
      if (uNeon > 0.001){
        vec2 px = 1.5/uRes;
        float l0 = dot(texture2D(tDiffuse, uv).rgb, vec3(0.33));
        float lx = dot(texture2D(tDiffuse, uv+vec2(px.x,0.0)).rgb, vec3(0.33));
        float ly = dot(texture2D(tDiffuse, uv+vec2(0.0,px.y)).rgb, vec3(0.33));
        float e = clamp((abs(lx-l0)+abs(ly-l0))*6.0, 0.0, 1.0);
        vec3 nc = vec3(sin(t*2.0+uv.x*8.0)*.5+.5, sin(t*2.0+uv.y*8.0+2.1)*.5+.5, sin(t*2.0+4.2)*.5+.5);
        col = mix(col, col*0.35, uNeon*0.6) + nc*e*uNeon*2.2;
      }
      // tunnel: dark red edges + throb
      if (uTunnel > 0.001){
        vec2 q2 = vUv-0.5; float beat = pow(abs(sin(t*3.4)), 8.0);
        col *= 1.0 - uTunnel*smoothstep(0.25, 0.75, length(q2))*(0.6+0.3*beat);
        col = mix(col, col*vec3(1.25,0.85,0.8), uTunnel*0.5);
      }
      if (uInvert > 0.001) col = mix(col, vec3(1.0)-clamp(col,0.0,1.0), uInvert);
      // hurt
      if (uHurt > 0.001){
        float l = dot(col, vec3(0.299,0.587,0.114));
        col = mix(col, vec3(l*1.1, l*0.35, l*0.3), uHurt*0.55);
      }
      if (uDeath > 0.001){
        float l = dot(col, vec3(0.299,0.587,0.114));
        vec3 grey = vec3(l) * vec3(0.94, 0.97, 1.03) * 0.85;
        col = mix(col, grey, uDeath);
        col *= 1.0 - 0.25 * uDeath;
      }
      col += uFlash;
      // vignette
      vec2 q = vUv-0.5; q.x *= uRes.x/uRes.y;
      float v = smoothstep(0.95, 0.25, length(q)*(1.0+uVignette*0.6));
      col *= mix(1.0-uVignette, 1.0, v);
      // grain (luma-weighted, animated)
      float n = hash(vUv*uRes + fract(t*61.0)*500.0) - 0.5;
      col += n*uGrain*(0.6 + 0.4*(1.0-dot(col,vec3(0.33))));
      gl_FragColor = vec4(col, 1.0);
    }`,
};

export function createRenderer(canvas) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance', stencil: false });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.25));
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.35;
  renderer.outputColorSpace = THREE.SRGBColorSpace;

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(38, 1, 0.3, 400);

  // MSAA render target for the composer so edges stay clean
  const size = renderer.getDrawingBufferSize(new THREE.Vector2());
  const rt = new THREE.WebGLRenderTarget(size.x, size.y, { type: THREE.HalfFloatType, samples: 4 });
  const composer = new EffectComposer(renderer, rt);
  composer.addPass(new RenderPass(scene, camera));
  const bloom = new UnrealBloomPass(new THREE.Vector2(size.x, size.y), 0.85, 0.55, 0.82);
  composer.addPass(bloom);
  const trail = new TrailPass(); trail.enabled = false; composer.addPass(trail);
  composer.addPass(new OutputPass());
  const grade = new ShaderPass(GradeShader);
  composer.addPass(grade);

  function resize() {
    const w = window.innerWidth, h = window.innerHeight;
    renderer.setSize(w, h, false);
    composer.setSize(w, h);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    const s = renderer.getDrawingBufferSize(new THREE.Vector2());
    grade.uniforms.uRes.value.set(s.x, s.y);
  }
  window.addEventListener('resize', resize);
  resize();

  function setQuality(q) {
    renderer.setPixelRatio(q >= 2 ? Math.min(window.devicePixelRatio, 1.25) : q === 1 ? 1 : 0.75);
    renderer.shadowMap.enabled = q > 0;
    bloom.enabled = true;
    resize();
  }

  return { renderer, scene, camera, composer, grade: grade.uniforms, bloom, trail, resize, setQuality };
}
