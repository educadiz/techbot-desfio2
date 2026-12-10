# ADR-0001 — Portas hexagonais e injeção explícita no motor REH

- **Status:** aceito
- **Data:** 2026-12-05
- **Contexto:** Desafio 1 (Arquitetura de Software Avançada) — separar responsabilidades no TECHBOT REH.

## Contexto

O arquivo `engine/processor.py` concentrava em uma única classe (`RehEngine`) a busca RAG, chamadas LLM, políticas de segurança (jailbreak/handoff), fatos operacionais, montagem de respostas por corredor e escada de fallback L1–L3. A UI (`app.py`) e os testes instanciavam o motor sem contrato, acoplando-se a `RehRetriever` e a funções de `llm_client` importadas estaticamente.

Isso dificultava testes com dublês (mock de RAG ou LLM), aumentava o custo de mudança em qualquer regra de roteamento e violava o princípio de responsabilidade única exigido no desafio.

## Decisão

1. Introduzir **portas** (`RehKnowledgePort`, `LlmGenerationPort`) em `engine/ports/`.
2. Mover a orquestração para `RehEngine` em `engine/reh_engine.py`, recebendo dependências **somente** via construtor (injeção explícita).
3. Manter adaptadores concretos no **composition root** (`engine/composition.py`): `RehRetriever` e `EnvLlmAdapter`.
4. Extrair módulos coesos:
   - `safety_guards` — jailbreak e handoffs;
   - `fallback_ladder` — L1/L2/L3;
   - `corridor_responses` — respostas a partir de corredor indexado.

A UI passa a chamar `build_reh_engine()` em vez de `RehEngine()`.

## Padrões e estilo (blueprint TechBot — Encontro 1)

| Referência do material | Como aparece nesta entrega |
| --- | --- |
| Arquitetura hexagonal (portas e adaptadores) | `engine/ports/` + `engine/adapters/` + composition root |
| Injeção de dependência explícita (exemplo da aula) | `RehEngine.__init__(knowledge, llm)` |
| **Adapter** | `EnvLlmAdapter` isola `llm_client` / variáveis de ambiente |
| **Factory** (criação centralizada) | `build_reh_engine()` em `composition.py` |
| Microsserviços / eventos | Fora do escopo do Desafio 1 (Encontros 3–4 do [ArqSW_PP](https://github.com/profclovesrocha/ArqSW_PP)) |

## Premissas descartadas

- *“Tipagem estrutural basta; não precisamos de portas nomeadas.”* — Sem protocolos, a UI e os testes continuariam acoplados a `RehRetriever` e imports estáticos de LLM.
- *“Um único adaptador para knowledge.”* — `RehRetriever` já satisfaz `RehKnowledgePort`; wrapper extra só acrescentaria indireção sem ganho no protótipo.

## Alternativas consideradas

| Alternativa | Por que descartamos |
| --- | --- |
| Manter `processor.py` monolítico e só documentar | Não atende o requisito de refatoração em módulos desacoplados. |
| Framework de DI (ex.: `dependency-injector`) | Protótipo acadêmico pequeno; composition root manual é suficiente e mais legível para a turma. |
| Herança (`BaseEngine` + subclasses por provedor LLM) | Acopla extensão por hierarquia; portas + adaptadores permitem trocar implementação sem alterar o domínio. |
| Mover tudo para microsserviços | Escopo do desafio é modularização em processo único (Streamlit). |

## Consequências

**Positivas**

- Testes podem injetar portas falsas sem monkeypatch de import.
- Regras de segurança e fallback ficam localizadas e revisáveis.
- Novos provedores LLM ou backends RAG exigem novo adaptador, não mudança no fluxo principal.

**Negativas**

- Mais arquivos e um nível indireção (`build_reh_engine`).
- `RehEngine.retriever` permanece como propriedade de compatibilidade até a UI migrar totalmente para a porta nomeada `knowledge`.

## Impacto

- **Comportamento funcional:** inalterado — mesma árvore de decisão e matriz L1–L3; suite `tests/test_routing.py` deve continuar verde.
- **Operação:** nenhuma mudança em `.env` ou deploy.
- **Documentação viva:** este ADR + ADR-0002 (precedência LLM × regras locais).