import {z} from 'zod'

export const films=['classic','the-other-side','celestial-weaver','winter-cathedral','thousand-lights'] as const
export const titles={
  'the-other-side':['镜湖彼岸','The Other Side'],'celestial-weaver':['织光者','The Celestial Weaver'],
  'winter-cathedral':['冬日圣殿','The Winter Cathedral'],'thousand-lights':['千灯之旅','A Thousand Lights'],
  classic:['原初奇迹','Original Miracle'],universe:['盒中宇宙','A Universe Within'],
  'celestial-clock':['天体机关','The Celestial Clock'],'paper-messenger':['折纸信使','Paper Messenger'],
  'frozen-memory':['冰封的记忆','Frozen Memory']
} as const
const unit=z.number().min(0).max(1)
const common={durationSec:z.int().min(20).max(30),allowInteractive:z.boolean(),musicId:z.enum(['score','silent'])}
const release={schemaVersion:z.literal(1),implementationVersion:z.literal(1),assetRelease:z.literal('noel-opening-1')}
const cinema={schemaVersion:z.literal(2),implementationVersion:z.literal(2),assetRelease:z.literal('noel-cinema-2')}
const direction={allowInteractive:z.boolean(),musicId:common.musicId,cut:z.enum(['director','short']),mix:unit,
  lens:z.number().min(.9).max(1.1),exposure:z.number().min(.78).max(1.2),aperture:unit,
  emphasis:z.int().min(0).max(5),accent:z.number().min(-.08).max(.08)}
export const experience=z.discriminatedUnion('id',[
  z.strictObject({...cinema,id:z.literal('the-other-side'),params:z.strictObject({...direction,sky:z.enum(['indigo','polar']),density:unit,fracture:unit,tilt:unit})}),
  z.strictObject({...cinema,id:z.literal('celestial-weaver'),params:z.strictObject({...direction,silk:z.enum(['ruby','pearl']),layers:z.int().min(3).max(8),wind:unit,aurora:unit})}),
  z.strictObject({...cinema,id:z.literal('winter-cathedral'),params:z.strictObject({...direction,ice:z.enum(['glacial','moon']),spire:unit,warmth:unit,reverse:z.boolean()})}),
  z.strictObject({...cinema,id:z.literal('thousand-lights'),params:z.strictObject({...direction,route:z.enum(['bay','river']),density:unit,amber:unit,sway:unit})}),
  z.strictObject({...release,id:z.literal('classic'),params:z.strictObject({allowInteractive:z.boolean()})}),
  z.strictObject({...release,id:z.literal('universe'),params:z.strictObject({...common,
    nebulaDensity:unit,orbitComplexity:unit,constellationBrightness:unit,constellationPreset:z.enum(['crown','swan']),cameraPreset:z.enum(['drift','orbit'])})}),
  z.strictObject({...release,id:z.literal('celestial-clock'),params:z.strictObject({...common,
    mechanismPreset:z.enum(['spiral','radial']),metalTheme:z.enum(['brass','silver']),deploymentAmplitude:unit,drivePace:unit,highlightStrength:unit})}),
  z.strictObject({...release,id:z.literal('paper-messenger'),params:z.strictObject({...common,
    paperTheme:z.enum(['ivory','rose']),foldPreset:z.enum(['swift','soft']),routePreset:z.enum(['lake','tree']),flightAmplitude:unit,wingMotion:unit,flexibility:unit})}),
  z.strictObject({...release,id:z.literal('frozen-memory'),params:z.strictObject({...common,
    crystalPreset:z.enum(['glacier','quartz']),crystalCoverage:unit,refractionStrength:unit,warmLight:unit,meltStyle:z.enum(['snow','mist'])})})
])
export type Experience=z.infer<typeof experience>
export type Id=Experience['id']
export type Edition=Exclude<Experience,{id:'classic'}>
export type Film=Extract<Edition,{schemaVersion:2}>
export function defaults(id:Id):Experience{
  const basic={durationSec:id==='frozen-memory'?25:24,allowInteractive:true,musicId:'score' as const}
  const version={schemaVersion:1,implementationVersion:1,assetRelease:'noel-opening-1'} as const
  const v2={schemaVersion:2,implementationVersion:2,assetRelease:'noel-cinema-2'} as const
  const p={allowInteractive:true,musicId:'score',cut:'director',mix:.8,lens:1,exposure:1,aperture:.52,emphasis:0,accent:0} as const
  switch(id){
    case 'the-other-side':return {...v2,id,params:{...p,sky:'indigo',density:.78,fracture:.62,tilt:.6}}
    case 'celestial-weaver':return {...v2,id,params:{...p,silk:'ruby',layers:6,wind:.56,aurora:.86}}
    case 'winter-cathedral':return {...v2,id,params:{...p,ice:'glacial',spire:.82,warmth:.78,reverse:false}}
    case 'thousand-lights':return {...v2,id,params:{...p,route:'bay',density:.84,amber:.74,sway:.53}}
    case 'classic':return {...version,id,params:{allowInteractive:true}}
    case 'universe':return {...version,id,params:{...basic,nebulaDensity:.78,orbitComplexity:.7,constellationBrightness:.84,constellationPreset:'crown',cameraPreset:'orbit'}}
    case 'celestial-clock':return {...version,id,params:{...basic,mechanismPreset:'spiral',metalTheme:'brass',deploymentAmplitude:.8,drivePace:.6,highlightStrength:.65}}
    case 'paper-messenger':return {...version,id,params:{...basic,paperTheme:'ivory',foldPreset:'soft',routePreset:'lake',flightAmplitude:.8,wingMotion:.7,flexibility:.6}}
    case 'frozen-memory':return {...version,id,params:{...basic,crystalPreset:'glacier',crystalCoverage:.87,refractionStrength:.6,warmLight:.8,meltStyle:'snow'}}
  }
}
