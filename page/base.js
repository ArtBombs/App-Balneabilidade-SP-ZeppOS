// Peças comuns: cores, medidas, widgets, armazenamento, rolagem e teclas.
// Só importações nomeadas que já rodaram no Balance (Mananciais SP / Balneabilidade Represas e Praias).
// Nome importado que o firmware não exporta = página não carrega (tela preta).
// Funções mais novas vêm pelo namespace: se não existirem, ficam undefined e o código desvia.
// (Exceção: '@zos/storage' por namespace deu tela preta.)
import { createWidget, widget, prop, align, text_style, event } from '@zos/ui'
import * as zosUi from '@zos/ui'
import { setScrollMode, SCROLL_MODE_SWIPER } from '@zos/page'
import * as zosPage from '@zos/page'
import * as zosI from '@zos/interaction'
import * as zosApp from '@zos/app'
import * as zosDevice from '@zos/device'
import * as zosRouter from '@zos/router'
import { localStorage } from '@zos/storage'
import { setPageBrightTime, resetPageBrightTime, pauseDropWristScreenOff, resetDropWristScreenOff } from '@zos/display'
import { px } from '@zos/utils'

// ─── Design tokens (mesmos dos apps Balneabilidade) ───────────────
export const C = {
  bg: 0x000000,
  track: 0x1c2a2e,
  text: 0xe8f4f6,
  muted: 0x7a9aa3,
  propria: 0x4cd98a,
  impropria: 0xeb5757,
  nc: 0x55666b,
  atencao: 0xf2c94c,
  ciano: 0x12d0ff,
  branco: 0xffffff,
  faixaEscura: 0x19472d, // faixas da tela Sobre
  faixaClara: 0x22725e,
}

// ─── Tela: redonda 480 (Balance…) ou quadrada 390×450 (Bip 6, Active 2 quadrado…) ───
// No quadrado as medidas são em pixels reais (sem px(), que escala pela designWidth 480).
const DEV = (() => {
  try {
    const i = typeof zosDevice.getDeviceInfo === 'function' ? zosDevice.getDeviceInfo() : null
    if (i && i.width && i.height) return { w: i.width, h: i.height }
  } catch (e) {}
  return { w: 480, h: 480 }
})()
export const QUAD = DEV.w !== DEV.h
export const W = QUAD ? DEV.w : 480
export const H = QUAD ? DEV.h : 480
export const P = QUAD ? (v) => Math.round(v) : px
export const CX = W / 2
const MARGEM = QUAD ? 20 : 40 // texto centralizado sem x/w

const VERSAO_RESERVA = '1.0.9' // se getPackageInfo não existir no firmware
// Tela ligada por pelo menos 60 s depois do último toque, giro ou botão (65 s: cobre o intervalo de renovação)
const BRILHO_MS = 65000
const RENOVA_MS = 4000

// Coroa no Balance (validado): clique = 13, giro = 38/40, evento 1. O clique chega em dobro
// (Represas v1.1.1): só CLICK conta, com trava de 800 ms ao abrir/fechar listas e telas.
const COROA_SENTIDO = -1
const CLIQUE_DEDUP_MS = 800
const GIRO_DEDUP_MS = 35
// Um aperto gera vários sinais (aperta, clique, solta, longo). Depois de agir num deles, o resto é engolido:
// senão, já na outra tela, o sistema fecharia o app.
const RESTO_MS = 1000

// ─── Armazenamento ────────────────────────────────────────────────
export const K_TIPO = 'bsp_tipo' // último tipo aberto: 'p' praias · 'r' represas
export const K_LOCAL = { p: 'bsp_municipio', r: 'bsp_represa' }
export const K_CACHE = (tipo, id) => 'bsp_' + tipo + '_' + id
export const K_MUNS = 'bsp_municipios' // placar dos municípios (para a lista)
const K_PLACAR = 'bsp_placar' // { 'p:701': { nome, p, n, d }, 'r:GUAR': … }
// Hora da última resposta boa de um pedido. Dentro da validade não pede de novo: o boletim é semanal
// (ou mensal).
const VALIDADE_MS = 30 * 60000
export const marcarHora = (k) => gravarTexto(k + '_t', Date.now())
export function aindaVale(k) {
  const idade = Date.now() - Number(lerTexto(k + '_t') || 0)
  return idade >= 0 && idade < VALIDADE_MS
}
const K_SV = 'bsp_sv' // versão do serviço do celular que respondeu por último

