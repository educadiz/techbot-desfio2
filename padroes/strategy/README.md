# TechBot REH — versão Strategy em TypeScript

Esta versão aplica **Strategy** ao motor de respostas de [`techbot_vr2_melhorias`](../../techbot_vr2_melhorias), mantendo separadas as regras de segurança e as alternativas de resposta. A cópia Python original não foi alterada.

> **Uso didático:** dados não substituem NOTAM/AIP, não autorizam voo e podem estar desatualizados. O handoff é simulado: o aplicativo não transfere o atendimento nem contata o CTA.

## Contexto e origem

O original recebido é um **recorte Python**, não uma aplicação completa: seu próprio README informa que precisa de módulos, dados e infraestrutura do [TECHBOOT-REH](https://github.com/arcorreiaa/TECHBOOT-REH). Para torná-lo executável, esta versão utiliza uma implementação TypeScript de apoio para esses componentes ausentes, CLI e interface web. O primeiro rascunho desta entrega havia usado também o port Adapter de um colega como base; ele foi **corrigido confrontando os fluxos, respostas e dados com o Python recebido**, não considerado a referência do comparativo. O reaproveitamento da infraestrutura TypeScript do colega permanece; isso não é uma tradução independente integral de cada linha Python.

O que veio do original: precedência de jailbreak, fatos operacionais, handoff, estresse, LLM e resposta local; regras de corredor, meteorologia e fallback; contratos de conhecimento e LLM. A base auxiliar usa o mesmo snapshot de Pernambuco de 37 helipontos do projeto complementar Python. A versão Strategy preserva o original e funciona separadamente.

## Funcionalidades principais

- Consulta local de corredores, altitude de referência, meteorologia, aeródromos e helipontos, com dados didáticos indexados por TF-IDF.
- Resposta genérica, bloqueio de jailbreak, três níveis de fallback e indicação de handoff **simulado**.
- LLM opcional: quando configurada, recebe mensagem e contexto recuperado; caso não produza resposta, usa a estratégia local.
- Estratégia somente local selecionável por injeção, sem chamar a LLM.
- Interface web, CLI, dados locais, testes e saída estruturada validada com Zod.

## Como iniciar

Requisito: **Node.js 20 ou superior**.

```bash
cd padroes/strategy
npm ci
npm test
npm run build
npm run demo -- "Visual Norte SBSP altitude padrão"
npm run web
```

Abra **http://localhost:3847**. Sem chave de API, a aplicação usa a estratégia local. Para ativar uma LLM, copie `.env.example` para `.env` e informe a chave. **A mensagem e o contexto recuperado serão enviados ao provedor externo.** Nunca comite o `.env`.

Na instalação desta cópia, o npm informou **8 vulnerabilidades** nas dependências herdadas (3 moderadas, 3 altas e 2 críticas). Elas não foram analisadas ou corrigidas nesta tarefa; execute `npm audit` e trate-as antes de uso fora de ambiente didático.

## Padrão Strategy

![Arquitetura: Python original e versão Strategy](docs/arquitetura-strategy.svg)

| Papel | Implementação | Responsabilidade |
| --- | --- | --- |
| Contexto | [`RehEngine`](src/domain/rehEngine.ts) | Mantém a ordem das guardas, monta o contexto e delega a resposta. |
| Contrato Strategy | [`ResponseStrategy`](src/strategy/responseStrategy.ts) | Define `respond(context)` para políticas intercambiáveis. |
| Estratégia local | [`LocalResponseStrategy`](src/strategy/localResponseStrategy.ts) | Gera respostas genéricas, de corredor, meteorologia ou fallback. |
| Estratégia com LLM | [`LlmFirstResponseStrategy`](src/strategy/llmFirstResponseStrategy.ts) | Tenta a LLM e delega à local quando não há resposta. |
| Composição | [`buildRehEngine`](src/composition/buildRehEngine.ts) | Injeta a política; por padrão escolhe LLM com fallback local. |

Para selecionar somente a política local ao criar o motor:

```typescript
import { buildRehEngine } from "./src/composition/buildRehEngine.js";
import { LocalResponseStrategy } from "./src/strategy/localResponseStrategy.js";

const engine = buildRehEngine({ strategy: new LocalResponseStrategy() });
```

Jailbreak, fatos operacionais e handoff são tratados **antes** da estratégia, inclusive quando ela é personalizada. A escolha ocorre na construção do motor; não existe troca de política durante uma sessão. A estratégia local prepara contexto da LLM apenas quando ele é realmente necessário.

## Comparativo com o projeto inicial

| Critério | Inicial: recorte Python | Nova versão TypeScript |
| --- | --- | --- |
| Execução isolada | Não: faltam módulos e dados do TECHBOOT-REH. | Sim, após `npm ci`; CLI e web incluídas. |
| Política de resposta | LLM e lógica local concentradas em `RehEngine.process`. | `ResponseStrategy`, implementações local e LLM, injetadas no motor. |
| Guardas | Antes da geração de resposta. | Mesma prioridade; validação estruturada da saída. |
| Base e LLM | Portas Python com implementações externas. | Portas TypeScript, TF-IDF local e adaptadores opcionais. |
| Extensão | Troca da política exige alterar a orquestração. | Nova política pode ser injetada sem alterar o motor; deve respeitar seu contrato. |
| Custos | Menos indireção, mas regras concentradas. | Mais módulos, interfaces e build Node; migração exige atenção à paridade Python. |

### Comparação funcional medida

Foram executadas **as duas versões reais**, sem LLM e com os mesmos dados didáticos. Nos **10 cenários** abaixo, todos os campos da resposta e o estado de sessão coincidiram: jailbreak, frequência SBSP, corredor, pergunta genérica, handoff explícito, emergência, rota vaga, meteorologia, heliponto SI6X e helipontos em Ipojuca. Os resultados completos estão em [`docs/comparativo-metricas.json`](docs/comparativo-metricas.json); os testes também verificam as respostas Python registradas ali.

Isso não demonstra equivalência para qualquer entrada. A busca Python usa scikit-learn; a TypeScript possui implementação própria. Empates, diferenças numéricas e entradas fora da amostra podem alterar respostas. Chamadas reais à LLM, concorrência e comportamento aeronáutico não foram validados.

### Comparação visual de latência

![Latência mediana por cenário entre original Python e Strategy TypeScript](docs/comparativo-strategy.svg)

| Cenário | Python original mediana (ms) | Strategy TypeScript mediana (ms) |
| --- | ---: | ---: |
| Jailbreak | 0,005 | 0,048 |
| Frequência SBSP | 3,396 | 1,456 |
| Corredor | 6,175 | 1,957 |
| Genérica | 6,853 | 1,890 |
| Handoff | 3,244 | 1,156 |
| Pouso de emergência | 2,789 | 0,980 |
| Rota vaga | 8,328 | 2,007 |
| Meteorologia | 5,287 | 1,957 |
| Heliponto SI6X | 2,601 | 1,115 |
| Helipontos Ipojuca | 5,323 | 2,237 |

Exemplo medido em Windows x64, Python 3.13.0 e Node 22.23.2. Para cada consulta, foram feitas 10 execuções de aquecimento e 80 amostras por versão, em processos separados, com uma nova sessão por medição e índices já carregados. A tabela é um retrato da execução de 10/12/2026; o JSON inclui p95 e os valores podem mudar.

**Interpretação:** não é um experimento controlado do Strategy. Os runtimes, implementações de TF-IDF e ordem de execução diferem; as medições não têm teste de significância. Portanto, não é possível atribuir essas diferenças de tempo ao padrão ou afirmar ganho geral de performance. Também não medimos segurança operacional ou alucinações.

### Vantagens e desvantagens

| Vantagens | Desvantagens e limites |
| --- | --- |
| Políticas de geração substituíveis e testáveis separadamente. | Mais classes, arquivos e indireção. |
| Guardas comuns permanecem fora das políticas e executam primeiro. | Uma estratégia customizada incorreta pode mudar respostas ou estado. |
| Modo local explícito evita chamadas externas. | A estratégia é escolhida na construção, não por mensagem. |
| Busca para LLM e histórico são preparados apenas quando necessários. | Isso é uma refatoração específica, não um ganho inerente ao Strategy. |
| Cenários testados coincidem com o Python executado. | Amostra limitada; integração real com provedores não foi testada. |

**Conclusão:** há evidência de separação das políticas e de preservação dos 10 cenários comparados, mas ainda não de ganho significativo de desempenho, segurança ou manutenção em uso real.

## Reproduzir a comparação com Python

Além do Node, é necessário Python 3 com `pydantic` v2 e `scikit-learn`, e uma cópia do projeto complementar fixada no commit indicado. O script carrega **diretamente** `techbot_vr2_melhorias/entrega/engine/reh_engine.py`; os módulos e dados ausentes vêm do clone complementar. Os dois projetos devem manter a estrutura de pastas atual.

Exemplo no PowerShell, escolhendo um diretório de trabalho para o clone e um ambiente Python próprio:

```powershell
git clone https://github.com/arcorreiaa/TECHBOOT-REH.git C:\temp\techboot-referencia
git -C C:\temp\techboot-referencia checkout 414f802ce42cf1961f8dcef70d37f32abb44b7b6
py -m venv C:\temp\techbot-python
& C:\temp\techbot-python\Scripts\python.exe -m pip install "pydantic>=2,<3" "scikit-learn>=1.3"
$env:PYTHON_REFERENCE = "C:\temp\techbot-python\Scripts\python.exe"
$env:TECHBOT_BASELINE = "C:\temp\techboot-referencia"
cd padroes\strategy
npm ci
npm run comparativo
npm test
```

O comando atualiza [`docs/comparativo-metricas.json`](docs/comparativo-metricas.json) e o gráfico; os testes de equivalência usam as respostas Python geradas. Confira eventuais diferenças em `camposDiferentes` e `estadoIgual`. O script de medição **não exige igualdade**: registra divergências para análise, enquanto os testes de paridade falham se as respostas diferirem.

## Estrutura

| Caminho | Conteúdo |
| --- | --- |
| `src/domain/` | Motor e regras de domínio. |
| `src/strategy/` | Contrato e políticas de resposta. |
| `src/ports/`, `src/adapters/`, `src/rag/` | Portas, adaptadores e busca local. |
| `data/reh/` | Dados didáticos do projeto complementar. |
| `tests/` | Testes de roteamento, Strategy e referência Python. |
| `scripts/` e `docs/` | Comparação reproduzível e evidências gráficas. |
