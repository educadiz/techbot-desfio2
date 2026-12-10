# ADR-0002 — Precedência entre LLM, fatos operacionais e fallback local

- **Status:** aceito
- **Data:** 2026-12-05
- **Contexto:** Desafio 1 — registrar trade-offs na orquestração conversacional REH.

## Contexto

Após a separação em portas (ADR-0001), a ordem em que guardas, fatos indexados, LLM e fallbacks L1–L3 são avaliados define **segurança operacional** e **custo de API**. A implementação legada já seguia uma ordem implícita; a refatoração tornou essa ordem explícita em `RehEngine.process`.

Precisávamos decidir se o LLM poderia responder **antes** das consultas determinísticas a aeródromos/helipontos e se fallbacks L1/L2 deveriam competir com respostas genéricas fora de intenção REH.

## Decisão

Manter a seguinte **cadeia de precedência** (primeiro match vence):

1. **Jailbreak / prompt injection** — recusa imediata, sem LLM.
2. **`try_operational_fact`** — respostas 100% derivadas da base (frequências, pistas, helipontos, etc.).
3. **Handoff explícito** e **cenários de estresse** (pouso fora de rota) — L3 simulado, sem LLM.
4. **LLM** (se `LlmGenerationPort.is_configured()`), com contexto RAG injetado no prompt; handoff do modelo é suprimido salvo intenção explícita do usuário.
5. **Intenção não-REH** — resposta genérica local (`build_generic_response`), **sem** incrementar fallbacks.
6. **Roteamento REH local** — corredor, meteo por TMA, hit semântico; depois L1 → L2 → L3.

O LLM **não** substitui fatos operacionais nem guardas de segurança: isso preserva a política “zero alucinação” do projeto ENGSW01.

**Implementação:** em `RehEngine.process`, `semantic_search` e `context_block` só executam **após** os estágios 1–3. Isso materializa a precedência e reduz custo de indexação em mensagens já resolvidas por guardas ou fatos locais (ver `entrega/ALTERACOES.md`).

A sequência de estágios segue **Chain of Responsibility** (cada elo decide ou repassa ao próximo ramo do fluxo).

## Alternativas consideradas

| Alternativa | Trade-off |
| --- | --- |
| LLM primeiro para todas as mensagens | Melhor fluidez conversacional, mas maior risco de inventar waypoint/altitude e maior custo; **descartada** no domínio aeronáutico didático. |
| Remover LLM do fluxo | Demo estável offline, mas perde enriquecimento de perguntas abertas; **mantido opcional** via adaptador de ambiente. |
| Unificar fallback e genérico | Reduziria ramos no código, porém cumprimentos passariam a contar como L1; **descartada** (regressão nos testes de roteamento). |
| Handoff automático quando LLM retorna baixa confiança | Simplificaria L3, mas geraria handoffs falsos em perguntas vagas não operacionais; **descartada** — L3 local continua baseado em contador de fallbacks REH. |

## Premissas descartadas

- *“O LLM sempre respeita o JSON e o contexto RAG.”* — Mantemos validação Pydantic, mas a precedência coloca guardas e fatos indexados **antes** do modelo.
- *“Um único módulo `intent` resolve o roteamento.”* — Intenção REH ainda orienta o ramo local; segurança e operações têm módulos próprios para auditoria.

## Consequências

**Positivas**

- Comportamento auditável em aula: cada estágio pode ser demonstrado isoladamente.
- Demo sem chave de API continua completa (RAG + fallbacks + genéricos).

**Negativas**

- Perguntas operacionais mal formuladas podem ser respondidas pelo LLM (estágio 4) antes de cair em L1 — mitigado pelo contexto RAG e pelo prompt de sistema.
- A cadeia longa exige testes de regressão abrangentes (`tests/test_routing.py`).

## Impacto

- **Segurança didática:** jailbreak e handoff não dependem de provedor externo.
- **Custo:** LLM só é invocado após estágios baratos/local.
- **Evolução:** alterar precedência (ex.: desligar LLM em produção) requer revisão deste ADR e dos testes de roteamento.