// Cada chave é lida do relógio uma vez só por abertura do app
let lidos = {}
export const esquecerLidos = () => {
  lidos = {}
}
export function lerTexto(k) {
  if (k in lidos) return lidos[k]
  try {
    lidos[k] = String(localStorage.getItem(k, '') || '')
  } catch (e) {
    lidos[k] = ''
  }
  return lidos[k]
}
export function gravarTexto(k, v) {
  lidos[k] = String(v)
  try {
    localStorage.setItem(k, String(v))
  } catch (e) {}
}
export function lerJSON(k) {
  try {
    const s = localStorage.getItem(k, '') // pacotes grandes: quem chama guarda o resultado
    return s ? JSON.parse(s) : null
  } catch (e) {
    return null
  }
}
export function gravarJSON(k, v) {
  try {
    localStorage.setItem(k, JSON.stringify(v))
  } catch (e) {}
}

// Placares de todos os locais já vistos, lidos do armazenamento uma vez só
export function abrirPlacares() {
  const todos = lerJSON(K_PLACAR) || {}
  return {
    ler: (tipo, id) => todos[tipo + ':' + id] || null,
    // Um boletim mais velho não substitui um mais novo
    juntar(novos) {
      let mudou = false
      for (const k of Object.keys(novos || {})) {
        const a = todos[k]
        const b = novos[k]
        if (!b || !(b.n > 0) || (a && a.d && b.d && a.d > b.d)) continue
        if (a && a.d === b.d && a.p === b.p && a.n === b.n) continue
        todos[k] = { nome: b.nome, p: b.p, n: b.n, d: b.d }
        mudou = true
      }
      if (mudou) gravarJSON(K_PLACAR, todos)
      return mudou
    },
  }
}
export const gravarSv = (sv) => gravarTexto(K_SV, sv || '?')
export const lerSv = () => lerTexto(K_SV)

export function versao() {
  try {
    const info = typeof zosApp.getPackageInfo === 'function' ? zosApp.getPackageInfo() : null
    if (info && info.version && info.version.name) return info.version.name
  } catch (e) {}
  return VERSAO_RESERVA
}

// ─── Utilidades ───────────────────────────────────────────────────
export const cor = (k) => (k === 'P' ? C.propria : k === 'I' ? C.impropria : C.nc)
export const placarCor = (p, n) => (!n ? C.muted : p === n ? C.propria : p === 0 ? C.impropria : C.text)
export const maiusc = (s) => String(s || '').toUpperCase()
export const clamp = (v, a, b) => Math.max(a, Math.min(b, v))
const num = (v) => (typeof v === 'number' ? v : Number(v))
export function chamar(fn, ...args) {
  try {
    if (typeof fn === 'function') return fn(...args)
  } catch (e) {}
  return undefined
}

