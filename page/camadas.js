// Camadas por cima das telas do local: início, lista de locais, Sobre e QR.
// Nascem ao abrir e são apagadas ao fechar. y0 = topo da tela em que a pessoa está.
import {
  C, QUAD, W, H, CX, ESQ, DIR, text, rect, setRect, img, trocarImg, area, aoTocar, apagar, mostrar, setTexto, setCor,
  clamp, placarCor, maiusc, versao, lerSv,
} from './base'
import { t, dataCurta } from './i18n'

// ─── Início ───────────────────────────────────────────────────────
// Diagramação da ArtBombs (27/12/2026): ícones de 95 px; nome, placar e traço centrados na altura do ícone.
// No quadrado, a mesma composição a 81,25% em volta do centro, para acompanhar o fundo.
const GI = QUAD
  ? { fundo: { x: 0, y: 30, l: 390 }, ic: { x: 46, l: 78 }, tx: 142, tw: 226, y: [167, 275], nome: 34, sub: 18, dyN: -20, dyS: 11, dyT: 28, sobre: { y: 339, h: 36, size: 20 }, toque: { x: 30, w: 330, h: 104 } }
  : { fundo: { x: 0, y: 0, l: 480 }, ic: { x: 91, l: 95 }, tx: 205, tw: 232, y: [169, 302], nome: 40, sub: 20, dyN: -25, dyS: 13, dyT: 35, sobre: { y: 383, h: 38, size: 22 }, toque: { x: 66, w: 360, h: 120 } }

// opcoes: [{ nome, icone (sem extensão), sub() }] (praias, represas); a 3ª posição do cursor é o Sobre
export function criarInicio({ y0, cursor, opcoes, escolher }) {
  const L = []
  const add = (w) => (L.push(w), w)
  // fundo com evento vazio: segura os toques das telas por baixo
  if (QUAD) aoTocar(add(rect(0, y0, W, H, C.bg, 0)), () => {})
  aoTocar(add(img(GI.fundo.x, y0 + GI.fundo.y, GI.fundo.l, GI.fundo.l, 'hub_fundo.png')), () => {})
  const nome = []
  const sub = []
  const icone = []
  const lugarIcone = (i) => [GI.ic.x, y0 + GI.y[i] - GI.ic.l / 2, GI.ic.l, GI.ic.l]
  const arte = (i, c) => opcoes[i].icone + (i === c ? '.png' : '_off.png') // colorido só na opção escolhida
  opcoes.forEach((o, i) => {
    const y = GI.y[i]
    const co = i === cursor ? C.text : C.muted
    icone.push(add(img(...lugarIcone(i), arte(i, cursor))))
    nome.push(add(text(y0, { x: GI.tx, w: GI.tw, y: y + GI.dyN - 26, h: 52, text: o.nome, size: GI.nome, color: co, align: ESQ })))
    sub.push(add(text(y0, { x: GI.tx + 2, w: GI.tw, y: y + GI.dyS - 13, h: 28, text: o.sub(), size: GI.sub, color: C.muted, align: ESQ })))
  })
  const sobre = add(text(y0, { x: CX - 70, w: 140, ...GI.sobre, text: t('Sobre'), color: cursor === 2 ? C.text : C.muted }))
  const lugar = (c) => (c === 2 ? [CX - 18, y0 + GI.sobre.y + GI.sobre.h] : [GI.tx + 2, y0 + GI.y[c] + GI.dyT])
  const traco = add(rect(...lugar(cursor), 36, 4, C.propria, 2))
  opcoes.forEach((o, i) => add(area(GI.toque.x, y0 + GI.y[i] - GI.toque.h / 2, GI.toque.w, GI.toque.h, () => escolher(i))))
  add(area(CX - 80, y0 + GI.sobre.y - 8, 160, GI.sobre.h + 20, () => escolher(2)))
  return {
    y0,
    cursor: () => cursor,
    mover(c) {
      if (c === cursor) return
      const cores = [nome[0], nome[1], sobre]
      setCor(cores[cursor], C.muted)
      setCor(cores[c], C.text)
      for (const i of [cursor, c]) if (icone[i]) trocarImg(icone[i], ...lugarIcone(i), arte(i, c))
      cursor = c
      setRect(traco, ...lugar(c), 36, 4, C.propria, 2)
    },
    atualizar: () => sub.forEach((w, i) => setTexto(w, opcoes[i].sub())),
    fechar: () => L.forEach(apagar),
  }
}

