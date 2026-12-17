import * as T from 'three/webgpu'
import { rand, pass, vec4, uniform, screenUV, vec3, mix } from 'three/tsl'
import { bloom } from 'three/addons/tsl/display/BloomNode.js'
import { dof } from 'three/addons/tsl/display/DepthOfFieldNode.js'

export async function device(gl = false) {
  const renderer = new T.WebGPURenderer({
    forceWebGL: gl,
    trackTimestamp: !gl && new URLSearchParams(location.search).has('timing'),
    powerPreference: 'high-performance',
    alpha: false,
  })
  await renderer.init()
  renderer.toneMapping = T.ACESFilmicToneMapping
  renderer.info.autoReset = false
  return renderer
}

export function cinema(renderer: T.WebGPURenderer, scene: T.Scene, camera: T.PerspectiveCamera) {
  const raw = import.meta.env.DEV && new URLSearchParams(location.search).has('raw')
  const pipeline = new T.RenderPipeline(renderer)
  const frame = pass(scene, camera)
  const source = frame.getTextureNode()
  const focus = uniform(10),
    aperture = uniform(1.5),
    tint = uniform(new T.Color(1, 1, 1))
  const blur = dof(source, frame.getViewZNode(), focus, 0.6, aperture)
  const light = bloom(source, 0.24, 0.46, 1.08)
  const corners = screenUV.sub(0.5).length().smoothstep(0.2, 0.76)
  const grade = mix(vec3(1), vec3(0.47, 0.53, 0.64), corners).mul(tint)
  let mode = ''
  function render(depth = false, glow = true) {
    if(raw) depth=glow=false
    const key = String(depth) + glow
    if (mode !== key) {
      mode = key
      // r187 DepthOfFieldNode declares Node without its vec4 output type.
      const color = depth ? (blur as unknown as T.Node<'vec4'>) : source
      pipeline.outputNode = vec4((glow ? color.add(light) : color).rgb.mul(grade).add(rand(screenUV).sub(0.5).mul(raw ? 0 : 0.00072)), 1)
      pipeline.needsUpdate = true
    }
    renderer.info.reset()
    pipeline.render()
  }
  return {
    render,
    focus,
    aperture,
    tint,
    light,
    dispose() {
      pipeline.dispose()
      frame.dispose()
      light.dispose()
      blur.dispose()
    },
  }
}
