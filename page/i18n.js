// Idioma da interface. Relógio em português (pt-BR 20 · pt-PT 15) → português;
// qualquer outro idioma → inglês (a loja da Zepp exige inglês como idioma padrão).
// Tabela: docs.zepp.com › Related Resources › Multilingual Mapping (getLanguage de @zos/settings).
// Namespace com checagem: firmware sem getLanguage cai em português. Mesmo esquema do Mananciais SP.
// Nomes de praias, represas, bairros, rios, municípios e regiões NÃO são traduzidos (nomes próprios).
// Sufixo _p = praias · _r = represas.
import * as zosSettings from '@zos/settings'

function detectar() {
  try {
    if (typeof zosSettings.getLanguage === 'function') {
      const c = Number(zosSettings.getLanguage())
      if (!isNaN(c)) return c === 20 || c === 15 ? 'pt' : 'en'
    }
  } catch (e) {}
  return 'pt'
}

export const LANG = detectar()
export const EN = LANG === 'en'

// Chave = id curto; valor = [português, inglês]
const T = {
  propria: ['Própria', 'Safe'],
  impropria: ['Imprópria', 'Unsafe'],
  naoClass: ['Sem classificação', 'Not rated'],
  paraBanho1: ['própria para banho', 'safe for swimming'],
  paraBanhoN: ['próprias para banho', 'safe for swimming'],
  paraBanho0: ['para banho', 'safe for swimming'],
  impr1: [' imprópria', ' unsafe'],
  imprN: [' impróprias', ' unsafe'],
  nenhumaImpr: ['nenhuma imprópria', 'none unsafe'],
  atualizando: ['atualizando...', 'updating...'],
  semConexao: ['sem conexão', 'offline'],
  offline: ['offline', 'cached'],
  salvo: ['salvo', 'saved'],
  semanal: ['semanal', 'weekly'],
  mensal: ['mensal', 'monthly'],
  de: [' DE ', ' OF '],
  // tela inicial
  Praias: ['Praias', 'Beaches'],
  Represas: ['Represas', 'Reservoirs'],
  Sobre: ['Sobre', 'About'],
  // cabeçalho das listas
  varios_p: ['PRAIAS', 'BEACHES'],
  varios_r: ['PONTOS', 'SPOTS'],
  unico_p: ['PRAIA ÚNICA', 'ONLY BEACH'],
  unico_r: ['PONTO ÚNICO', 'ONLY SPOT'],
  um_p: ['PRAIA', 'BEACH'],
  um_r: ['PONTO', 'SPOT'],
  locais_p: ['MUNICÍPIOS', 'TOWNS'],
  locais_r: ['REPRESAS', 'RESERVOIRS'],
  // critério
  criterio: ['CRITÉRIO CETESB', 'CETESB CRITERIA'],
  PROPRIA: ['PRÓPRIA', 'SAFE'],
  IMPROPRIA: ['IMPRÓPRIA', 'UNSAFE'],
  crit1_p: ['Enterococos até 100 /100 mL', 'Enterococci up to 100 /100 mL'],
  crit2_p: ['em 80% das 5 últimas semanas', 'in 80% of the last 5 weeks'],
  crit3_p: ['fora disso, ou acima de', 'otherwise, or above'],
  crit4_p: ['400 na última amostra', '400 in the latest sample'],
  crit1_r: ['E. coli até 600 /100 mL', 'E. coli up to 600 /100 mL'],
  crit2_r: ['em 80% das amostras', 'in 80% of samples'],
  crit3_r: ['acima de 600 em +20%', 'above 600 in over 20%'],
  crit4_r: ['ou acima de 1500 na última', 'or above 1500 in the latest'],
  amostra: ['amostra de ', 'sample of '],
  amostras: ['amostras ', 'samples '],
  a: [' a ', ' – '],
  fonte: ['Fonte: CETESB · ', 'Source: CETESB · '],
  // sobre
  subtitulo: ['Praias e Represas de SP', 'SP Beaches & Reservoirs'],
  sobre1: ['App independente e gratuito,', 'Free, independent app,'],
  sobre2: ['sem vínculo com a CETESB.', 'not affiliated with CETESB.'],
  sobre3: ['Dados públicos: Qualidade das Praias', 'Public data: CETESB Beach Quality'],
  apoie: ['Apoie o projeto:', 'Support us:'],
  celular: ['celular ', 'phone '],
}

export const t = (k) => {
  const v = T[k]
  return v ? v[EN ? 1 : 0] : k
}

// Data curta: "13/11" em português, "Nov 13" em inglês (evita a ambiguidade dd/mm × mm/dd)
const MESES = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']
export const dataCurta = (s) => {
  const m = String(s || '').match(/^(\d{4})-(\d{2})-(\d{2})/)
  if (!m) return '--'
  return EN ? MESES[Number(m[2]) - 1] + ' ' + Number(m[3]) : m[3] + '/' + m[2]
}