// Roda depois que a tela aparecer (sem setTimeout no firmware: na hora)
export function depois(ms, fn) {
  if (typeof setTimeout === 'function') return setTimeout(fn, ms)
  fn()
}
// ─── Widgets ──────────────────────────────────────────────────────
export function text(y0, o) {
  return createWidget(widget.TEXT, {
    x: P(o.x ?? MARGEM),
    y: P(y0 + o.y),
    w: P(o.w ?? W - 2 * MARGEM),
    h: P(o.h ?? 40),
    text: o.text ?? '',
    text_size: P(o.size ?? 24),
    color: o.color ?? C.text,
    align_h: o.align ?? align.CENTER_H,
    align_v: align.CENTER_V,
    text_style: text_style.NONE,
  })
}
export const ESQ = align.LEFT
export const DIR = align.RIGHT
export function rect(x, y, w, h, color, radius = 0) {
  return createWidget(widget.FILL_RECT, { x: P(x), y: P(y), w: P(w), h: P(Math.max(1, h)), color, radius: P(radius) })
}
export function setRect(wd, x, y, w, h, color, radius = 0) {
  wd.setProperty(prop.MORE, { x: P(x), y: P(y), w: P(w), h: P(Math.max(1, h)), color, radius: P(radius) })
}
export const img = (x, y, w, h, src) => createWidget(widget.IMG, { x: P(x), y: P(y), w: P(w), h: P(h), src })
export const trocarImg = (wd, x, y, w, h, src) => wd.setProperty(prop.MORE, { x: P(x), y: P(y), w: P(w), h: P(h), src })
export const setTexto = (w, s) => w.setProperty(prop.TEXT, s)
export const setCor = (w, c) => w.setProperty(prop.COLOR, c)
export const mostrar = (w, v) => {
  try {
    w.setProperty(prop.VISIBLE, v)
  } catch (e) {}
}
export const aoTocar = (w, fn) => {
  w.addEventListener(event.CLICK_UP, () => {
    acordar()
    fn()
  })
  return w
}
// Área de toque invisível (TEXT vazio é transparente e aceita eventos — validado no Mananciais SP)
export const area = (x, y, w, h, fn) => aoTocar(createWidget(widget.TEXT, { x: P(x), y: P(y), w: P(w), h: P(h), text: '' }), fn)
export function apagar(w) {
  try {
    if (typeof zosUi.deleteWidget === 'function') return zosUi.deleteWidget(w)
  } catch (e) {}
  mostrar(w, false)
  try {
    w.setProperty(prop.MORE, { x: P(-1000), y: P(-1000), w: P(1), h: P(1) })
  } catch (e) {}
}
export function erroNaTela(onde, e) {
  try {
    createWidget(widget.TEXT, {
      x: P(20), y: P(H / 2 - 80), w: P(W - 40), h: P(160),
      text: 'ERRO em ' + onde + ':\n' + String((e && e.message) || e).slice(0, 120),
      text_size: P(22), color: C.impropria,
      align_h: align.CENTER_H, align_v: align.CENTER_V,
      text_style: text_style.WRAP === undefined ? text_style.NONE : text_style.WRAP,
    })
  } catch (x) {}
}

// ─── Rolagem ──────────────────────────────────────────────────────
export function travarRolagem(lock) {
  chamar(zosPage.setScrollLock, { lock })
}
// Telas de altura cheia, uma por vez. coroa = false entrega o giro ao app.
let paginaOnPage = null
export function swiper(count, coroa = true) {
  setScrollMode({
    mode: SCROLL_MODE_SWIPER,
    options: {
      height: P(H),
      count,
      modeParams: {
        crown_enable: coroa,
        on_page: (i) => {
          paginaOnPage = num(i)
          acordar()
        },
      },
    },
  })
}
// Página atual (0 = primeira), pelo on_page; reserva: getSwiperIndex (veio 1-based no Balance)
export function paginaAtual() {
  if (typeof paginaOnPage === 'number') return paginaOnPage
  const i = chamar(zosPage.getSwiperIndex)
  return typeof i === 'number' && i > 1 ? i - 1 : 0
}
// Posição real da rolagem em px (sempre positiva), ou null se o sistema não informar. Pode ficar fora do
// encaixe de uma tela: no deslize para a direita o dedo também puxa a página uns px para cima ou para baixo.
export function posicao() {
  const y = chamar(zosPage.getScrollTop)
  return typeof y === 'number' && isFinite(y) ? (Math.abs(y) * H) / P(H) : null // nas mesmas medidas do layout
}
export const encaixar = (pg) => chamar(zosPage.swipeToIndex, { index: pg })
// Leva para a primeira tela. Se nenhuma das duas funções do sistema andar, chama `falhou`.
export function irParaTopo(falhou) {
  paginaOnPage = null
  chamar(zosPage.swipeToIndex, { index: 0 })
  const longe = () => posicao() > 2
  depois(450, () => {
    if (!longe()) return
    chamar(zosPage.scrollTo, { y: 0 })
    depois(450, () => longe() && falhou())
  })
}
export const recarregar = () => chamar(zosRouter.replace, { url: 'page/index/index.page' })

// ─── Tela acesa ───────────────────────────────────────────────────
// São dois motivos para a tela apagar: o tempo (setPageBrightTime) e abaixar o pulso, que apaga na hora
// mesmo dentro do tempo (até a 1.0.4). As funções do pulso são da API 2.1; o app exige 3.0.
let acordou = 0
export function acordar(ja) {
  const agora = Date.now()
  if (!ja && agora >= acordou && agora - acordou < RENOVA_MS) return
  acordou = agora
  chamar(setPageBrightTime, { brightTime: BRILHO_MS })
  chamar(pauseDropWristScreenOff, { duration: BRILHO_MS })
}
function deixarApagar() {
  chamar(resetPageBrightTime)
  chamar(resetDropWristScreenOff)
}

