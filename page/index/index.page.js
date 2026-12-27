// Balneabilidade SP: uma página só. As telas do local ficam embaixo; início, lista, Sobre e QR são camadas.
// (Até a 1.0.2 eram três páginas: no Balance, só trocar de página levava mais de 1 s.)
//
//  início ──toque/coroa──► local ──toque no nome──► lista ──► local
//    ▲  └──► Sobre ──► QR     └──deslizar para a direita──► início
import { BasePage } from '@zeppos/zml/base-page'
import { writeFileSync } from '@zos/fs'
import {
  H, K_TIPO, K_LOCAL, K_CACHE, K_MUNS, clamp, depois, lerTexto, gravarTexto, lerJSON, gravarJSON, abrirPlacares,
  marcarHora, aindaVale, gravarSv, erroNaTela, swiper, travarRolagem, paginaAtual, posicao, encaixar,
  irParaTopo, recarregar, esquecerLidos, acordar, ligarTela,
  soltarTela, travarClique, aoDeslizarVoltar, soltarGesto, ehVoltarSistema,
} from '../base'
import { criarLocal, contar, assinatura } from '../local'
import { criarInicio, criarLista, criarSobre, criarQR } from '../camadas'
import { MUN_PADRAO, MUNS_FIXOS, MUNS_ORDEM, munValido } from '../../shared/praias'
import { REPRESAS, REP_PADRAO, REP_PONTE, repValida, acharRepresa } from '../../shared/represas'
import { t, dataCurta } from '../i18n'

const K_INICIO = 'bsp_inicio' // hora do último pedido de placares
const K_DIRETO = 'bsp_direto' // página recarregada: abrir já no local
const TIPOS = ['p', 'r']

// Ponte para mostradores (lida com openSync + appId, API 3). Só ASCII. Sempre a Guarapiranga.
function gravarPonte(d) {
  try {
    const c = contar(d.pts || [])
    writeFileSync({
      path: 'balne.json',
      data: JSON.stringify({ f: 1, s: 'GUAR', d: d.d, p: c.p, n: c.n, ts: d.ts }),
      options: { encoding: 'utf8' },
    })
  } catch (e) {}
}

