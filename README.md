<img width="1920" height="2800" alt="Balneabilidade SP para Amazfit: prévias e QR de cada modelo" src="https://github.com/user-attachments/assets/0b6155ac-82e6-4443-8315-e3ce695a05e1" />
<a href="https://apps.garmin.com/apps/e284cd1f-323d-4238-902c-51adb38f6cc0">
  <img width="1920" height="500" alt="Balneabilidade SP também no Garmin: abrir na loja Connect IQ" src="https://github.com/user-attachments/assets/ffd673a9-f4e4-41d2-8a20-12c2df463f01" />
</a>

# Balneabilidade SP — mini app Zepp OS

**PT** · Dá pra entrar na água? A classificação oficial da **CETESB** para as **praias e represas de São Paulo**, no pulso: própria ou imprópria para banho, ponto por ponto. São as **175 praias do litoral**, em 15 municípios, e os pontos de banho das represas **Guarapiranga, Billings, Rio Grande e Cantareira**, com os boletins anteriores.

**EN** · Is the water safe for swimming? CETESB's official ratings for the **beaches and reservoirs of São Paulo**, on your wrist: safe or unsafe, spot by spot. It covers the 175 beaches of the coast, in 15 towns, and the swimming spots of the Guarapiranga, Billings, Rio Grande and Cantareira reservoirs, with previous reports. The interface follows the watch language (English or Portuguese).

App independente e gratuito, sem vínculo com a CETESB. Não coleta dados pessoais. · *Free and independent app, not affiliated with CETESB. No personal data collected.*

<p>
  <img src="docs/screenshots/pt_1_inicio.png" width="150" alt="Tela inicial">
  <img src="docs/screenshots/pt_2_resumo_praias.png" width="150" alt="Resumo de Ubatuba">
  <img src="docs/screenshots/pt_3_lista_praias.png" width="150" alt="Praias de Ubatuba">
  <img src="docs/screenshots/pt_4_resumo_represa.png" width="150" alt="Resumo da Guarapiranga">
  <img src="docs/screenshots/pt_5_municipios.png" width="150" alt="Lista de municípios">
</p>
<p>
  <img src="docs/screenshots/en_1_inicio.png" width="150" alt="Home">
  <img src="docs/screenshots/en_2_resumo_praias.png" width="150" alt="Ubatuba summary">
  <img src="docs/screenshots/en_3_lista_praias.png" width="150" alt="Ubatuba beaches">
  <img src="docs/screenshots/en_4_resumo_represa.png" width="150" alt="Guarapiranga summary">
  <img src="docs/screenshots/en_5_municipios.png" width="150" alt="Towns">
</p>

## Instalar pelo QR · Install by QR code