// ─── Coroa e botões ───
// `dono` fica no app: se a página recarregar, a antiga não desliga as teclas da nova.
let donoLocal = null
function guardaDono(v) {
  donoLocal = v
  try {
    getApp()._options.globalData.dono = v
  } catch (e) {}
}
function dono() {
  try {
    const g = getApp()._options.globalData
    if ('dono' in g) return g.dono
  } catch (e) {}
  return donoLocal
}
// acoes: { aceita(nome, key), giro(dir), selecionar(), voltar() }. aceita = false deixa a tecla com o sistema.
// Ligar no onInit: registrado no build, nenhum evento chegava (Mananciais SP v1.1.4).
export function ligarTela(acoes) {
  const eu = { clique: Date.now(), giro: 0, longa: false, agiu: 0 }
  guardaDono(eu)
  acordar(true)
  chamar(zosI.offKey)
  chamar(zosI.onKey, {
    callback: (a, b) => {
      const key = a && typeof a === 'object' ? num(a.key) : num(a)
      const ev = a && typeof a === 'object' ? num(a.event ?? a.keyEvent ?? a.type) : num(b)
      return tratarTecla(eu, acoes, key, ev)
    },
  })
  return eu
}
export function soltarTela(eu) {
  if (dono() !== eu) return
  chamar(zosI.offKey)
  chamar(zosI.offGesture)
  deixarApagar()
}
export const ehVoltarSistema = (key) => key === zosI.KEY_BACK
// Reinicia a trava do clique dobrado (ao abrir/fechar uma lista ou terminar de montar a tela)
export const travarClique = (eu) => {
  if (eu) eu.clique = Date.now()
}

export function tratarTecla(eu, acoes, key, ev) {
  acordar()
  const ehSelect = key === zosI.KEY_SELECT || key === 13 || key === zosI.KEY_HOME
  const ehCima = key === zosI.KEY_UP || key === 38
  const ehBaixo = key === zosI.KEY_DOWN || key === 40
  const ehVoltar = key === zosI.KEY_SHORTCUT || key === zosI.KEY_BACK
  const ehClique = ev === zosI.KEY_EVENT_CLICK || ev === 1
  const agora = Date.now()
  const resto = agora - eu.agiu < RESTO_MS
  const quer = (nome) => typeof acoes[nome] === 'function' && acoes.aceita(nome, key)

  if (ehCima || ehBaixo) {
    if (!quer('giro')) return false
    if (ehClique && agora - eu.giro >= GIRO_DEDUP_MS) {
      eu.giro = agora
      acoes.giro((ehBaixo ? 1 : -1) * COROA_SENTIDO)
    }
    return true
  }
  if (ehSelect) {
    if (!quer('selecionar')) return resto
    if (ev === zosI.KEY_EVENT_PRESS) {
      eu.longa = false
      return true
    }
    if (ev === zosI.KEY_EVENT_LONG_PRESS) {
      eu.longa = true
      return false // segurar continua sendo do sistema
    }
    if (ehClique) {
      if (eu.longa) return false
      if (agora - eu.clique >= CLIQUE_DEDUP_MS) {
        eu.clique = eu.agiu = agora
        acoes.selecionar()
      }
    }
    return true // RELEASE e outros sinais do mesmo clique: consumidos sem ação
  }
  if (ehVoltar) {
    if (!quer('voltar')) return resto
    if (ehClique && agora - eu.clique >= CLIQUE_DEDUP_MS) {
      eu.clique = eu.agiu = agora
      acoes.voltar(key)
    }
    return true
  }
  return false
}

// Deslizar para a direita com uma camada aberta fecha a camada em vez de sair da tela
export function aoDeslizarVoltar(fn) {
  chamar(zosI.offGesture)
  chamar(zosI.onGesture, { callback: (ev) => (acordar(), ev === zosI.GESTURE_RIGHT ? fn() : false) })
}
export const soltarGesto = () => chamar(zosI.offGesture)
