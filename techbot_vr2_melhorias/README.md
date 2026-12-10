# melhoria-techbot — Entrega Desafio 1 (ArqSW)

Repositório **somente da melhoria** pedida na prática guiada (*separe responsabilidades e registre o porquê*), aplicada ao **TechBot REH** (assistente de consulta ao Regulamento de Espaços Heliportados).

Não é uma cópia do assistente completo; é o recorte do **Encontro 1** alinhado ao [ArqSW_PP](https://github.com/profclovesrocha/ArqSW_PP) e ao [blueprint de arquitetura TechBot](https://github.com/profclovesrocha/ArqSW_PP/blob/main/slides/TechBot_Architecture_Blueprint.pdf).

## Checklist do edital (Desafio 1)

| Requisito (Encontro 1) | Status | Onde |
| --- | --- | --- |
| Refatorar rotinas acopladas em módulos coesos e desacoplados (Python) | ✅ | [`entrega/engine/`](entrega/engine/) |
| Injeção de dependência explícita (exemplo da aula) | ✅ | `RehEngine` + `composition.build_reh_engine()` |
| **2 ADRs** com trade-offs, alternativas/premissas descartadas e impactos | ✅ | [`docs/adr/`](docs/adr/) |
| Pull request revisado em pares | 🔲 | branch de entrega → `main` |

## TechBot — visão do projeto (material do professor)

Contexto do roadmap (mapa nas slides do repositório da disciplina); **esta entrega cobre só a fatia REH em Python / Encontro 1**.

| Dimensão | TechBot (visão geral) | O que entregamos aqui |
| --- | --- | --- |
| Propósito | Atendimento inteligente, automação, estudos, integração com APIs | Orquestração REH com RAG + LLM opcional e políticas de segurança |
| Canais | Web, WhatsApp, CLI, Discord, APIs | **Web** (Streamlit no baseline); demais canais são evolução futura |
| Funcionalidades | NLP, workflows, agendamento, auth, monitoramento | NLP (RAG/LLM), roteamento REH, fallbacks L1–L3, guardas |
| Arquitetura | Clean + hexagonal, eventos/microsserviços nas fases 3–5 | **Portas/adaptadores** + composition root no monólito Streamlit |
| Padrões (blueprint) | Strategy, Factory, Observer, Adapter, Chain of Responsibility | **Adapter**, **Factory** (`build_reh_engine`), **Chain of Responsibility** (`RehEngine.process`); Strategy/Observer no Encontro 2 (TypeScript) |

## O que está aqui

| Entrega | Caminho |
| --- | --- |
| Motor refatorado + padrões acima | [`entrega/engine/`](entrega/engine/) |
| Resumo da correção RAG (Eduardo + ADR-0002) | [`entrega/ALTERACOES.md`](entrega/ALTERACOES.md) |
| 2 ADRs | [`docs/adr/`](docs/adr/) |
| Como integrar no projeto original | [`INTEGRACAO.md`](INTEGRACAO.md) |

## Projeto completo (baseline)

Código-base do TechBot REH (Streamlit, RAG, dados, testes, UI):

**https://github.com/arcorreiaa/TECHBOOT-REH**

A refatoração foi feita sobre esse repositório; os arquivos desta pasta substituem/estendem o pacote `engine/` do baseline.

## Equipe

| Nome | GitHub |
| --- | --- |
| Alysson Correia | [@arcorreiaa](https://github.com/arcorreiaa) |
| Eduardo Cadiz | [@educadiz](https://github.com/educadiz) |
| Luís Felipe | [@lip3bit](https://github.com/lip3bit) |

Prof. mentor: **Cloves Rocha** — material em [ArqSW_PP](https://github.com/profclovesrocha/ArqSW_PP). A entrega do desafio fica neste repositório da equipe, não no fork do professor.

## Pull request (revisão em dupla)

Abrir PR neste repositório comparando a branch de entrega com `main`, conforme orientação da aula.