function criarApp(pedir) {
  let viva = true
  let camada = 'inicio' // 'inicio' | 'sobre' | 'qr' | 'local' | 'lista'
  let inicio, lista, sobre, qr, teclas
  let assento = 0 // cada camada de início tem o seu; mudou = o encaixe pendente não vale mais
  let aoTerminar = null
  let placares, tipo
  const sel = {} // último local de cada tipo
  const guardados = {} // pacotes já lidos do armazenamento
  let muns = null

  const nomeDe = (k, id) => (k === 'r' ? acharRepresa(id).nome : (MUNS_FIXOS[id] || [''])[0])
  const chave = () => K_CACHE(tipo, sel[tipo])
  const dadosDe = (k, id) => {
    const c = K_CACHE(k, id)
    if (!(c in guardados)) guardados[c] = lerJSON(c)
    return guardados[c]
  }

  const local = criarLocal({
    tocarNome: () => abrirLista(),
    pagina: paginaAtual,
    aberto: () => camada === 'local',
    // Com uma camada aberta, o que nasce na mesma tela ficaria por cima dela. No início (sempre visto antes
    // de escolher), só as duas primeiras listas são adiantadas.
    // O anel em canvas não cria nada: pode ser repintado por baixo de qualquer camada.
    livre: (pg) => camada === 'local' || (pg === 0 && local.repinta()) || (paginaAtual() === 0 && pg >= 1 && (camada === 'lista' || pg <= 2)),
    terminou: () => {
      const f = aoTerminar
      aoTerminar = null
      if (f) f()
    },
  })

  // ─── Início ─────────────────────────────────────────────────────
  function abrirInicio(primeira) {
    camada = 'inicio'
    soltarGesto() // no início, deslizar para a direita sai do app
    assento++
    if (primeira) {
      swiper(1, false)
      travarRolagem(true)
      desenharInicio(0, TIPOS.indexOf(tipo))
    } else {
      desenharInicio(H * paginaAtual(), TIPOS.indexOf(tipo))
      depois(300, () => assentar(assento, 0, null)) // trava só depois que a página parar no lugar
    }
    travarClique(teclas)
    // Placares novos dos dois tipos: só depois que a tela apareceu e se passaram da validade
    if (!TIPOS.every((k) => placares.ler(k, sel[k])) || !aindaVale(K_INICIO)) depois(600, () => viva && camada === 'inicio' && pedirPlacares())
  }

  // No deslize que abre o início, o dedo também puxa a página alguns px. Travar na hora congelava a página
  // fora do encaixe (1.0.3: tela uns 30 px para cima). Espera ela parar; se não encaixar sozinha, pede ao
  // sistema; em último caso, redesenha o início onde a página ficou.
  function assentar(meu, vez, antes) {
    if (!viva || meu !== assento || (camada !== 'inicio' && camada !== 'sobre' && camada !== 'qr')) return
    const alvo = inicio.y0
    const y = posicao()
    const fora = (y !== null && Math.abs(y - alvo) > 2) || H * paginaAtual() !== alvo
    if (vez < 5 && fora) {
      if (antes !== null && Math.abs(y - antes) <= 1) encaixar(alvo / H) // parou fora do lugar
      return depois(120, () => assentar(meu, vez + 1, y))
    }
    if (alvo === 0 && !fora) swiper(local.telas(), false) // fora da primeira tela só trava: reaplicar ali poderia mudar a posição
    travarRolagem(true)
    // Valor sem sentido (firmware que não informa a posição): fica com a tela marcada pelo swiper
    const certo = y !== null && Math.abs(y - H * paginaAtual()) < H / 2 ? y : H * paginaAtual()
    if (camada === 'inicio' && Math.abs(certo - alvo) > 2) {
      const velho = inicio
      desenharInicio(certo, velho.cursor())
      velho.fechar()
    }
  }

  function desenharInicio(y0, cursor) {
    inicio = criarInicio({
      y0,
      cursor,
      opcoes: TIPOS.map((k) => ({
        nome: t(k === 'p' ? 'Praias' : 'Represas'),
        icone: k === 'p' ? 'ic_praias' : 'ic_represas',
        sub: () => {
          const x = placares.ler(k, sel[k])
          return nomeDe(k, sel[k]) + (x ? ' · ' + x.p + '/' + x.n : '')
        },
      })),
      escolher,
    })
  }

  function escolher(i) {
    if (camada !== 'inicio') return
    if (i === 2) return abrirSobre()
    const t0 = Date.now()
    const longe = paginaAtual() > 0 || posicao() > 2
    const mudou = tipo !== TIPOS[i]
    assento++
    tipo = TIPOS[i]
    camada = 'local'
    carregar()
    local.mostrar(t0)
    travarRolagem(false)
    swiper(local.telas()) // destravar volta para rolagem livre → reaplica o swiper
    if (longe)
      irParaTopo(() => {
        gravarTexto(K_DIRETO, '1')
        recarregar()
      })
    inicio.fechar()
    inicio = null
    entrarNoLocal()
    if (mudou) depois(300, () => gravarTexto(K_TIPO, tipo))
  }

  function entrarNoLocal() {
    camada = 'local'
    aoDeslizarVoltar(voltar)
    travarClique(teclas) // o clique dobrado que abriu esta tela não abre a lista
    local.andar()
  }

  // ─── Local ──────────────────────────────────────────────────────
  function carregar() {
    const id = sel[tipo]
    const d = dadosDe(tipo, id)
    aoTerminar = null
    if (d) {
      const vale = aindaVale(chave())
      local.definir(tipo, id, d, vale ? '' : t('salvo'))
      if (vale) return
      // o pedido espera a tela terminar de montar
      if (local.ocupado()) aoTerminar = () => viva && pedirLocal()
      else pedirLocal()
    } else {
      local.definir(tipo, id, { nome: nomeDe(tipo, id), reg: tipo === 'p' ? (MUNS_FIXOS[id] || [])[1] : '', pts: [] }, null)
      pedirLocal()
    }
  }

  function itensDaLista() {
    if (tipo === 'r')
      return REPRESAS.map((r) => {
        const x = placares.ler('r', r.id) || {}
        return { id: r.id, n: r.nome, r: '', p: x.p, t: x.n }
      })
    if (!muns) muns = lerJSON(K_MUNS) || []
    return muns.length ? muns : MUNS_ORDEM.map((id) => ({ id, n: MUNS_FIXOS[id][0], r: MUNS_FIXOS[id][1] }))
  }

  function abrirLista() {
    if (camada !== 'local' || paginaAtual() !== 0) return
    camada = 'lista'
    swiper(local.telas(), false)
    travarRolagem(true)
    const y = posicao() // se a página ainda estava se ajeitando, a lista nasce onde ela parou
    try {
      lista = criarLista({ y0: y < H / 2 ? y || 0 : 0, tipo, id: sel[tipo], itens: itensDaLista(), escolher: trocarLocal, cancelar: () => fecharLista() })
    } catch (e) {
      erroNaTela('lista', e)
    }
    travarClique(teclas)
  }

  function fecharLista(m) {
    if (camada !== 'lista') return
    camada = 'local'
    const t0 = Date.now()
    if (m && m.id !== sel[tipo]) {
      sel[tipo] = m.id
      carregar()
      local.mostrar(t0)
      depois(300, () => gravarTexto(K_LOCAL[tipo], sel[tipo]))
    }
    travarRolagem(false)
    swiper(local.telas())
    if (posicao() > 2) irParaTopo(() => {})
    if (lista) lista.fechar()
    lista = null
    entrarNoLocal()
  }
  const trocarLocal = (m) => fecharLista(m)

  // ─── Sobre e QR ─────────────────────────────────────────────────
  const boletim = (k) => (placares.ler(k, sel[k]) || {}).d
  function abrirSobre() {
    camada = 'sobre'
    aoDeslizarVoltar(voltar)
    sobre = criarSobre({ y0: inicio.y0, boletins: { p: boletim('p'), r: boletim('r') }, tempos: local.tempos(), medida: local.medida(), abrirQR })
    travarClique(teclas)
  }
  function fecharSobre() {
    sobre.fechar()
    sobre = null
    camada = 'inicio'
    soltarGesto()
    travarClique(teclas)
  }
  function abrirQR() {
    if (camada !== 'sobre') return
    camada = 'qr'
    qr = criarQR({ y0: inicio.y0, fechar: fecharQR })
    travarClique(teclas)
  }
  function fecharQR() {
    if (camada !== 'qr') return
    camada = 'sobre'
    qr.fechar()
    qr = null
    travarClique(teclas)
  }

  // Deslizar para a direita, ou botão de voltar. false = o sistema decide (sai do app).
  function voltar() {
    if (camada === 'qr') fecharQR()
    else if (camada === 'sobre') fecharSobre()
    else if (camada === 'lista') fecharLista()
    else if (camada === 'local') abrirInicio()
    else return false
    return true
  }

  // ─── Pedidos ao celular ─────────────────────────────────────────
  function pedirPlacares() {
    pedir({ method: 'inicio.get', params: { mun: sel.p } })
      .then((r) => {
        gravarSv(r && r.sv)
        if (!r || !r.placar || !Object.keys(r.placar).length) return
        marcarHora(K_INICIO)
        if (placares.juntar(r.placar) && viva && inicio) inicio.atualizar()
      })
      .catch(() => {})
  }

  function pedirLocal() {
    const k = tipo
    const id = sel[tipo]
    const c = chave()
    const naTela = () => viva && k === tipo && id === sel[tipo]
    pedir({ method: 'local.get', params: { tipo: k, id } })
      .then((r) => {
        gravarSv(r && r.sv)
        if (!r || !r.ok) throw new Error((r && r.error) || 'sem dados')
        const { muns: M, ...p } = r.payload
        p.nome = nomeDe(k, id) || p.nome
        if (assinatura(p) !== assinatura(guardados[c])) gravarJSON(c, p)
        guardados[c] = p
        if (!r.stale) marcarHora(c)
        if (M && M.length) {
          muns = M
          gravarJSON(K_MUNS, M)
        }
        if (id === REP_PONTE) gravarPonte(p)
        const n = contar(p.pts || [])
        const mudou = placares.juntar({ [k + ':' + id]: { nome: p.nome, p: n.p, n: n.n, d: p.d } })
        if (!viva) return
        if (mudou && inicio) inicio.atualizar()
        if (!naTela()) return // trocou de local no meio da busca
        const antes = local.telas()
        local.definir(k, id, p, r.stale ? t('offline') : '')
        if (local.telas() !== antes && camada === 'local') swiper(local.telas())
      })
      .catch((e) => {
        if (!naTela()) return
        const d = guardados[c]
        const msg = String((e && e.message) || e || '')
        local.status(d ? t('offline') + ' · CETESB ' + dataCurta(d.d) : t('semConexao') + (msg ? ' · ' + msg.slice(0, 22) : ''))
      })
  }

  return {
    // onInit: teclas ligadas aqui (registradas no build, nenhum evento chegava)
    ligar() {
      esquecerLidos()
      tipo = lerTexto(K_TIPO) === 'r' ? 'r' : 'p'
      const mun = lerTexto(K_LOCAL.p)
      const rep = lerTexto(K_LOCAL.r)
      sel.p = munValido(mun) ? mun : MUN_PADRAO
      sel.r = repValida(rep) ? rep : REP_PADRAO
      placares = abrirPlacares()
      teclas = ligarTela({
        aceita: (nome, key) => {
          if (camada === 'inicio') return nome !== 'voltar' || !ehVoltarSistema(key) // o voltar do sistema sai do app
          if (camada === 'lista') return true
          if (camada === 'qr') return nome !== 'giro'
          if (camada === 'sobre') return nome === 'voltar'
          if (nome === 'voltar') return ehVoltarSistema(key)
          return nome === 'selecionar' && paginaAtual() === 0 // giro: troca de tela pelo sistema
        },
        giro: (dir) => (camada === 'lista' ? lista.mover(dir) : inicio.mover(clamp(inicio.cursor() + dir, 0, 2))),
        selecionar: () => {
          if (camada === 'inicio') escolher(inicio.cursor())
          else if (camada === 'lista') lista.confirmar()
          else if (camada === 'qr') fecharQR()
          else abrirLista()
        },
        // botão de baixo: no início troca a opção (Bip 6, sem coroa); nas outras camadas, volta
        voltar: () => (camada === 'inicio' ? inicio.mover((inicio.cursor() + 1) % 3) : voltar()),
      })
    },

    montar() {
      acordar(true) // de novo, com a página já criada
      local.preparar()
      if (lerTexto(K_DIRETO) === '1') {
        gravarTexto(K_DIRETO, '')
        camada = 'local'
        carregar()
        local.mostrar(Date.now())
        travarRolagem(false)
        swiper(local.telas())
        return entrarNoLocal()
      }
      abrirInicio(true)
      // Adianta as listas do último tipo aberto enquanto a pessoa olha a tela inicial
      depois(350, () => {
        if (!viva || camada !== 'inicio') return
        const d = dadosDe(tipo, sel[tipo])
        if (d) local.definir(tipo, sel[tipo], d, aindaVale(chave()) ? '' : t('salvo'))
        // e deixa lido o pacote do outro tipo, para o toque nele responder logo
        const outro = tipo === 'p' ? 'r' : 'p'
        depois(500, () => viva && dadosDe(outro, sel[outro]) && aindaVale(K_CACHE(outro, sel[outro])))
      })
    },

    sair() {
      viva = false
      local.sair()
      soltarTela(teclas)
    },
  }
}

Page(
  BasePage({
    state: {},
    onInit() {
      this.state.app = criarApp((q) => this.request(q))
      this.state.app.ligar()
    },
    build() {
      try {
        this.state.app.montar()
      } catch (e) {
        erroNaTela('início', e)
      }
    },
    onDestroy() {
      this.state.app.sair()
    },
  }),
)
