// Telas de um local: resumo (anel), listas de 5 pontos e critério, em telas de altura cheia.
// No Balance cada widget custa ~10 ms para criar (medido na 1.0.2). Por isso:
//  · tudo é reaproveitado ao trocar de local; só nasce o que falta, um pedaço por vez (`passo`);
//  · a tela mais perto de onde a pessoa está é montada primeiro;
//  · linha da lista = 4 widgets (o histórico é uma imagem só).
import { createWidget, widget, prop } from '@zos/ui'
import {
  C, QUAD, W, H, P, CX, ESQ, text, rect, setRect, img, area, aoTocar, apagar, mostrar, setTexto, setCor,
  cor, placarCor, maiusc, depois, erroNaTela,
} from './base'
import { MAX_PONTOS, HIST_VIS } from '../shared/praias'
import { t, dataCurta } from './i18n'

const ddmm = dataCurta // "08/11" em PT, "Nov 8" em EN

// Geometria de cada tela. Redondo = valores da v1.0 dos dois apps (Balance).
const G = QUAD
  ? {
      // Resumo: anel 340 no alto; status abaixo do anel (cantos arredondados do Bip 6 ~86 px)
      anel: { x: 25, y: 26, d: 340 },
      titulo: { x: 70, w: 250, y: 82, h: 32, size: 22 }, traco: { y: 114 },
      placar: { y: 120, h: 92, size: 80 }, lbl: { y: 210, h: 32, size: 24 }, impr: { y: 246, h: 32, size: 24 },
      regiao: { x: 95, w: 200, y: 284, h: 26, size: 18 }, status: { x: 20, w: 350, y: 384, h: 30, size: 20 },
      cab: 16, linY: 62, linPasso: 74, dotX: 22, nomeX: 46, hqFim: 368, subW: 320, // 5 linhas de 74 px
      critDy: -24,
    }
  : {
      anel: { x: 40, y: 40, d: 400 },
      titulo: { x: 90, w: 300, y: 104, h: 36, size: 24 }, traco: { y: 140 },
      placar: { y: 148, h: 110, size: 96 }, lbl: { y: 256, h: 36, size: 26 }, impr: { y: 300, h: 36, size: 26 },
      regiao: { x: 120, w: 240, y: 368, h: 26, size: 18 }, status: { x: 40, w: 400, y: 338, h: 30, size: 20 },
      cab: 44, linY: 92, linPasso: 66, dotX: 68, nomeX: 92, hqFim: 404, subW: 300,
      critDy: 0,
    }
const POR_TELA = 5
const VELHO_DIAS = { S: 10, M: 40 } // semanal / mensal: passou disso = data em amarelo
// Histórico na linha do nome: quadradinhos à direita (sobra largura para nomes longos)
const HQ_PASSO = 11
const HQ_X = G.hqFim - HIST_VIS * HQ_PASSO // 360 (redondo) · 324 (quadrado)
const NOME_W = HQ_X - 6 - G.nomeX // 262 · 272
const tamNome = (n) => (n.length <= 15 ? 26 : n.length <= 19 ? 24 : 22)
const PASSO_ANEL = 6 // graus por trapézio (a corda se afasta do arco 0,3 px)
const SEGMENTOS_POR_VEZ = 12 // com a tela inicial na frente; com o local aberto, o anel sai de uma vez
const FATIA_MS = 30

// Anel: 0° = 3h, horário (ARC do Zepp OS). 1º segmento no topo. Muitos pontos → traço mais fino,
// para o vão aparecer (no relógio a ponta arredondada fica DENTRO do ângulo do segmento).
const ANEL_TOPO = 270
const anelTraco = (n) => (n > 24 ? 14 : n > 14 ? 18 : 22)
const anelVao = (n) => (n > 24 ? 2 : n > 14 ? 3 : 4)

const rotulo = (k) => (k === 'P' ? t('propria') : k === 'I' ? t('impropria') : t('naoClass'))
function diasDesde(iso) {
  if (!iso) return 999
  const ms = Date.parse(iso + 'T00:00:00-03:00')
  return isFinite(ms) ? Math.floor((Date.now() - ms) / 864e5) : 999
}
export const contar = (pts) => ({ n: pts.length, p: pts.filter((x) => x.k === 'P').length, i: pts.filter((x) => x.k === 'I').length })
// Mesmo boletim? (evita redesenhar tudo quando a resposta chega igual ao que já está na tela)
export const assinatura = (d) => (d ? d.d + '|' + (d.pts || []).map((p) => p.c + p.n + (p.l || p.b || '') + p.k + (p.h || []).join('')).join() : '')
const chaveDe = (tipo, id, d) => tipo + id + '|' + assinatura(d)
const telasLista = (n) => Math.max(1, Math.ceil(n / POR_TELA))

