import { BaseSideService } from '@zeppos/zml/base-side'
import { MUN_PADRAO, MAX_PONTOS, MUNS_FIXOS, FONTES, munValido, urlPraias, urlMunicipios, listarMunicipios, urlHist, retratoDoHist, montarPayload as montarPraias } from '../shared/praias'
import { REPRESAS, REP_PADRAO, repValida, urlConsulta, montarPayload as montarRepresa } from '../shared/represas'

const SV = '1.0.9' // versão deste serviço: vai em toda resposta (a tela Sobre avisa se o celular estiver com uma antiga)
const K_CACHE = (tipo, id) => 'bsp_' + tipo + '_' + id
const K_MUNS = 'bsp_municipios'

function lerStore(k) {
  try {
    const s = settings.settingsStorage.getItem(k)
    return s ? JSON.parse(s) : null
  } catch (e) {
    return null
  }
}
function gravarStore(k, v) {
  try {
    settings.settingsStorage.setItem(k, JSON.stringify(v))
  } catch (e) {}
}

const esperar = (ms) => new Promise((ok) => setTimeout(ok, ms))
const msgErro = (e) => String((e && (e.message || e.msg || (e.code != null && 'code ' + e.code))) || e || 'erro')
  // 'request to https://… failed, reason: X' → só o motivo (a URL não cabe na tela)
  .replace(/request to \S+ failed,?\s*(reason:)?\s*/i, '')

async function getJSON(url) {
  const res = await fetch({ url, method: 'GET', headers: { Accept: 'application/json' } })
  if (res.status && res.status !== 200) throw new Error('HTTP ' + res.status)
  const body = typeof res.body === 'string' ? JSON.parse(res.body) : res.body
  // O ArcGIS recusa com HTTP 200 e { error } no corpo (ex.: 499 "Token Required")
  if (body && body.error && typeof body.error === 'object') {
    const e = new Error(body.error.message || 'code ' + body.error.code)
    e.recusado = true
    throw e
  }
  return body
}

// Uma nova tentativa depois de 1,5 s (o fetch do Zepp App às vezes falha na 1ª).
// Recusa do servidor não melhora repetindo: passa direto.
async function getJSON2(url, etapa) {
  try {
    return await getJSON(url)
  } catch (e) {
    if (e && e.recusado) throw new Error(etapa + ' ' + msgErro(e))
    await esperar(1500)
    try {
      return await getJSON(url)
    } catch (e2) {
      throw new Error(etapa + ' ' + msgErro(e2))
    }
  }
}

// ─── Consulta às camadas públicas da CETESB ───
async function buscarRetrato(mun, falhas) {
  for (const fonte of FONTES) {
    try {
      const praias = await getJSON2(urlPraias(mun, fonte.url), fonte.id)
      if (praias && praias.features && praias.features.length) return { praias, fonte }
      falhas.push(fonte.id + ' vazio')
    } catch (e) {
      falhas.push(msgErro(e))
    }
  }
  return null
}

async function praiasDireto(mun) {
  const falhas = []
  const r = await buscarRetrato(mun, falhas)
  let muns = null
  let hist = null
  let praias = null
  if (r) {
    praias = r.praias
    try {
      muns = await getJSON2(urlMunicipios(r.fonte.url), 'M')
    } catch (e) {}
    try {
      hist = await getJSON2(urlHist(mun, praias.features.length), 'H')
    } catch (e) {}
  } else {
    // Sem retrato: o histórico vira a fonte (o placar dos outros municípios fica o último salvo)
    try {
      hist = await getJSON2(urlHist(mun, (MUNS_FIXOS[mun] || [])[2] || MAX_PONTOS, true), 'H')
    } catch (e) {
      falhas.push(msgErro(e))
      throw new Error(falhas[falhas.length - 1])
    }
    praias = retratoDoHist(hist)
  }
  return montarPraias(mun, praias, muns, hist, lerStore(K_MUNS))
}

const represaDireto = async (rep) => montarRepresa(rep, await getJSON2(urlConsulta(rep), 'R'), lerStore(K_CACHE('r', rep)))

const buscar = (tipo, id) => (tipo === 'r' ? represaDireto(id) : praiasDireto(id))

function guardar(tipo, id, payload) {
  if (tipo === 'p' && payload.muns && payload.muns.length) gravarStore(K_MUNS, payload.muns)
  gravarStore(K_CACHE(tipo, id), payload)
}

// Placares da tela inicial: o município escolhido e as 4 represas. Opcional: sem resposta, o relógio
// continua com os últimos.
async function placarPraias(mun) {
  for (const fonte of FONTES) {
    try {
      const m = listarMunicipios((await getJSON(urlMunicipios(fonte.url))).features).find((x) => x.id === mun)
      if (m) return { nome: m.n, p: m.p, n: m.t, d: null }
    } catch (e) {}
  }
  return null
}
async function placarRepresa(rep) {
  try {
    const r = await represaDireto(rep)
    return { nome: r.nome, p: r.pts.filter((x) => x.k === 'P').length, n: r.pts.length, d: r.d }
  } catch (e) {
    return null
  }
}
async function resumos(mun) {
  const L = await Promise.all([placarPraias(mun), ...REPRESAS.map((r) => placarRepresa(r.id))])
  const chaves = ['p:' + mun, ...REPRESAS.map((r) => 'r:' + r.id)]
  const out = {}
  L.forEach((x, i) => {
    if (x) out[chaves[i]] = x
  })
  return out
}

AppSideService(
  BaseSideService({
    onInit() {},
    onRun() {},
    onDestroy() {},

    onRequest(req, res) {
      const p = req.params || {}
      const mun = munValido(p.mun) ? String(p.mun) : MUN_PADRAO

      if (req.method === 'inicio.get') {
        resumos(mun)
          .then((placar) => res(null, { ok: true, sv: SV, placar }))
          .catch((e) => res(null, { ok: false, sv: SV, error: msgErro(e) }))
        return
      }
      if (req.method !== 'local.get') return res('método desconhecido')

      const tipo = p.tipo === 'r' ? 'r' : 'p'
      const id = tipo === 'r' ? (repValida(p.id) ? p.id : REP_PADRAO) : munValido(p.id) ? String(p.id) : MUN_PADRAO
      buscar(tipo, id)
        .then((payload) => {
          guardar(tipo, id, payload)
          res(null, { ok: true, sv: SV, payload })
        })
        .catch((err) => {
          try {
            this.error('falha:', msgErro(err))
          } catch (e) {}
          const cache = lerStore(K_CACHE(tipo, id))
          if (cache) res(null, { ok: true, sv: SV, stale: true, payload: cache })
          else res(null, { ok: false, sv: SV, error: msgErro(err) })
        })
    },
  }),
)
