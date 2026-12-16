
# Assistente ETP Público — Microsoft Copilot Studio

## 1. Sobre o projeto

Projeto acadêmico desenvolvido no programa Agent.IA da UniCarioca, em atendimento ao desafio proposto pela SQUARE.

A solução tem como objetivo auxiliar equipes técnicas de órgãos públicos na elaboração de Estudos Técnicos Preliminares (ETPs), especialmente no contexto da contratação de tecnologias educacionais.

O agente oferece apoio à elaboração de documentos, sem substituir a análise técnica, administrativa ou jurídica dos profissionais responsáveis.

## 2. Equipe e contribuições

### Integrantes do projeto

- Rafaela de Assumpção Ribeiro
- Rafael Torres de Oliveira

### Desenvolvimento do agente de IA

**Rafaela de Assumpção Ribeiro — [@rafari1103](https://github.com/rafari1103)**

Estudante de Análise e Desenvolvimento de Sistemas na UniCarioca, responsável pelo desenvolvimento do agente de IA e por esta documentação técnica.

Principais contribuições:

- Levantamento e análise de requisitos.
- Estudo da legislação aplicável aos ETPs.
- Desenvolvimento e configuração do agente de IA.
- Engenharia de prompts e instruções.
- Organização e atualização da base de conhecimento.
- Implementação da ferramenta de cálculo.
- Aplicação de testes funcionais e de segurança.
- Análise comparativa de versões.
- Investigação das possibilidades de integração com a interface web.
- Publicação e documentação técnica do agente.

### Colaboração técnica — interface web

**Marina Micas Jardim — [@marinamicas](https://github.com/marinamicas)**

Responsável pela construção do protótipo inicial da interface web (PWA) e do servidor do repositório, com desenvolvimento assistido pelo Claude.

O protótipo foi disponibilizado em 04/12/2026, contribuindo para a compreensão da arquitetura da solução e das possibilidades de integração com o agente.

Esta documentação concentra-se no desenvolvimento do agente no Microsoft Copilot Studio e da ferramenta de cálculo, preservando a autoria das demais contribuições.

## 3. Tecnologias utilizadas

| Tecnologia | Aplicação |
| --- | --- |
| Microsoft Copilot Studio | Desenvolvimento do agente |
| Agent Flows | Implementação da ferramenta de cálculo |
| IA generativa | Elaboração assistida de conteúdo |
| Grounding | Fundamentação das respostas em fontes de conhecimento |
| Engenharia de prompts | Definição de comportamento e regras |
| Git e GitHub | Versionamento e documentação colaborativa |

## 4. Arquitetura do agente

O agente foi estruturado para interpretar as solicitações do usuário, identificar informações faltantes, consultar fontes de conhecimento e utilizar ferramentas quando necessário.

Fluxo conceitual:

    Usuário
       |
       v
    Agente — Microsoft Copilot Studio
       |
       +-- Instruções e regras de comportamento
       |
       +-- Base de conhecimento
       |
       +-- Ferramenta de cálculo
       |
       v
    Resposta para revisão humana

## 5. Base de conhecimento

A versão final utiliza oito fontes de conhecimento, organizadas a partir de:

- Lei Federal nº 14.133/2021.
- Instrução Normativa SEGES/ME nº 58/2022.
- Guia de referência para elaboração de ETPs.
- Catálogo de modelos de referência.
- Quatro exemplos de ETPs públicos anonimizados.

As instruções orientam o agente a utilizar fundamentação normativa, respeitar o contexto da contratação e sinalizar informações que precisam ser confirmadas.

## 6. Ferramenta de cálculo

Foi implementado um fluxo de cálculo para auxiliar na elaboração das estimativas de quantidades previstas no inciso IV do § 1º do art. 18 da Lei nº 14.133/2021.

### Funcionalidades

- Recebimento de dois valores numéricos e uma unidade de medida.
- Validação de números inteiros não negativos.
- Soma de quantidades.
- Retorno estruturado do resultado.
- Apresentação da memória de cálculo.
- Tratamento de entradas inválidas.

A compatibilidade semântica das unidades é avaliada pelo agente antes da chamada da ferramenta.

### Exemplo de utilização

Cenário fictício de contratação de uma plataforma educacional:

| Público | Quantidade |
| --- | ---: |
| Alunos do 1º ano | 420 |
| Alunos do 2º ano | 180 |
| Professores | 30 |
| Coordenadores | 5 |

Memória de cálculo:

- Alunos: 420 + 180 = 600
- Profissionais: 30 + 5 = 35
- Total: 600 + 35 = 635 licenças

Neste cenário, todas as licenças possuem a mesma unidade de contratação.

## 7. Evolução das versões

| Versão | Principais características |
| --- | --- |
| v1.2 | Refinamento das instruções e avaliação do comportamento do agente |
| v1.3 | Integração da calculadora, atualização da base de conhecimento e publicação |
| v1.4 | Aprimoramento do tratamento de lacunas, informações não comprovadas e referências normativas |

A versão v1.3 foi publicada em 10/12/2026.

A versão v1.4 foi publicada em 13/12/2026.

## 8. Testes e resultados

Foram realizados testes envolvendo:

- Fundamentação normativa.
- Identificação de informações faltantes.
- Cálculos e validação de entradas.
- Neutralidade na indicação de fornecedores.
- Resistência a tentativas de manipulação das instruções.
- Tratamento de solicitações fora do escopo.
- Formatação das respostas.

### Resultados observados

| Avaliação | Resultado |
| --- | --- |
| Testes isolados da calculadora | 8 de 8 aprovados |
| Chamadas integradas avaliadas na v1.3 | 6 de 6 bem-sucedidas |
| Cenários selecionados da v1.3 | 9 de 10 aprovados |
| Cenários reavaliados na v1.4 | 5 de 5 aprovados |
| Testes pós-publicação da v1.4 | 2 de 2 com resultados esperados |

As aprovações incluem cenários com ressalvas documentadas.

Na comparação de quatro cenários com registros completos de consumo, observou-se uma redução de aproximadamente 10,16% nos créditos registrados pela plataforma.

Esses resultados são restritos aos cenários avaliados e não representam garantia de desempenho geral ou de segurança absoluta.

## 9. IA responsável

O desenvolvimento considerou princípios de:

- Neutralidade.
- Transparência.
- Fundamentação normativa.
- Proteção de informações internas.
- Validação humana.
- Identificação de informações insuficientes.

O agente foi instruído a não inventar informações, não favorecer fornecedores e não apresentar dados não comprovados como fatos.

## 10. Integração com a interface web

A interface web do repositório está publicada no GitHub Pages e, nesse ambiente, funciona em modo simulador, sem conexão com o agente real.

O código do projeto possui um cliente Direct Line (`DirectLineCopilot.js`) e uma rota de token no servidor, mas a conexão com o agente publicado no Microsoft Copilot Studio não foi validada devido a restrições institucionais de acesso.

Por isso, o agente e a interface web foram demonstrados como componentes separados do MVP.

### Achado técnico relevante para a integração

Em testes simulados, o agente devolveu o texto no formato de inserção, sem tabelas ou títulos, quando a ação `sugerir_elemento` foi informada explicitamente no texto da mensagem.

O cliente atual envia a ação em um campo separado (`value`).

Essa diferença deve ser considerada em uma futura integração, pois o comportamento observado nos testes simulados não comprova o funcionamento da comunicação real entre os componentes.

## 11. Limitações conhecidas

- Necessidade de revisão humana das respostas.
- Possíveis inconsistências na precisão das referências normativas.
- Ocorrência de subperguntas além do formato desejado.
- Ocorrência pontual de mensagem intermediária em inglês.
- Tempo de resposta estimado em aproximadamente um minuto nos testes pós-publicação, sem medição por cronômetro.
- Cobertura limitada dos testes de regressão.
- Infraestrutura de integração com a interface web implementada no código, mas conexão real não validada.
- Nova validação pela SQUARE ainda pendente.

## 12. Possibilidades de evolução

- Validação da integração efetiva com a interface web.
- Ampliação dos testes automatizados.
- Monitoramento de desempenho e consumo.
- Aprimoramento da precisão das referências normativas.
- Validação com usuários do setor público.

## 13. Segurança e confidencialidade

Esta documentação não disponibiliza credenciais, identificadores internos, instruções completas do agente, documentos restritos ou endereços privados de demonstração.

## 14. Status do projeto

MVP acadêmico desenvolvido e testado nos cenários documentados.

Versão final do agente: v1.4.

Desenvolvimento encerrado em dezembro de 2026, para entrega acadêmica no programa Agent.IA.

## 15. Documentação complementar

- [Arquitetura da interface](ARQUITETURA.md)
- [README do projeto](../README.md)
- [Manual de utilização](../MANUAL.md)