// tocarNome(): abre a lista de locais · livre(pagina): pode nascer widget nessa página agora?
// pagina(): onde a pessoa está · aberto(): o local está à vista · terminou(): fila vazia
export function criarLocal({ tocarNome, livre, pagina, aberto, terminou }) {
  // cv: o canvas do anel { w, tem: o que está pintado, quer: o que está na fila, sujo: já recebeu tinta }
  const ui = { cv: null, anel: [], linhas: [], cab: [], cortina: [], descoberta: [], finais: [] } // descoberta[k]: tem linha velha à vista
  let tipo = ''
  let id = ''
  let d = { pts: [] }
  let pts = []
  let nTelas = 1
  let naTela = ''
  let resumoPronto = true
  let fila = []
  let andando = false
  let vivo = true
  let marcos = null // tempos desde o toque: { t0, placar, anel, lista, tudo }
  let ultimos = null
  let medida = null // último anel pintado: { n, limpa, poli, circ, pausa } em ms
  const marcar = (m) => {
    if (marcos && marcos[m] === undefined) marcos[m] = Date.now() - marcos.t0
  }

  // ─── Resumo ─────────────────────────────────────────────────────
  function criarResumo() {
    // O anel é um desenho só (CANVAS), embaixo dos textos. UM canvas para o app todo: o Balance não esconde
    // um canvas (VISIBLE não faz efeito), então dois ficam sempre um por cima do outro (erro da 1.0.5).
    // Sem canvas no aparelho → volta a um ARC por ponto.
    try {
      const w = widget.CANVAS === undefined ? null : createWidget(widget.CANVAS, { x: P(G.anel.x), y: P(G.anel.y), w: P(G.anel.d), h: P(G.anel.d) })
      ui.cv = w && typeof w.drawPoly === 'function' && typeof w.drawCircle === 'function' ? { w, tem: '', quer: '', sujo: false } : null
    } catch (e) {
      ui.cv = null
    }
    // Nome do local: toque (ou clique da coroa) abre a lista de municípios ou de represas
    ui.titulo = aoTocar(text(0, { ...G.titulo, text: '', color: C.muted }), tocarNome)
    ui.tituloTraco = rect(CX - 18, G.traco.y, 36, 3, C.muted, 2)
    ui.placar = text(0, { ...G.placar, text: '--' })
    ui.placarLbl = text(0, { ...G.lbl, text: '', color: C.muted })
    ui.impr = text(0, { ...G.impr, text: '', color: C.impropria })
    ui.status = text(0, { ...G.status, text: '', color: C.muted })
    ui.regiao = text(0, { ...G.regiao, text: '', color: C.nc })
  }

  function preencherResumo() {
    const { n, p, i } = contar(pts)
    setTexto(ui.titulo, maiusc(d.nome))
    setTexto(ui.placar, n ? p + '/' + n : '--')
    setCor(ui.placar, !n ? C.text : placarCor(p, n))
    setTexto(ui.placarLbl, n === 1 ? (p ? t('paraBanho1') : t('paraBanho0')) : p === 1 ? t('paraBanho1') : t('paraBanhoN'))
    setTexto(ui.impr, i ? i + (i === 1 ? t('impr1') : t('imprN')) : n ? t('nenhumaImpr') : '')
    setCor(ui.impr, i ? C.impropria : C.propria)
    setTexto(ui.regiao, d.reg || '')
    resumoPronto = true
  }

  let statusTxt = ''
  let statusCor = C.muted
  function status(txt, velho) {
    statusTxt = txt
    statusCor = velho ? C.atencao : C.muted
    if (!ui.status) return
    setTexto(ui.status, txt)
    setCor(ui.status, statusCor)
  }
  const statusBoletim = (origem) =>
    status(
      'CETESB · ' + ddmm(d.d) + (d.fr === 'M' ? ' · ' + t('mensal') : '') + (origem ? ' · ' + origem : ''),
      diasDesde(d.d) > VELHO_DIAS[d.fr === 'M' ? 'M' : 'S'],
    )

  // ─── Anel ───────────────────────────────────────────────────────
  // Segmento = trapézios ao longo do arco + um círculo em cada ponta (a ponta fica DENTRO do ângulo, como
  // no ARC do relógio) e um em cada emenda. Só operações já usadas no Mananciais SP; ~110 no pior caso.
  // L: pontos · de/ate: quais segmentos agora · m: onde anotar os tempos
  function desenharSegmentos(cv, L, de, ate, m) {
    const n = L.length
    const R0 = G.anel.d / 2
    const I = (v) => Math.round(P(v))
    const lw = anelTraco(n)
    const disco = (c, r, color) => cv.drawCircle({ center_x: c.x, center_y: c.y, radius: r, color })
    const em = (r, g) => ({ x: I(R0 + r * Math.cos((g * Math.PI) / 180)), y: I(R0 + r * Math.sin((g * Math.PI) / 180)) })
    // O canvas só recebe pixels inteiros: perto de cada ângulo, fica o ponto que cai mais certo na borda
    const C0 = P(R0)
    const perto = (r, g, menos, mais) => {
      const alvo = P(r)
      let melhor, erro = 9
      for (let x = g - menos; x <= g + mais + 0.01; x += 0.3) {
        const q = em(r, x)
        const e = Math.abs(Math.hypot(q.x - C0, q.y - C0) - alvo)
        if (e < erro) {
          erro = e
          melhor = q
        }
      }
      return melhor
    }
    // Um corte do anel: [ponto de fora, ponto de dentro]
    const corte = (g, menos, mais) => [perto(R0 + 0.3, g, menos, mais), perto(R0 - lw + 0.2, g, menos, mais)]
    let t = Date.now()
    const passou = () => -(t - (t = Date.now()))
    if (n === 1) {
      const c = { x: I(R0), y: I(R0) }
      disco(c, I(R0), cor(L[0].k))
      disco(c, I(R0 - lw), C.bg)
    }
    const circulos = []
    if (n > 1) {
      const passoG = 360 / n
      const ponta = ((lw / 2 / (R0 - lw / 2)) * 180) / Math.PI + anelVao(n) / 2
      for (let i = de; i < Math.min(ate, n); i++) {
        const color = cor(L[i].k)
        const g0 = ANEL_TOPO + i * passoG + ponta
        const g1 = Math.max(g0, ANEL_TOPO + (i + 1) * passoG - ponta)
        const partes = Math.max(1, Math.ceil((g1 - g0) / PASSO_ANEL))
        let u = corte(g0, 0, 0.6)
        for (let j = 1; j <= partes && g1 > g0; j++) {
          const g = g0 + ((g1 - g0) * j) / partes
          const v = j === partes ? corte(g1, 0.6, 0) : corte(g, 0.6, 0.6)
          cv.drawPoly({ data_array: [u[0], v[0], v[1], u[1]], color })
          if (j < partes) circulos.push([g, I(lw / 2) - 1, color])
          u = v
        }
        circulos.push([g0, I(lw / 2), color], [g1, I(lw / 2), color])
      }
    }
    m.poli += passou()
    circulos.forEach(([g, r, color]) => disco(em(R0 - lw / 2, g), r, color))
    m.circ += passou()
  }

  function comCanvas(f) {
    try {
      return f()
    } catch (e) {
      // o canvas falhou neste aparelho: volta aos arcos
      if (ui.cv) apagar(ui.cv.w)
      ui.cv = null
      fila = fila.filter((x) => !x.anel)
      fila.push({ pg: 0, f: arcos })
    }
  }

  // O local mudou. O anel anterior some junto com a troca dos textos; o novo entra logo em seguida, de uma
  // vez (com a tela inicial na frente, em partes, para não prender o toque).
  function trocarAnel(chave) {
    const cv = ui.cv
    if (cv.tem === chave) return marcar('anel')
    if (cv.quer === chave && fila.some((x) => x.anel)) return
    const L = pts
    const m = { n: L.length, limpa: 0, poli: 0, circ: 0, pausa: 0 }
    fila = fila.filter((x) => !x.anel)
    cv.tem = ''
    cv.quer = chave
    if (cv.sujo)
      comCanvas(() => {
        const t = Date.now()
        const lado = Math.round(P(G.anel.d))
        cv.w.drawRect({ x1: 0, y1: 0, x2: lado, y2: lado, color: C.bg })
        cv.sujo = false
        m.limpa = Date.now() - t
      })
    if (!ui.cv) return
    const parte = (de) => ({
      pg: 0,
      anel: true,
      f: () =>
        comCanvas(() => {
          const ate = aberto() ? L.length : de + SEGMENTOS_POR_VEZ
          cv.sujo = true
          desenharSegmentos(cv.w, L, de, ate, m)
          if (ate < L.length) fila.unshift(parte(ate))
          else {
            cv.tem = chave
            medida = m
            marcar('anel')
            const fim = Date.now()
            depois(1, () => (m.pausa = Date.now() - fim)) // o relógio leva este tempo para pôr o desenho na tela
          }
          return 'pausa'
        }),
    })
    fila.push(parte(0))
  }

  function arcos() {
    pintarArcos(0, Math.max(pts.length, ui.anel.length)) // de uma vez: cada quadro redesenha todos
    descobrirNome()
    marcar('anel')
  }

  // Reserva: um ARC por ponto
  function pintarArcos(de, ate) {
    const n = pts.length
    const passoG = n ? 360 / n : 360
    const vao = n > 1 ? anelVao(n) : 0
    for (let i = de; i < ate; i++) {
      if (i >= n) {
        mostrar(ui.anel[i], false)
        continue
      }
      const ini = (ANEL_TOPO + i * passoG + vao / 2) % 360
      const o = {
        x: P(G.anel.x), y: P(G.anel.y), w: P(G.anel.d), h: P(G.anel.d),
        start_angle: ini, end_angle: ini + Math.max(1, passoG - vao),
        color: cor(pts[i].k), line_width: P(anelTraco(n)),
      }
      if (!ui.anel[i]) {
        ui.anel[i] = createWidget(widget.ARC, o)
        ui.nomeCoberto = true
      } else {
        mostrar(ui.anel[i], true)
        ui.anel[i].setProperty(prop.MORE, o)
      }
    }
  }
  // Os arcos nascem por cima do nome e segurariam o toque: a área de toque do nome volta para a frente
  function descobrirNome() {
    if (ui.nomeCoberto) {
      if (ui.toqueNome) apagar(ui.toqueNome)
      const T = G.titulo
      ui.toqueNome = area(T.x, T.y - 12, T.w, T.h + 28, tocarNome)
      ui.nomeCoberto = false
    }
  }

  // ─── Listas ─────────────────────────────────────────────────────
  // Cortina preta por cima das linhas do local anterior, até a tela ser refeita (linha nova nasce por cima dela)
  function cobrir(k) {
    if (ui.cortina[k]) apagar(ui.cortina[k])
    ui.cortina[k] = rect(0, H * (1 + k), W, H, C.bg, 0)
    ui.descoberta[k] = false
  }

  function pintarCabecalho(k) {
    const n = pts.length
    const w = (s) => t(s + '_' + tipo)
    const a = k * POR_TELA + 1
    const b = Math.min(n, (k + 1) * POR_TELA)
    const s = b < a ? '' : n === 1 ? w('unico') : a === b ? w('um') + ' ' + a + t('de') + n : w('varios') + ' ' + a + '–' + b + t('de') + n
    if (!ui.cab[k]) ui.cab[k] = { w: text(H * (1 + k), { y: G.cab, h: 34, text: s, size: 22, color: C.muted }), s }
    else if (ui.cab[k].s !== s) setTexto(ui.cab[k].w, (ui.cab[k].s = s))
  }

  // Boletins anteriores, o mais recente na ponta (o atual já é o ponto grande)
  function pintarHistorico(ln, y, seq) {
    if (ln.seq === seq) return ln.hist.forEach((q) => mostrar(q, true))
    ln.hist.forEach(apagar)
    ln.seq = seq
    if (!seq) ln.hist = []
    else if (/^[PI]{1,4}$/.test(seq)) ln.hist = [img(HQ_X - 7, y + 10, 48, 16, 'h_' + seq + '.png')]
    else ln.hist = seq.split('').map((c, x) => rect(HQ_X + (HIST_VIS - seq.length + x) * HQ_PASSO, y + 14, 8, 8, cor(c), 2)) // com "sem classificação"
  }

  function pintarLinha(i) {
    const p = pts[i]
    let ln = ui.linhas[i]
    if (!p) {
      if (ln) [ln.dot, ln.nome, ln.sub, ...ln.hist].forEach((q) => mostrar(q, false))
      if (ln) ln.some = true
      return
    }
    const y = H * (1 + Math.floor(i / POR_TELA)) + G.linY + (i % POR_TELA) * G.linPasso
    const nome = String(p.n || '')
    const ref = tipo === 'r' ? p.b : p.l // represas: rio ou bairro · praias: trecho
    const sub = rotulo(p.k) + (ref ? ' · ' + ref : '')
    const co = cor(p.k)
    if (!ln) {
      ln = ui.linhas[i] = {
        nome_: nome, sub_: sub, cor_: co, seq: null, hist: [],
        dot: rect(G.dotX, y + 12, 14, 14, co, 7),
        nome: text(y, { x: G.nomeX, w: NOME_W, y: 0, h: 36, text: nome, size: tamNome(nome), align: ESQ }),
        sub: text(y, { x: G.nomeX, w: G.subW, y: 32, h: 26, text: sub, size: 18, color: co, align: ESQ }),
      }
    } else {
      if (ln.some) [ln.dot, ln.nome, ln.sub].forEach((q) => mostrar(q, true))
      ln.some = false
      if (ln.nome_ !== nome) {
        setTexto(ln.nome, nome)
        if (tamNome(nome) !== tamNome(ln.nome_)) ln.nome.setProperty(prop.MORE, { text_size: P(tamNome(nome)) })
        ln.nome_ = nome
      }
      if (ln.sub_ !== sub) setTexto(ln.sub, (ln.sub_ = sub))
      if (ln.cor_ !== co) {
        setRect(ln.dot, G.dotX, y + 12, 14, 14, co, 7)
        setCor(ln.sub, co)
        ln.cor_ = co
      }
    }
    // Nas represas o último de h é o boletim atual, então sai
    pintarHistorico(ln, y, (tipo === 'r' ? (p.h || []).slice(0, -1) : p.h || []).slice(-HIST_VIS).join(''))
  }

  // ─── Critério: logo depois da última lista ──────────────────────
  function pintarCriterio() {
    const fr = t('fonte') + t(d.fr === 'M' ? 'mensal' : 'semanal')
    const periodo = tipo === 'r' ? (d.ini && d.fim ? t('amostras') + ddmm(d.ini) + t('a') + ddmm(d.fim) : '') : d.d ? t('amostra') + ddmm(d.d) : ''
    if (ui.finais.length) {
      setTexto(ui.periodo, periodo)
      setTexto(ui.fonte, fr)
      return
    }
    const add = (w) => (ui.finais.push(w), w)
    const c = (s) => t(s + '_' + tipo)
    const y = H * (1 + nTelas) + G.critDy
    add(text(y, { y: 52, h: 34, text: t('criterio'), size: 22, color: C.muted }))
    add(text(y, { y: 96, h: 34, text: t('PROPRIA'), size: 26, color: C.propria }))
    add(text(y, { y: 130, h: 30, text: c('crit1'), size: 22 }))
    add(text(y, { y: 158, h: 30, text: c('crit2'), size: 22, color: C.muted }))
    add(text(y, { y: 200, h: 34, text: t('IMPROPRIA'), size: 26, color: C.impropria }))
    add(text(y, { y: 234, h: 30, text: c('crit3'), size: 22 }))
    add(text(y, { y: 262, h: 30, text: c('crit4'), size: 22, color: C.muted }))
    ui.periodo = add(text(y, { y: 314, h: 30, text: periodo, size: 20, color: C.muted }))
    ui.fonte = add(text(y, { y: 350, h: 28, text: fr, size: 20, color: C.muted }))
    add(text(y, { y: 400, h: 28, text: 'ArtBombs', size: 18, color: C.nc }))
  }

  // ─── Fila ───────────────────────────────────────────────────────
  // Cada item: { pg: página do swiper, f: o que fazer }. Vale o primeiro da página livre mais próxima.
  // f devolve 'pausa' para o relógio desenhar antes do item seguinte.
  function enfileirar(trocou) {
    fila = fila.filter((x) => x.anel) // os anéis têm controle próprio (trocarAnel)
    const por = (pg, f) => fila.push({ pg, f })
    for (let k = 0; k < ui.cab.length; k++) {
      if (!ui.cab[k]) continue
      if (trocou || (k >= nTelas && !ui.cortina[k])) ui.descoberta[k] = true
      if (ui.descoberta[k] && k < 2) cobrir(k)
    }
    // as de baixo logo em seguida (~5 ms), para o placar aparecer antes; ninguém chega à 4ª tela nesse tempo
    if (ui.descoberta.some((x) => x)) por(-1, () => ui.descoberta.forEach((x, k) => x && cobrir(k)))
    if (ui.cv) trocarAnel(naTela)
    else por(0, arcos)
    for (let k = 0; k < nTelas; k++) {
      const ultima = (k + 1) * POR_TELA - 1
      for (let i = k * POR_TELA; i <= ultima; i++)
        por(1 + k, () => {
          if (i % POR_TELA === 0) pintarCabecalho(k)
          pintarLinha(i)
          if (i < ultima) return
          if (ui.cortina[k]) apagar(ui.cortina[k])
          ui.cortina[k] = null
          ui.descoberta[k] = false
          if (k === 0) marcar('lista')
        })
    }
    por(1 + nTelas, pintarCriterio)
    andar()
  }

  function proximo() {
    const aqui = pagina()
    let melhor = -1
    let menor = 1e9
    for (let i = 0; i < fila.length; i++) {
      const { pg } = fila[i]
      if (pg < 0) return i // cortinas primeiro
      const dist = Math.abs(pg - aqui)
      if (dist < menor && livre(pg)) {
        menor = dist
        melhor = i
      }
    }
    return melhor
  }

  // Trabalha uns 30 ms e devolve a vez, para o relógio desenhar e atender o toque
  function passo() {
    andando = false
    if (!vivo) return
    const fim = Date.now() + FATIA_MS
    do {
      const i = proximo()
      if (i < 0) return // nada livre agora: `andar` de novo quando a camada fechar
      const [item] = fila.splice(i, 1)
      try {
        if (item.f() === 'pausa') break
      } catch (e) {
        fila = []
        return erroNaTela('montar', e)
      }
    } while (fila.length && Date.now() < fim)
    if (fila.length) return andar()
    marcar('tudo')
    if (marcos) ultimos = { ...marcos, anel: marcos.anel ?? marcos.placar, lista: marcos.lista ?? marcos.placar } // o que já estava pronto
    marcos = null
    terminou()
  }

  function andar() {
    if (andando || !vivo || !fila.length) return
    andando = true
    depois(5, passo)
  }

  // ─── Para fora ──────────────────────────────────────────────────
  return {
    andar,
    // Cria o resumo antes da tela inicial, que nasce por cima e o esconde. Daí em diante ele só é
    // repintado, e dá para fazer isso com o início na frente: no toque, o anel já está pronto.
    preparar() {
      if (!ui.placar) criarResumo()
    },
    repinta: () => !!ui.cv, // o anel muda sem criar widget?
    medida: () => medida,
    ocupado: () => fila.length > 0,
    telas: () => 2 + nTelas, // resumo + listas + critério
    status,
    tempos: () => ultimos,
    sair() {
      vivo = false
    },

    // Novos dados (outro local, ou boletim novo do mesmo). origem: '' | 'salvo' | 'offline' | null (sem boletim)
    definir(novoTipo, novoId, novo, origem) {
      const trocou = tipo !== novoTipo || id !== novoId
      const mudouTipo = tipo !== novoTipo
      tipo = novoTipo
      id = novoId
      d = novo
      if (origem === null) status(t('atualizando'), false)
      else statusBoletim(origem)
      const nova = chaveDe(tipo, id, d)
      if (nova === naTela) return
      naTela = nova
      pts = (d.pts || []).slice(0, MAX_PONTOS)
      const telas = telasLista(pts.length)
      if (mudouTipo || telas !== nTelas) {
        ui.finais.forEach(apagar)
        ui.finais = []
      }
      nTelas = telas
      resumoPronto = false
      if (ui.placar) preencherResumo()
      enfileirar(trocou)
    },

    // A pessoa abriu o local: garante o resumo na tela e começa a contar o tempo
    mostrar(t0) {
      marcos = { t0 }
      if (!ui.placar) {
        criarResumo()
        status(statusTxt, statusCor === C.atencao)
        resumoPronto = false
      }
      if (!resumoPronto) preencherResumo()
      marcar('placar')
      if (fila.length) return andar()
      ;['anel', 'lista', 'tudo'].forEach(marcar) // já estava tudo pronto
      ultimos = marcos
      marcos = null
    },
  }
}
