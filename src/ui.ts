import { duration } from './story'
import { translate, type Key } from './i18n'
import type { Language } from './card'

export const el = <E extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as E
export const input = (id: string) => el<HTMLInputElement>(id)
const paths = {
  key: 'M14 14a6 6 0 1 0-4-4l-8 8v4h4v-3h3v-3h2zM17 6v4M15 8h4',
  gifts: 'M4 10v11h16V10M2 6h20v4H2zM12 6v15M12 6Q10 0 7 2T12 6Q14 0 17 2T12 6',
  settings:
    'M3 7h4m4 0h10M3 17h10m4 0h4M11 7a2 2 0 1 1-4 0 2 2 0 1 1 4 0m6 10a2 2 0 1 1-4 0 2 2 0 1 1 4 0',
  full: 'M3 9V4h5m8 0h5v5M3 15v5h5m8 0h5v-5',
  sound: 'M3 10v4m4.5-8v12M12 3v18m4.5-13v8M21 10v4',
  skip: 'M3 12h17m-6-6 6 6-6 6',
  again: 'M3 10a9 9 0 1 1 2 8M3 4v6h6',
  pause: 'M9 6v12m6-12v12',
  play: 'M7 5v14l11-7z',
  star: 'm10 3 2.1 7L19 12l-6.9 2-2.1 7-2-7-7-2 7-2zM19 1v6m-3-3h6m-3 13v5m-2.5-2.5h5',
  photo: 'M3 7h4l2-3h6l2 3h4q1 0 1 1v11q0 1-1 1H3q-1 0-1-1V8q0-1 1-1M16 13a4 4 0 1 1-8 0 4 4 0 1 1 8 0',
  card: 'M2 5h20v14H2zm0 1 10 8L22 6',
  hide: 'M3 3l18 18M10 5q7-1 12 7l-3 4M6 7l-4 5q5 8 14 6M10 10a3 3 0 0 0 4 4',
  show: 'M2 12q10-15 20 0-10 15-20 0m13 0a3 3 0 1 1-6 0 3 3 0 1 1 6 0',
  close: 'M5 5l14 14M5 19 19 5',
}
export function icon(name: keyof typeof paths) {
  return `<svg aria-hidden="true" viewBox="0 0 24 24"><path d="${paths[name]}"/></svg>`
}
const span = (key: Key) => `<span data-i="${key}"></span>`
function button(id: Key, glyph?: keyof typeof paths, only = false) {
  return `<button id="${id}" data-label="${id}">${glyph ? icon(glyph) : ''}${only ? '' : span(id)}</button>`
}
const check = (key: Key) => `<label>${span(key)}<input type="checkbox" id="${key}"></label>`
function range(key: Key, min: number, max: number, value: number, step = 0.01) {
  return `<label>${span(key)}<input type="range" min="${min}" max="${max}" step="${step}" value="${value}" id="${key}"></label>`
}
function select(key: Key, opts: Key[]) {
  return `<label>${span(key)}<select id="${key}">${opts.map((k, i) => `<option value="${i}" data-i="${k}"></option>`).join('')}</select></label>`
}
export function mount() {
  document.body.insertAdjacentHTML(
    'beforeend',
    `
    <div id="wash"></div>
    <div id="hud">
      <header>
        <div class="modes"><img src="./star.svg" alt="" width="42" height="42">${button('film')}<i></i>${button('free')}</div>
        <div class="tools">${button('sound', 'sound')}<i></i><button id="lang">中</button>${button('settings', 'settings', true)}${button('full', 'full', true)}${button('hide', 'hide', true)}</div>
      </header>
      <section id="intro">
        <h1>NOËL</h1>
        <h2>${span('title')}</h2>
        <div class="flourish"><b>✦</b></div>
        <p data-i="line"></p>
      </section>
      <footer>
        <div class="playback">
          ${button('pause', 'pause', true)}
          <div class="chapter"><div><small id="roman"></small><strong id="act"></strong><span class="timecode" id="timecode"></span></div>
            <input id="seek" data-label="seek" type="range" min="0" max="${duration}" step=".1" value="0">
          </div>
          ${button('skip', 'skip')}
        </div>
        <nav>${button('secretEntry','key')}${button('gifts', 'gifts')}${button('star', 'star')}${button('photo', 'photo')}${button('card', 'card')}</nav>
      </footer>
      <aside id="panel" hidden>
        <div class="row"><h3 id="heading"></h3>${button('close', 'close', true)}</div>
        <section id="collection"><select id="library"></select>${button('stardust')}${button('letterGift')}${button('crystal')}${button('musicGift')}${button('celestial')}${button('wishGift')}${button('secret')}</section>
        <section id="prefs">
          ${select('quality', ['auto', 'low', 'medium', 'high', 'ultra', 'cinematic'])}
          <small id="stats"></small><small id="releaseNotice"></small><small class="credit">Music · Christmas List — Anson Seabra<br>Summit terrain from Copernicus DEM GLO-30. Rock and snow maps from Poly Haven and ambientCG, CC0. <a href="./licenses/Copernicus-DEM-Notice.txt" target="_blank" rel="noreferrer">Data license and attribution</a>.</small>
          ${check('quiet')}${check('glow')}${range('music', 0, 1, 0.6)}${range('wind', 0, 1, 0.55)}
          ${check('gyro')}
          ${button('miracle')}<button id="enableHD" hidden></button><p data-i="keys"></p>${button('clear')}
          <button id="clearMedia"></button><button id="forgetAccess"></button>
        </section>
        <section id="camera">
          <label>${span('format')}<select id="format"><option value="0" data-i="screen"></option><option value="1.7777778">16∶9</option><option value="1">1∶1</option><option value="0.5625">9∶16</option><option value="2.39">2.39∶1</option></select></label>
          ${range('fov', 20, 74, 43, 1)}${range('distance', 5.3, 27, 20)}${check('depth')}${range('focus', 0.5, 35, 12)}
          ${range('aperture', 0.05, 4, 1.6)}${range('exposure', 0.35, 2.4, 1)}${select('grade', ['natural', 'warm', 'cold'])}
          <div class="actions">${button('reset')}${button('record')}${button('capture')}</div>
        </section>
        <section id="letter">
          <label>${span('to')}<input id="to" maxlength="28"></label>
          <label class="msg">${span('message')}<textarea id="message" rows="4" maxlength="160"></textarea></label>
          <label>${span('from')}<input id="from" maxlength="28"></label>
          <label>${span('language')}<select id="language"><option value="en">English</option><option value="zh">简体中文</option></select></label>
          ${select('paper', ['gold', 'silver'])}
          <p data-i="notice"></p>
          <div class="actions">${button('save')}${button('copy')}${button('png')}</div>
          <input readonly hidden id="share">
        </section>
      </aside>
      <section id="visit" hidden role="dialog" aria-modal="true" aria-labelledby="giftName">
        <div class="row"><h3 id="giftName" aria-live="polite"></h3>
          <select id="visitQuality" data-label="quality">${(['auto','low','medium','high','ultra','cinematic'] as const).map((k,i)=>`<option value="${i}" data-i="${k}"></option>`).join('')}</select>${button('giftClose','close')}</div>
        <article id="reading" hidden>
          <div class="leftPage"><span>NOËL</span><small>THE SILENT NIGHT</small><img width="56" height="56" src="./star.svg" alt=""></div>
          <div class="rightPage"><strong id="dear"></strong><p id="prose"></p><em id="signature"></em></div>
        </article>
        <div class="cue">
          <button id="hold" data-label="pause">${icon('pause')}</button>
          <input id="scrub" data-label="progress" type="range" min="0" max="6.5" step=".01">
          <p id="verse" data-i="words" hidden></p><input id="volume" data-label="music" type="range" min="0" max="1" step=".01" value=".6" hidden>${button('giftSkip','skip')}${button('giftReplay','again')}${button('openLetter','card')}${button('giftAction','star')}</div>
      </section>
      <div id="failure"  hidden>${span('fallback')}${button('retry')}</div>
    </div>
    <button id="reveal" data-label="show" hidden>${icon('show')}</button>
    <div role="status" id="toast" hidden></div>
  `,
  )
}
export function localize(lang: Language) {
  document.documentElement.lang = lang === 'en' ? 'en' : 'zh-CN'
  el('lang').textContent = lang === 'en' ? '中' : 'EN'
  el('lang').ariaLabel = lang === 'en' ? '简体中文' : 'English'
  document
    .querySelectorAll<HTMLElement>('[data-i]')
    .forEach((node) => (node.textContent = translate(lang, node.dataset.i as Key)))
  document.querySelectorAll<HTMLElement>('[data-label]').forEach((node) => {
    node.title = translate(lang, node.dataset.label as Key)
    node.ariaLabel = node.title
  })
}
