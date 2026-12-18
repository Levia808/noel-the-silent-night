import { z } from 'zod'
import {experience} from '../unwrapping/config.ts'

const tint = z.string().regex(/^#[0-9a-fA-F]{6}$/)
const short = z.string().max(100)
const intensity = z.number().min(0).max(1.5)
export const visual = z.strictObject({
  experience:experience.optional(),
  v: z.literal(1), lang: z.enum(['zh','en']),
  box: z.enum(['square','wide','jewel']), paper: tint, ribbon: tint,
  ornament: z.enum(['star','snow','noel','plain']), glow: intensity, light: tint,
  theme: z.enum(['ivory','midnight','scroll','whisper']),
  preset: z.enum(['miracle','whisper','reverie']), duration: z.int().min(20).max(30),
  particles: intensity.min(.4), vortex: intensity.min(.4), sky: intensity,
  pace: intensity.min(.6), music: z.enum(['inherit','quiet'])
})
export const letter = z.strictObject({
  title: short, to: short, from: short, body: z.string().max(8000), date: short,
  format: z.enum(['plain','markdown']), reveal: z.enum(['paragraph','instant','ink']),
  seal: z.enum(['star','snow','none']), font: z.enum(['serif','sans-serif']),
  size: z.int().min(15).max(26), space: z.number().min(0).max(3),
  leading: z.number().min(1.35).max(2.3), align: z.enum(['left','center','right']),
  ink: tint, stock: tint, grain: intensity, foil: z.boolean(), italic: z.boolean()
})
export const date = z.int().min(0).max(8640000000000000).nullable()
export const draft = z.strictObject({
  variations:z.array(experience).max(9).optional(),
  name: short.trim().min(1), tags: short, starts: date, expires: date, access: date, visual, letter
}).refine(x => (!x.expires || x.expires > (x.starts ?? 0)) && (!x.access || x.access > (x.starts ?? 0)))
export const manualCode = z.string().trim().regex(/^[A-Za-z0-9-]{12,64}$/).toUpperCase()
  .refine(s => new Set(s.replaceAll('-','')).size >= 6 && !/^(?:123456|PASSWORD|CHRISTMAS|ABCDEF|QWERTY)|^(.{1,8})\1+$/.test(s))
export type Draft = z.infer<typeof draft>
export type Visual = Draft['visual']
export type Letter = Draft['letter']
export function initial(): Draft {
  return {
    name:'冬夜来信',tags:'',starts:null,expires:null,access:null,
    visual:{v:1,lang:'zh',box:'square',paper:'#163456',ribbon:'#edc375',ornament:'snow',
      glow:1,light:'#ffc170',theme:'ivory',preset:'miracle',duration:26,particles:1,vortex:1,sky:1,pace:1,music:'inherit'},
    letter:{title:'',to:'',from:'',body:'',date:'',format:'plain',reveal:'paragraph',seal:'star',
      font:'serif',size:18,space:.5,leading:1.85,align:'left',ink:'#34291e',stock:'#f5eddb',grain:.6,foil:true,italic:true}
  }
}
