# Arquitetura do ETP Público

Este documento registra as decisões técnicas do MVP, na ordem pedida pelo
prompt mestre do projeto.

## 1. Decisão: como conectar o agente do Microsoft Copilot Studio

O Copilot Studio conversa por **atividades e sessões** (Bot Framework Activity
Protocol), e não por um endpoint simples de “pergunta e resposta”. Há três
formas de ligar o agente a um site:

| Critério | 1. `<iframe>` pronto | **2. Interface própria + Direct Line** | 3. Microsoft 365 Agents SDK |
| --- | --- | --- | --- |
| Custo de infraestrutura | Nenhum | **Baixo** (um endpoint pequeno de token; cabe em hospedagem gratuita) | Médio (backend completo e, em geral, Entra ID) |
| Tempo de implementação | Minutos | **Dias** | Semanas |
| Experiência do usuário | Chat genérico, separado do formulário. Não consegue inserir o texto no inciso certo. | **Total controle**: chat integrado ao editor, botão “Inserir no inciso”, “Gerar tudo”, alertas | Total controle |
| Compatibilidade com PWA/offline | Ruim: o iframe não abre sem internet e não enfileira mensagens | **Boa**: fila local de mensagens e reconexão automática | Boa, porém mais complexa |
| Segurança das credenciais | Boa, mas o canal precisa ficar público | **Boa**: o segredo fica no servidor; o navegador recebe só um token temporário | Excelente, mas exige login Microsoft, inviável para visitante de prefeitura |
| Facilidade de manutenção | Alta | **Alta** (zero dependências; um arquivo de cliente e um de servidor) | Baixa para um time acadêmico |

**Escolha: opção 2, Interface Web Customizada com a Direct Line API.** É a de
melhor custo-benefício para um PWA público e gratuito, usado por visitantes
externos sem conta Microsoft, que precisa:

- de uma interface muito guiada, em que o assistente escreve **dentro** do ETP;
- de funcionar com internet instável, com fila de mensagens e sincronização;
- de não expor segredos no navegador.

O iframe seria mais rápido de colocar no ar, mas não permite o fluxo guiado nem o
modo offline. O Agents SDK resolve problemas que este projeto não tem, como
login corporativo, a um custo de complexidade alto.

## 2. Fluxo de dados

```
┌──────────────────────────── Navegador (PWA) ─────────────────────────────┐
│                                                                          │
│  Telas (app.js) ──► Validador (13 elementos) + Guardrails (7 alertas)    │
│      │                                                                   │
│      ├──► IndexedDB (armazenamento.js): rascunhos + fila de pendências   │
│      │          ▲                                                        │
│      │          └── Service Worker (sw.js): app abre e funciona offline  │
│      │                                                                   │
│      └──► AgenteCopilot.js  (tomada única)                               │
│               ├── modo "simulador"  → StudioCopilot.js (local, offline)  │
│               └── modo "directline" → DirectLineCopilot.js ──┐           │
└──────────────────────────────────────────────────────────────┼───────────┘
        │ PUT /api/rascunhos/:id (sincronização)               │ 1. GET /api/directline/token
        ▼                                                      ▼
┌──────────── Servidor Node (server/server.js) ────────────────────────────┐
│  • entrega os arquivos de /public                                        │
│  • guarda rascunhos em data/rascunhos/*.json                             │
│  • troca DIRECT_LINE_SECRET (ou COPILOT_TOKEN_ENDPOINT) por um token     │
└──────────────────────────────────────────────────────────────┬───────────┘
                                                               │
        2. POST /conversations · 3. WebSocket/polling          ▼
┌─────────────── Direct Line (Azure Bot Service) ⇄ Agente no Copilot Studio ┐
└──────────────────────────────────────────────────────────────────────────┘
```

## 3. Estrutura de pastas

```
square/
├── public/                     ← tudo o que o navegador baixa (o PWA)
│   ├── index.html              casca do app, metatags, favicon, og:image
│   ├── manifest.webmanifest    instalação do PWA
│   ├── sw.js                   Service Worker (offline)
│   ├── css/estilo.css          identidade visual (base Square + tons calmos)
│   ├── icones/                 favicon, ícones do app e thumbnail (og-image)
│   └── js/
│       ├── app.js              telas e fluxo
│       ├── config.js           configurações públicas do front-end
│       ├── armazenamento.js    IndexedDB
│       ├── sincronizacao.js    status de conexão e fila
│       ├── validador.js        travas dos 13 elementos (art. 18)
│       ├── guardrails.js       7 sinais de alerta
│       ├── exportacao.js       Word, PDF, Markdown, backup
│       ├── zip.js              gerador de .zip (usado pelo .docx)
│       ├── dados/elementos.js  os 13 elementos, etapas e caminhos
│       ├── dados/modelos.js    biblioteca de ETPs reais
│       └── agente/
│           ├── AgenteCopilot.js     ponto único de troca do agente
│           ├── StudioCopilot.js     SIMULADOR do Copilot Studio
│           └── DirectLineCopilot.js cliente real do Direct Line
├── server/server.js            servidor sem dependências
├── tests/regras.test.js        testes automáticos (npm test)
├── scripts/gerar-icones.mjs    regenera ícones e thumbnail
├── docs/ARQUITETURA.md         este documento
├── data/                       rascunhos sincronizados (fora do Git)
├── .env.example                modelo das variáveis de ambiente
├── README.md                   instalação e troca do simulador
└── MANUAL.md                   manual de uso para o servidor público
```

## 4. Extensão para outros documentos

A lista de elementos fica em `public/js/dados/elementos.js`. Para criar um
Termo de Referência ou um Plano de Trabalho, crie um arquivo equivalente (por
exemplo, `elementosTR.js`) com as etapas e os campos daquele documento, e regras
próprias no validador. O agente já recebe o campo `documento` no `value` de cada
pedido (`"ETP"` hoje), para que o tópico no Copilot Studio saiba o que redigir.