1. Ligue o [modo desenvolvedor](https://docs.zepp.com/docs/guides/tools/zepp-app/) no Zepp App: **Perfil › Configurações › Sobre**, e toque 7 vezes no ícone do Zepp. · *Turn on [developer mode](https://docs.zepp.com/docs/guides/tools/zepp-app/) in the Zepp app: **Profile › Settings › About**, then tap the Zepp icon 7 times.*
2. Na página do seu relógio, abra **Modo desenvolvedor** e toque no leitor de QR, no canto de cima. A câmera comum do celular não instala. · *On your watch's page, open **Developer Mode** and tap the QR reader in the top corner. The regular phone camera will not install it.*
3. Leia o QR do **seu modelo**: cada relógio só aceita o dele. · *Scan the code for **your model**: each watch only accepts its own.*

<table>
  <tr>
    <td width="33%" align="center" valign="top"><img src="docs/instalar/redondo-nxp.png" width="240" alt="QR: Balance, Cheetah Pro"><br><b>Balance, Cheetah Pro</b></td>
    <td width="33%" align="center" valign="top"><img src="docs/instalar/redondo-zps.png" width="240" alt="QR: Balance 2, Balance 3, Balance Ultra, Active Max, T-Rex 3, T-Rex 3 Pro (48 mm), T-Rex Ultra 2, Cheetah 2 Ultra"><br><b>Balance 2, Balance 3, Balance Ultra, Active Max, T-Rex 3, T-Rex 3 Pro (48 mm), T-Rex Ultra 2, Cheetah 2 Ultra</b></td>
    <td width="33%" align="center" valign="top"><img src="docs/instalar/quadrado-zps.png" width="240" alt="QR: Bip 6, Active 2 (Square)"><br><b>Bip 6, Active 2 (Square)</b></td>
  </tr>
  <tr>
    <td width="33%" align="center" valign="top"><img src="docs/instalar/quadrado-nxp.png" width="240" alt="QR: GTS 4, Cheetah (Square)"><br><b>GTS 4, Cheetah (Square)</b></td>
    <td width="33%" align="center" valign="top"><img src="docs/instalar/quadrado-apollo.png" width="240" alt="QR: Active"><br><b>Active</b></td>
    <td width="33%"></td>
  </tr>
</table>

## Telas

1. **Início**: Praias e Represas, cada uma com o último local que você viu e o placar dele. Toque, ou gire e clique a coroa. No Bip 6, sem coroa, o botão de cima abre e o de baixo troca a opção.
2. **Resumo**: anel com um segmento por ponto (verde = própria, vermelho = imprópria, cinza = sem classificação), placar e data do boletim. Toque no nome do local, ou clique da coroa, para trocar de município ou de represa.
3. **Pontos**: 5 por tela, com nome, situação, local e os boletins anteriores nos quadradinhos à direita.
4. **Critério CETESB**: a regra para água do mar e para água doce (Resolução CONAMA 274).
5. **Sobre**: versão, data dos boletins e QR de apoio.

Deslize para cima e para baixo para trocar de tela, e para a direita para voltar. A tela fica acesa por pelo menos 60 s.

<p>
  <img src="docs/screenshots/pt_quadrado_1_inicio.png" width="150" alt="Tela inicial no relógio quadrado">
  <img src="docs/screenshots/pt_quadrado_2_resumo_praias.png" width="150" alt="Resumo no relógio quadrado">
</p>

## Como funciona

```
Relógio (page)  ──BLE──►  Zepp App (app-side)  ──HTTPS──►  camadas públicas da CETESB (ArcGIS)
  boletim salvo             boletim salvo
```

- O relógio não acessa a internet: quem busca os boletins é o **side service** dentro do Zepp App (`app-side/index.js`), via [ZML](https://github.com/zepp-health/zml).
- Ao abrir, o app mostra na hora o último boletim salvo e depois busca o novo. Sem conexão, fica o último salvo.
- Se a camada principal das praias não responder, o app tenta a vista pública e, por último, monta o retrato com a coleta mais nova do histórico.
- Este repositório é uma vitrine do código. A versão distribuída pelo QR pode ter partes que não estão aqui. · *This repository showcases the code. The version installed by QR code may include parts that are not here.*

### Desempenho no relógio

Lições medidas num Amazfit Balance:

- **Uma página só.** Trocar de página custava mais de 1 s. As telas do local ficam embaixo; início, lista, Sobre e QR são camadas criadas ao abrir e apagadas ao fechar.
- **Montagem em fila**, em fatias de ~30 ms, começando pela tela mais próxima: cada widget criado custa ~10 ms.
- **O anel é um `CANVAS` só**, no lugar de até 35 arcos. Onde o canvas não existir, volta a um `ARC` por ponto.
- **O histórico de cada linha é uma imagem** (`h_PPIP.png`), no lugar de até 4 widgets.

## Estrutura

| Caminho | Conteúdo |
|---|---|
| `page/index/index.page.js` | Quem está aberto, teclas, gestos e pedidos ao celular |
| `page/local.js` | Resumo, anel, listas e critério |
| `page/camadas.js` | Início, lista de locais, Sobre e QR |
| `page/base.js` | Cores, medidas (redondo 480 e quadrado 390×450), widgets, armazenamento, coroa e botões |
| `page/i18n.js` | Português (pt-BR/pt-PT) ou inglês, pelo idioma do relógio |
| `app-side/index.js`, `shared/` | Consulta à CETESB, nomes dos pontos, histórico e pacote compacto para o relógio |
| `tools/build_preview.js` | Pacotes preview para QR `zpkd1://` |

## Dados da CETESB (públicos)

| Camada | Uso |
|---|---|
| `Hosted/Praias` | Retrato atual das 175 praias |
| `Hosted/Praias_Litorâneas_visualização` | Vista pública do mesmo retrato: 1ª reserva |
| `Hosted/Praias_Amostragem` | Histórico semanal por praia; última reserva |
| `Hosted/PRAIAS_INTERIORES_DEFINITIVA` | Pontos de banho das represas |

Nomes de praias, represas e municípios não são traduzidos.

## Compilar

Requer Node.js e a [Zeus CLI](https://docs.zepp.com/docs/guides/tools/cli/).

```bash
npm install
zeus preview                 # instala no relógio pelo QR (Zepp App › modo desenvolvedor)
zeus build                   # gera dist/*.zab (production) para a loja
node tools/build_preview.js  # gera dist/*.zab em modo preview: os .zpk de dentro servem para QR zpkd1://
```

O `appId` 1144457 é registrado no Zepp Console da ArtBombs. Para publicar um fork, registre um app próprio e troque o `appId` no `app.json`.

## Veja também

- [Mananciais SP](https://github.com/ArtBombs/App-Mananciais-SP-ZeppOS): o nível das represas que abastecem a Grande São Paulo.
- Só praias ou só represas: [Balneabilidade Praias SP](https://github.com/ArtBombs/App-Balneabilidade-Praias-SP-ZeppOS) e [Balneabilidade Represas SP](https://github.com/ArtBombs/App-Balneabilidade-Represas-SP-ZeppOS). O Balneabilidade SP reúne os dois.

## Apoie · Support

[livepix.gg/artbombs](https://livepix.gg/artbombs)

## Licença

- **Código** (`.js`): [MIT](LICENSE).
- **Arte** (`assets/` e `docs/`) e a marca **ArtBombs**: todos os direitos reservados, ver [ASSETS-LICENSE.md](ASSETS-LICENSE.md).
- Os dados são da CETESB; este repositório não os redistribui.

Feito por **ArtBombs**.