// ─── Lista de municípios ou represas ──────────────────────────────
// Municípios: 15 de norte a sul, janela de 5 linhas que acompanha o cursor, região no título.
const GL = QUAD
  ? {
      p: { titY: 18, regY: 44, setaY: 72, y: 100, passo: 54, x: 20, w: 350, nomeX: 44, nomeW: 224, valX: 268 },
      r: { titY: 64, y: 118, passo: 58, x: 20, w: 350, nomeX: 44, nomeW: 224, valX: 268 },
    }
  : {
      p: { titY: 46, regY: 74, setaY: 100, y: 128, passo: 50, x: 72, w: 336, nomeX: 96, nomeW: 210, valX: 300 },
      r: { titY: 82, y: 140, passo: 52, x: 72, w: 336, nomeX: 96, nomeW: 210, valX: 300 },
    }
const LINHAS = 5

// itens: [{ id, n nome, r região, p próprias, t total }] · escolher(item) · cancelar()
export function criarLista({ y0, tipo, id, itens, escolher, cancelar }) {
  const L = []
  const add = (w) => (L.push(w), w)
  const Li = GL[tipo]
  const alt = Li.passo - 4
  const linhasVis = Math.min(LINHAS, itens.length)
  const maxJanela = Math.max(0, itens.length - LINHAS)
  const placar = (m) => (m.t > 0 ? m.p + '/' + m.t : '--')
  let cursor = Math.max(0, itens.findIndex((m) => m.id === id))
  let janela = clamp(cursor - 2, 0, maxJanela)
  let regiao, cima, baixo

  aoTocar(add(rect(0, y0, W, H, C.bg, 0)), () => {}) // bloqueia toques nas telas por baixo
  aoTocar(add(text(y0, { x: CX - 120, w: 240, y: Li.titY, h: 30, text: t('locais_' + tipo), size: 20, color: C.muted })), cancelar)
  if (itens.length > LINHAS) {
    const fim = Li.y + LINHAS * Li.passo
    regiao = add(text(y0, { x: CX - 120, w: 240, y: Li.regY, h: 30, text: '', size: 22, color: C.ciano }))
    // setas: toque rola a janela (para quem não usa a coroa)
    cima = add(text(y0, { x: CX - 40, w: 80, y: Li.setaY, h: 26, text: '▲', size: 18, color: C.muted }))
    baixo = add(text(y0, { x: CX - 40, w: 80, y: fim + 2, h: 26, text: '▼', size: 18, color: C.muted }))
    add(area(CX - 80, y0 + Li.setaY - 4, 160, 34, () => rolar(-LINHAS)))
    add(area(CX - 80, y0 + fim, 160, 40, () => rolar(LINHAS)))
  }
  const marcador = add(rect(Li.x, y0 + Li.y + (cursor - janela) * Li.passo + 2, Li.w, alt, C.track, alt / 2))
  const linhas = []
  for (let i = 0; i < linhasVis; i++) {
    const y = y0 + Li.y + i * Li.passo
    const m = itens[janela + i]
    linhas.push({
      marca: add(rect(Li.nomeX - 14, y + Li.passo / 2 - 3, 6, 6, C.propria, 3)),
      nome: add(text(0, { x: Li.nomeX, w: Li.nomeW, y, h: Li.passo, text: m.n, size: 24, color: C.muted, align: ESQ })),
      val: add(text(0, { x: Li.valX, w: 92, y, h: Li.passo, text: placar(m), size: 24, color: placarCor(m.p, m.t), align: DIR })),
    })
    add(area(Li.x, y, Li.w, Li.passo, () => escolher(itens[janela + i])))
  }
  let vista = janela // janela que está desenhada
  pintar()

  function pintar() {
    linhas.forEach((ln, i) => {
      const m = itens[janela + i]
      if (vista !== janela) {
        setTexto(ln.nome, m.n)
        setTexto(ln.val, placar(m))
        setCor(ln.val, placarCor(m.p, m.t))
      }
      mostrar(ln.marca, m.id === id)
      setCor(ln.nome, janela + i === cursor ? C.text : C.muted)
    })
    vista = janela
    setRect(marcador, Li.x, y0 + Li.y + (cursor - janela) * Li.passo + 2, Li.w, alt, C.track, alt / 2)
    if (!regiao) return
    setTexto(regiao, maiusc(itens[cursor].r))
    setCor(cima, janela > 0 ? C.text : C.track)
    setCor(baixo, janela < maxJanela ? C.text : C.track)
  }
  function rolar(n) {
    janela = clamp(janela + n, 0, maxJanela)
    cursor = clamp(cursor, janela, janela + linhasVis - 1)
    pintar()
  }
  return {
    mover(dir) {
      const novo = clamp(cursor + dir, 0, itens.length - 1)
      if (novo === cursor) return
      cursor = novo
      if (novo < janela) janela = novo
      if (novo >= janela + LINHAS) janela = novo - LINHAS + 1
      pintar()
    },
    confirmar: () => escolher(itens[cursor]),
    fechar: () => L.forEach(apagar),
  }
}

