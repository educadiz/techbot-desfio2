# Integração da melhoria no TECHBOOT-REH

Esta pasta `entrega/` é o pacote do **Desafio 1** (modularização + ADRs). Após copiar para o baseline, o comportamento deve permanecer o da suíte de roteamento.

## Arquivos novos

Copiar para o repositório [TECHBOOT-REH](https://github.com/arcorreiaa/TECHBOOT-REH):

```
engine/ports/
engine/adapters/
engine/composition.py
engine/reh_engine.py
engine/safety_guards.py
engine/fallback_ladder.py
engine/corridor_responses.py
docs/adr/
```

## Arquivos alterados

- `engine/processor.py` — passa a reexportar `RehEngine` e `build_reh_engine`
- `engine/operational_facts.py` — usa `RehKnowledgePort` em vez de `RehRetriever` concreto
- `app.py` — chama `build_reh_engine()` no lugar de `RehEngine()`
- `tests/test_routing.py` — idem nos testes

## Composição (injecão explícita)

```python
from engine.composition import build_reh_engine

engine = build_reh_engine()
# RehEngine(knowledge=RehRetriever(), llm=EnvLlmAdapter())
```

## Validação

No clone do TECHBOOT-REH, com dependências instaladas:

```bash
python -m unittest discover -s tests -v
```

Comportamento funcional deve permanecer o mesmo; apenas a estrutura interna do motor muda.