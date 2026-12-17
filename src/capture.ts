import { greeting, type Card } from './card'
import { translate } from './i18n'
import type { World } from './world'

export function lettering(c: HTMLCanvasElement, card: Card, editing = false) {
  const ctx = c.getContext('2d')!
  const w = c.width,
    h = c.height
  const portrait = w / h < 1.12
  const mobile = portrait && editing && innerWidth <= 500
  const x = portrait ? w * 0.5 : w * 0.26,
    y = mobile ? h * 0.205 : portrait ? h * 0.765 : h * 0.49
  const light = card.style === 'gold' ? '#ffdda0' : '#c6e7ff'
  const unit = Math.min(w / (portrait ? 460 : 1060), h / (portrait ? 740 : 630))
  ctx.save()
  const wash = portrait ? ctx.createLinearGradient(0, 0, 0, h) : ctx.createLinearGradient(0, 0, w, 0)
  wash.addColorStop(0, mobile ? '#020a1af2' : portrait ? '#020a1a14' : '#020a1ade')
  wash.addColorStop(portrait ? 0.8 : 0.57, mobile ? '#020a1a70' : portrait ? '#020a1ade' : '#020a1a05')
  ctx.fillStyle = wash
  ctx.fillRect(0, 0, w, h)
  ctx.translate(x, y)
  ctx.scale(unit, unit)
  ctx.textAlign = 'center'
  ctx.shadowColor = '#010615'
  ctx.shadowBlur = 15
  const title = translate(card.lang, 'wish')
  const serif = '"Cormorant Garamond", "Songti SC", SimSun, serif'
  ctx.font = 'italic 400 23px ' + serif
  const lines: string[] = []
  let line = ''
  for (const token of greeting(card)
    .trim()
    .replace(/\s+/gu, ' ')
    .match(/[A-Za-z0-9’']{1,22}[,.!?]?|./gu) ?? []) {
    if (ctx.measureText(line + token).width > 390 && line) {
      lines.push(line.trim())
      line = ''
    }
    line += token
  }
  lines.push(line.trim())
  if (lines.length > 1 && lines.at(-1)!.length < 4) {
    const previous = lines[lines.length - 2]
    const split = card.lang === 'zh' ? Math.ceil(previous.length * 0.6) : previous.lastIndexOf(' ')
    if (split > 0) {
      lines[lines.length - 2] = previous.slice(0, split)
      lines[lines.length - 1] =
        previous.slice(split).trim() + (card.lang === 'zh' ? '' : ' ') + lines.at(-1)
    }
  }
  const lh = Math.min(31, 144 / lines.length)
  const top = (-lines.length * lh) / 2
  ctx.fillStyle = light
  ctx.font = '500 12px Manrope,sans-serif'
  ctx.fillText('N O Ë L    ✦    T H E   S I L E N T   N I G H T', 0, top - 83)
  ctx.font = '300 52px ' + serif
  ctx.fillText(title, 0, top - 25, 398)
  ctx.font = 'italic 400 ' + Math.min(23, lh * 0.86) + 'px ' + serif
  ctx.fillStyle = '#fffbf3'
  if (card.to) ctx.fillText(card.to, 0, top + 14, 390)
  const first = top + (card.to ? 48 : 20)
  lines.forEach((v, i) => ctx.fillText(v, 0, first + i * lh, 390))
  ctx.fillStyle = light
  ctx.fillText(card.from ? '— ' + card.from : '✦', 0, first + lines.length * lh + 16, 380)
  ctx.restore()
}
export function download(blob: Blob, name: string) {
  const a = document.createElement('a')
  a.href = URL.createObjectURL(blob)
  a.download = 'NOEL-' + name
  a.click()
  setTimeout(() => URL.revokeObjectURL(a.href), 30000)
}
export async function picture(world?: World, card?: Card) {
  await document.fonts.ready
  const out = document.createElement('canvas')
  const ctx = out.getContext('2d')!
  if (world) {
    try {
      world.render(0, !!card, [1600, 2160, 2560, 3200, 3840][world.level])
      out.width = world.canvas.width
      out.height = world.canvas.height
      ctx.drawImage(world.canvas, 0, 0)
    } finally {
      world.render(0, !!card)
    }
  } else {
    const img = new Image()
    img.src = './still.jpg'
    await img.decode()
    out.width = img.width
    out.height = img.height
    ctx.drawImage(img, 0, 0)
  }
  if (card) lettering(out, card)
  const blob = await new Promise<Blob>((ok, no) =>
    out.toBlob((data) => (data ? ok(data) : no(Error('png')))),
  )
  download(blob, card ? 'wish.png' : 'photo.png')
}
export function record(world: World, sound: MediaStream | undefined, done: (success: boolean) => void) {
  const mime = ['video/webm;codecs=vp9', 'video/webm', 'video/mp4'].find((v) =>
    MediaRecorder.isTypeSupported(v),
  )
  if (!mime) throw Error('codec')
  const stream = world.canvas.captureStream(30)
  if (sound) for (const track of sound.getAudioTracks()) stream.addTrack(track.clone())
  const chunks: Blob[] = []
  const recorder = new MediaRecorder(stream, { mimeType: mime, videoBitsPerSecond: 10000000 })
  let failed = false
  recorder.ondataavailable = (e) => {
    if (e.data.size) chunks.push(e.data)
  }
  recorder.onerror = () => {
    failed = true
  }
  recorder.onstop = () => {
    clearTimeout(limit)
    stream.getTracks().forEach((t) => t.stop())
    if (!failed && chunks.length)
      download(new Blob(chunks, { type: mime }), 'night.' + (mime.includes('mp4') ? 'mp4' : 'webm'))
    done(!failed && !!chunks.length)
  }
  recorder.start(500)
  const stop = () => {
    if (recorder.state !== 'inactive') recorder.stop()
  }
  const limit = setTimeout(stop, 30000)
  return stop
}