// ─── Sobre ────────────────────────────────────────────────────────
const GS = QUAD
  ? {
      ver: { x: 45, w: 300, y: 16, h: 28, size: 18 }, logo: [36, 52, 299, 90], sub: { x: 128, w: 246, y: 98, h: 30, size: 20 },
      escura: [148, 80], linhas: [151, 176, 201], linha: { h: 24, size: 17 }, clara: [228, 40], datas: { y: 230, h: 36, size: 17 },
      apoio: [99, 296, 192, 112], apoie: { x: 99, w: 128, y: 298, h: 26, size: 16 }, toque: [90, 290, 210, 78], qr: [27, 57, 336],
    }
  : {
      ver: { x: 100, w: 280, y: 26, h: 32, size: 20 }, logo: [80, 64, 320, 96], sub: { x: 178, w: 262, y: 112, h: 32, size: 22 },
      escura: [183, 94], linhas: [189, 216, 243], linha: { h: 26, size: 19 }, clara: [277, 48], datas: { y: 282, h: 38, size: 20 },
      apoio: [144, 344, 192, 112], apoie: { x: 144, w: 128, y: 346, h: 26, size: 16 }, toque: [132, 338, 216, 80], qr: [72, 67, 336],
    }

// boletins: { p: 'AAAA-MM-DD', r: … } · tempos: medidos na última abertura de um local
export function criarSobre({ y0, boletins, tempos, medida, abrirQR }) {
  const L = []
  const add = (w) => (L.push(w), w)
  const im = ([x, y, w, h], src) => add(img(x, y0 + y, w, h, src))
  aoTocar(add(rect(0, y0, W, H, C.bg, 0)), () => {})
  const v = versao()
  const sv = lerSv() // serviço do celular com outra versão: aparece ao lado (Zepp App precisa ser reaberto)
  const rotulo = 'v' + v + (sv && sv !== v ? ' · ' + t('celular') + sv : '')
  const ver = add(text(y0, { ...GS.ver, text: rotulo, color: C.ciano }))
  im(GS.logo, 'sobre_logo.png')
  add(text(y0, { ...GS.sub, text: t('subtitulo'), align: ESQ }))
  add(rect(0, y0 + GS.escura[0], W, GS.escura[1], C.faixaEscura))
  ;['sobre1', 'sobre2', 'sobre3'].forEach((k, i) => add(text(y0, { y: GS.linhas[i], ...GS.linha, text: t(k), color: i === 2 ? C.ciano : C.branco })))
  add(rect(0, y0 + GS.clara[0], W, GS.clara[1], C.faixaClara))
  // "Praias 20/12 · Represas 23/12": boletins dos últimos locais vistos
  const datas = [boletins.p && t('Praias') + ' ' + dataCurta(boletins.p), boletins.r && t('Represas') + ' ' + dataCurta(boletins.r)]
  const linhaDatas = datas.filter(Boolean).join(' · ')
  const faixa = add(text(y0, { ...GS.datas, text: linhaDatas, color: C.branco }))
  // Diagnóstico: tocar na versão troca as datas pelos tempos do último local aberto, do toque até
  // placar · anel · 1ª lista · tudo pronto. Outro toque: último anel pintado (nº de pontos: limpar ·
  // segmentos · círculos · espera até a tela).
  const linhas = [linhaDatas]
  if (tempos) linhas.push([tempos.placar, tempos.anel, tempos.lista, tempos.tudo].join(' · ') + ' ms')
  if (medida) linhas.push('anel ' + medida.n + ': ' + [medida.limpa, medida.poli, medida.circ, medida.pausa].join(' · '))
  let qual = 0
  aoTocar(ver, () => {
    qual = (qual + 1) % linhas.length
    setTexto(faixa, linhas[qual])
  })
  im(GS.apoio, 'sobre_apoio.png')
  add(text(y0, { ...GS.apoie, text: t('apoie'), align: ESQ, color: C.branco }))
  const [x, y, w, h] = GS.toque
  add(area(x, y0 + y, w, h, abrirQR))
  return { fechar: () => L.forEach(apagar) }
}

// QR do apoio: toque em qualquer lugar, coroa ou deslizar para a direita fecha
export function criarQR({ y0, fechar }) {
  const [x, y, l] = GS.qr
  const L = [rect(0, y0, W, H, C.bg, 0), img(x, y0 + y, l, l, 'qr.png'), area(0, y0, W, H, fechar)]
  return { fechar: () => L.forEach(apagar) }
}
