# ETP Público

Desafio do segundo programa de agentes de IA da UniCarioca, em parceria com a Square.

O **ETP Público** é um aplicativo web instalável (PWA), **público, gratuito e
neutro**, que ajuda equipes de prefeituras e órgãos públicos, principalmente as
pequenas, a montar a **versão inicial do Estudo Técnico Preliminar (ETP)**
seguindo os 13 elementos do art. 18 da Lei nº 14.133/2021.

- Funciona **online e offline**, com sincronização automática quando a internet volta.
- Trava a finalização se faltar algum dos **5 elementos obrigatórios** (I, IV, VI, VIII e XIII) e exige **justificativa** para os outros 8 quando ficam em branco.
- Detecta os **7 sinais de alerta** de um ETP fraco, como necessidade genérica, quantidade sem memória de cálculo ou “a melhor empresa”.
- Traz uma **biblioteca de modelos reais** de ETP, que pode ser consultada offline.
- Exporta em **Word (.docx), PDF e Markdown**, sempre com o aviso jurídico.
- Usa um agente do **Microsoft Copilot Studio**. Enquanto ele não estiver pronto, roda com o **simulador `StudioCopilot`**.

> **Experimente agora (protótipo no GitHub Pages):** https://agentes-de-ia-unicarioca.github.io/square/
> Funciona no computador e no celular, pode ser instalado e funciona sem internet. Nesse endereço não há servidor: o assistente roda com o simulador e os rascunhos ficam salvos no aparelho.
>
> **Manual de uso para o servidor público:** [MANUAL.md](MANUAL.md)
> **Decisões de arquitetura:** [docs/ARQUITETURA.md](docs/ARQUITETURA.md)

---

## Sumário

