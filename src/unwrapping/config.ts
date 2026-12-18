import {z} from 'zod'

export const titles={
  classic:['经典绸缎','Silk & Light'],universe:['盒中宇宙','A Universe Within'],
  'celestial-clock':['天体机关','The Celestial Clock'],'paper-messenger':['折纸信使','Paper Messenger'],
  'frozen-memory':['冰封的记忆','Frozen Memory']
} as const
const unit=z.number().min(0).max(1)
const common={durationSec:z.int().min(20).max(30),allowInteractive:z.boolean(),musicId:z.enum(['score','silent'])}
const release={schemaVersion:z.literal(1),implementationVersion:z.literal(1),assetRelease:z.literal('noel-opening-1')}
export const experience=z.discriminatedUnion('id',[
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
export function defaults(id:Id):Experience{
  const basic={durationSec:id==='frozen-memory'?25:24,allowInteractive:true,musicId:'score' as const}
  const version={schemaVersion:1,implementationVersion:1,assetRelease:'noel-opening-1'} as const
  switch(id){
    case 'classic':return {...version,id,params:{allowInteractive:true}}
    case 'universe':return {...version,id,params:{...basic,nebulaDensity:.78,orbitComplexity:.7,constellationBrightness:.84,constellationPreset:'crown',cameraPreset:'orbit'}}
    case 'celestial-clock':return {...version,id,params:{...basic,mechanismPreset:'spiral',metalTheme:'brass',deploymentAmplitude:.8,drivePace:.6,highlightStrength:.65}}
    case 'paper-messenger':return {...version,id,params:{...basic,paperTheme:'ivory',foldPreset:'soft',routePreset:'lake',flightAmplitude:.8,wingMotion:.7,flexibility:.6}}
    case 'frozen-memory':return {...version,id,params:{...basic,crystalPreset:'glacier',crystalCoverage:.87,refractionStrength:.6,warmLight:.8,meltStyle:'snow'}}
  }
}