1. [Como rodar no seu computador](#1-como-rodar-no-seu-computador)
2. [Como trocar o simulador pelo agente real do Copilot Studio](#2-como-trocar-o-simulador-pelo-agente-real-do-copilot-studio)
3. [Como testar online, offline e a sincronização](#3-como-testar-online-offline-e-a-sincronização)
4. [Como publicar (colocar no ar)](#4-como-publicar-colocar-no-ar)
5. [Git: como contribuir neste repositório](#5-git-como-contribuir-neste-repositório)
6. [Estrutura de pastas](#6-estrutura-de-pastas)
7. [Identidade visual](#7-identidade-visual)
8. [Avisos legais](#8-avisos-legais)

---

## 1. Como rodar no seu computador

Você só precisa do **Node.js 18 ou mais novo** ([nodejs.org](https://nodejs.org)).
O projeto **não tem dependências**: não é preciso rodar `npm install`.

```bash
git clone https://github.com/Agentes-de-IA-Unicarioca/square.git
cd square
cp .env.example .env      # no Windows: copy .env.example .env
npm start
```

Abra **http://localhost:3000** no Chrome, Edge ou Firefox.

Para rodar os testes automáticos (travas, alertas, simulador e exportação):

```bash
npm test
```

> **Por que um servidor?** Ele entrega os arquivos, guarda os rascunhos
> sincronizados e, principalmente, protege o segredo do Copilot Studio,
> entregando ao navegador apenas um token temporário.
> Sem ele, o app também abre em qualquer hospedagem estática (pasta `public/`),
> mas fica **só com o simulador** e com os rascunhos **só no aparelho**.

---

## 2. Como trocar o simulador pelo agente real do Copilot Studio

### 2.1 Entendendo a peça que será trocada

Todo o aplicativo conversa com a IA por **um único ponto**:
`public/js/agente/AgenteCopilot.js`. Ele escolhe entre dois “motores” que têm
**exatamente o mesmo formato** (mesmas funções e mesmas respostas):

| Motor | Arquivo | Quando é usado |
| --- | --- | --- |
| **Simulador** | `public/js/agente/StudioCopilot.js` | `AGENTE_MODO=simulador` (padrão). Funciona offline, sem custo, sem conta Microsoft. |
| **Agente real** | `public/js/agente/DirectLineCopilot.js` | `AGENTE_MODO=directline`. Conversa com o agente publicado no Copilot Studio. |

**Na maioria dos casos, você não precisa mexer em nenhum código.** Basta
preencher o arquivo `.env` (passos 2.2 a 2.4).

### 2.2 No Copilot Studio: obter a credencial

Escolha **uma** das duas formas:

**Forma A: segredo do canal (recomendada).**

1. Abra o agente em [copilotstudio.microsoft.com](https://copilotstudio.microsoft.com).
2. Clique em **Publicar** e publique a versão mais recente.
3. Vá em **Configurações → Segurança → Segurança do canal da Web** (*Web channel security*).
4. Copie o **Segredo 1** (*Secret 1*).
5. (Opcional, mais seguro) Ative **“Exigir acesso seguro”** (*Require secured access*). Assim, só quem tiver um token gerado pelo nosso servidor consegue conversar.

**Forma B: token endpoint (só para agentes sem autenticação).**

1. Em **Configurações → Segurança → Autenticação**, deixe **“Sem autenticação”**.
2. Vá em **Canais → Aplicativo móvel** (em algumas versões, *Web app*).
3. Copie o **Token Endpoint**. É uma URL parecida com
   `https://xxxxxxxx.environment.api.powerplatform.com/powervirtualagents/botsbyschema/cr123_agenteEtp/directline/token?api-version=2022-03-01-preview`.

> Os nomes dos menus do Copilot Studio mudam com frequência. Se não encontrar,
> procure na documentação oficial da Microsoft por “Web channel security” ou
> “Publish an agent to mobile or custom apps”.

### 2.3 No arquivo `.env` do servidor

Abra o arquivo `.env` na raiz do projeto (crie a partir do `.env.example` se não
existir) e altere:

| Linha no `.env.example` | Variável | O que colocar |
| --- | --- | --- |
| 17 | `AGENTE_MODO` | troque `simulador` por **`directline`** |
| 23 | `DIRECT_LINE_SECRET` | o **Segredo 1** (forma A) |
| 27 | `COPILOT_TOKEN_ENDPOINT` | o **Token Endpoint** (forma B) |
| 32 | `DIRECT_LINE_DOMINIO` | deixe vazio. Só preencha se o agente estiver numa região específica, por exemplo `https://europe.directline.botframework.com/v3/directline` |

Exemplo (forma A):

```ini
AGENTE_MODO=directline
DIRECT_LINE_SECRET=cole-aqui-o-segredo-1
COPILOT_TOKEN_ENDPOINT=
DIRECT_LINE_DOMINIO=
```

> **Nunca** coloque o segredo em arquivos da pasta `public/` nem faça commit do
> `.env`. Ele já está no `.gitignore`.

### 2.4 Reiniciar e conferir

```bash
npm start
```

O terminal deve mostrar `Agente: Microsoft Copilot Studio (Direct Line)`.
Confira também no navegador:

- `http://localhost:3000/api/config` deve responder `{"modoAgente":"directline", ...}`.
- `http://localhost:3000/api/directline/token` deve responder `{"token":"...", ...}`. Se aparecer `erro`, a credencial está errada ou o agente não foi publicado.
- No app, abra **Assistente**: o subtítulo deve dizer **“Agente Copilot Studio”**.

O navegador guarda o último modo recebido para funcionar offline. Se ele
continuar mostrando o simulador, recarregue a página com **Ctrl+Shift+R**.

### 2.5 Onde fica cada peça no código (referência para quem programa)

| O quê | Arquivo e linha | Observação |
| --- | --- | --- |
| Lê `AGENTE_MODO`, `DIRECT_LINE_SECRET`, `COPILOT_TOKEN_ENDPOINT`, `DIRECT_LINE_DOMINIO` | `server/server.js`, linhas 64 a 68 | Configuração do servidor |
| Gera o token temporário | `server/server.js`, função `gerarToken()` (linha 175) | Forma B primeiro; senão, forma A (`POST {dominio}/tokens/generate`) |
| Detecta a região do Direct Line | `server/server.js`, função `descobrirDominio()` (linha 150) | Usa `regionalchannelsettings` do Copilot Studio |
| Rota do token | `server/server.js`, linha 211 (`/api/directline/token`) | Limite de 30 pedidos por minuto por IP |
| **Escolha do motor (ponto de troca)** | `public/js/agente/AgenteCopilot.js`, função `criarAgente()` (linhas 41 a 46) | `'directline'` usa o agente real; qualquer outro valor usa o simulador |
| Modo padrão sem servidor | `public/js/config.js`, linha 30 (`MODO_AGENTE_PADRAO`) | Só vale se `/api/config` não responder |
| Endereço do token no front-end | `public/js/config.js`, `URL_TOKEN` | Mude se o backend estiver em outro domínio |
| Domínio padrão do Direct Line | `public/js/agente/DirectLineCopilot.js`, linha 25 | O servidor pode informar outro |
| Evento de saudação | `public/js/agente/DirectLineCopilot.js`, linha 104 (`startConversation`) | Dispara o tópico “Conversation Start” |
| Leitura da resposta do agente | `public/js/agente/AgenteCopilot.js`, função `extrairSugestao()` (linha 146) | Veja 2.6 |
| Carregamento do modo no navegador | `public/js/app.js`, função `carregarConfiguracao()` (linha 1125) | |
| Versão do cache offline | `public/sw.js`, linha 18 (`VERSAO`) | **Aumente** sempre que publicar mudanças |

> Os números de linha valem para a versão 1.0.0. Se o arquivo mudar, procure
> pelo nome da função ou variável indicada.

### 2.6 O que o agente recebe e o que deve devolver

A cada clique em **“Pedir sugestão ao assistente”**, o app envia ao agente uma
atividade de mensagem com:

- **`text`**: instrução completa em português, com o contexto do órgão, os trechos já escritos, os modelos de referência e as regras (não inventar dados, usar `[PREENCHER: ...]`, não citar marcas). Funciona com um agente **generativo** sem nenhuma configuração extra.
- **`value`**: os mesmos dados em JSON, que chegam no Copilot Studio como `Activity.Value`:

```json
{
  "acao": "sugerir_elemento",
  "documento": "ETP",
  "inciso": "IV",
  "titulo": "Estimativa das quantidades",
  "contexto": { "esfera": "municipio", "orgao": "...", "municipio": "...", "caminho": "adesao" },
  "necessidadeInicial": { "problema": "...", "objeto": "...", "publico": "...", "dadosConcretos": "..." },
  "elementos": { "I": "texto já escrito...", "V": "..." }
}
```

Também existe a ação `revisar_elemento` (botão “Revisar este trecho”).

**Resposta esperada.** Basta o agente responder com o texto do inciso: o app
mostra o botão **“Inserir no inciso”** automaticamente. Para mais precisão,
configure o agente para devolver também, em `channelData`:

```json
{ "etp": { "inciso": "IV", "sugestao": "texto do inciso..." } }
```

**Instruções sugeridas para o agente** (cole em *Instruções* do Copilot Studio):

> Você ajuda servidores públicos brasileiros a redigir a versão inicial de
> Estudos Técnicos Preliminares conforme o art. 18 da Lei nº 14.133/2021. Nunca
> invente números, datas, preços, nomes ou fontes: quando faltar um dado,
> escreva [PREENCHER: descrição]. Seja neutro: não cite marcas nem empresas e
> não diga que alguma é "a melhor". Responda em português, de forma clara e
> objetiva, apenas com o texto pedido.

Recomendamos também adicionar como **Conhecimento** do agente os PDFs da
biblioteca de modelos (`public/js/dados/modelos.js`) e o texto da Lei nº 14.133/2021.

### 2.7 E se eu quiser voltar para o simulador?

Troque `AGENTE_MODO=directline` por `AGENTE_MODO=simulador` no `.env` e
reinicie. Nada mais precisa mudar.

---

## 3. Como testar online, offline e a sincronização

1. Rode `npm start` e abra `http://localhost:3000`.
2. Crie um ETP e preencha alguns campos. O indicador no topo mostra **Sincronizando** e depois **Sincronizado**. O rascunho aparece em `data/rascunhos/<id>.json`.
3. **Simule a queda de internet:** no Chrome, aperte **F12 → aba Network (Rede) → mude “No throttling” para “Offline”**. Outra opção: **Application (Aplicativo) → Service Workers → marque “Offline”**.
4. O indicador muda para **Offline — salvando no aparelho**. Recarregue a página (F5): o app continua abrindo. Edite um elemento, consulte a Biblioteca e exporte em Word.
5. Volte para **Online**. Em poucos segundos o indicador passa por **Sincronizando** e chega em **Sincronizado**. Abra o arquivo em `data/rascunhos/` e confira a edição feita offline.
6. Com o agente real (`AGENTE_MODO=directline`), mensagens escritas offline ficam guardadas e são enviadas quando a conexão volta.

Testes automáticos: `npm test` (10 testes: travas, 7 sinais de alerta, simulador e geração do .docx).

---

## 4. Como publicar (colocar no ar)

Qualquer serviço que rode Node.js 18+ serve (Render, Railway, Azure App Service, Fly.io,
uma VM da prefeitura etc.):

- **Comando de início:** `npm start`
- **Variáveis de ambiente:** as mesmas do `.env` (configure no painel do serviço; não envie o arquivo).
- **HTTPS é obrigatório** para o PWA ser instalável e o Service Worker funcionar (exceto em `localhost`).
- Ao publicar uma nova versão, aumente `VERSAO` em `public/sw.js` para os navegadores baixarem os arquivos novos.

### Thumbnail, ícones e instalação (PWA)

- **Thumbnail de compartilhamento:** `public/icones/og-image.png` (1200×630). As tags `og:image` e `twitter:image` usam o endereço **completo** do GitHub Pages, porque WhatsApp, LinkedIn e redes sociais não entendem endereços relativos. Se publicar em outro domínio, troque esse endereço em `public/index.html` e em `index.html` (raiz).
- **Ícones:** `favicon.svg`, `favicon.ico`, `apple-touch-icon.png`, `icone-192.png`, `icone-512.png` e as versões `maskable` (Android). Para redesenhar, edite `favicon.svg` e rode `npm run icones`.
- **Capturas no manifest:** `captura-larga.png` (computador) e `captura-estreita.png` (celular) aparecem na janela de instalação do Chrome. Para refazer: `npm start` e depois `node scripts/gerar-capturas.mjs`.
- **Instalação:** o manifest, o Service Worker e os ícones passam na verificação de instalabilidade do Chrome, sem erros.
- Para conferir a prévia do link, use o [Facebook Sharing Debugger](https://developers.facebook.com/tools/debug/) ou o [LinkedIn Post Inspector](https://www.linkedin.com/post-inspector/). O WhatsApp guarda as prévias em cache por um tempo.

### GitHub Pages (protótipo estático)

O repositório já está pronto para o GitHub Pages publicando a **raiz da branch
`main`** (Settings → Pages → *Deploy from a branch* → `main` / `(root)`):

- `index.html` na raiz apenas redireciona para `public/`, onde está o app.
- `.nojekyll` faz o GitHub servir os arquivos como estão.
- Todos os caminhos são relativos, então o app, o manifest e o Service Worker funcionam na subpasta `/square/public/`.

Como o Pages é **estático** (sem servidor):

- o assistente usa o **simulador** `StudioCopilot` (não há onde guardar o segredo do Copilot Studio);
- os rascunhos ficam **salvos no aparelho** (IndexedDB), e o indicador mostra “Salvo no aparelho”. Para levar a outro computador, use o **Backup (.json)**;
- a fila offline continua funcionando: o que for feito sem internet é processado quando a conexão volta.

Para ter sincronização com servidor e o agente real, rode o `server/server.js`
em um serviço com Node.js. Se o front-end continuar no Pages e o backend estiver
em outro domínio, coloque os endereços completos em `public/js/config.js`
(`URL_TOKEN`, `URL_CONFIG`, `URL_RASCUNHOS`) e libere CORS no servidor.

> Depois de publicar mudanças, aumente `VERSAO` em `public/sw.js` para os
> navegadores baixarem a versão nova.

---

## 5. Git: como contribuir neste repositório

```bash
git clone https://github.com/Agentes-de-IA-Unicarioca/square.git
cd square
git checkout -b minha-melhoria        # crie uma branch para sua mudança
# ... edite os arquivos ...
npm test                              # confira se está tudo verde
git add .
git commit -m "Descreve a mudança"
git push -u origin minha-melhoria     # depois abra um Pull Request no GitHub
```

Regras simples:

- Comente o código em **português brasileiro**, como no restante do projeto.
- Nunca faça commit do `.env` nem da pasta `data/rascunhos/`.
- Mudou algo em `public/`? Aumente `VERSAO` em `public/sw.js`.

---

## 6. Estrutura de pastas

```
public/              aplicativo (PWA): HTML, CSS, JS, ícones, manifest, Service Worker
  js/agente/         AgenteCopilot.js (ponto de troca), StudioCopilot.js (simulador), DirectLineCopilot.js (real)
  js/dados/          os 13 elementos e a biblioteca de modelos
server/server.js     servidor: arquivos, token do Direct Line e sincronização
tests/               testes automáticos (npm test)
scripts/             gerar-icones.mjs (regenera ícones e thumbnail com Playwright)
docs/                ARQUITETURA.md (matriz de decisão e fluxo de dados)
data/                rascunhos sincronizados (fora do Git)
```

Detalhes em [docs/ARQUITETURA.md](docs/ARQUITETURA.md).

---

## 7. Identidade visual

A base remete à identidade da Square (dona do produto): grafite `#404040`,
muito branco, tipografia limpa em caixa alta nos rótulos e o **quadrado** como
elemento gráfico (números das etapas, incisos, ícone). Para transmitir calma num
tema que costuma gerar ansiedade, os acentos são em **verde-sálvia** (`#5F7F6E`)
e **azul-névoa** (`#587386`), e os alertas usam tons suaves de âmbar e
terracota, nunca vermelho forte. As cores ficam todas em variáveis no topo de
`public/css/estilo.css`.

---

## 8. Avisos legais

- A IA pode errar. O documento gerado é **apenas um ponto de partida** e deve ser revisado, completado e validado pela Administração, que é a única responsável pelo ETP.
- A ferramenta é **neutra**: não recomenda nem favorece marcas, empresas ou fornecedores. Empresas interessadas em vender não podem elaborar o ETP pelo órgão.
- Confira sempre a redação vigente da Lei nº 14.133/2021 e da IN SEGES/ME nº 58/2022 nos sites oficiais.

Licença: MIT (veja [LICENSE](LICENSE)).
