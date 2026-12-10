# TechBot: conclusões sobre os três padrões

## Resumo

**Adapter, Strategy e Observer são complementares:** cada um organiza uma parte diferente do chatbot. Para o TechBot, a recomendação é usar **Adapter e Strategy como base** e acrescentar **Observer** quando houver necessidade de acompanhar eventos, registrar ocorrências ou criar alertas.

Essa recomendação é arquitetural: **os dados existentes não permitem afirmar que um padrão é o mais rápido, seguro ou preciso**.

## O que cada padrão acrescenta?

| Padrão | O que faz no chatbot | Principal vantagem | Principal cuidado |
| --- | --- | --- | --- |
| **Adapter** | Separa o chatbot das integrações com a base de dados e os provedores de inteligência artificial. | Facilita trocar ou testar uma integração sem mudar o motor. | Acrescenta adaptadores que precisam ser mantidos. |
| **Strategy** | Separa as formas de responder, como usar dados locais ou tentar uma inteligência artificial. | Facilita acrescentar ou escolher uma forma de resposta. | Acrescenta opções e arquivos para conhecer e testar. |
| **Observer** | Permite reagir a acontecimentos, como respostas geradas, bloqueios e pedidos de atendimento. | Organiza métricas, registros e alertas sem concentrá-los no motor. | Acrescenta eventos e observadores; suas falhas precisam ser acompanhadas. |

O Observer já aproveita a base Adapter. A versão Strategy também reaproveita adaptadores, mas **as pastas são versões separadas**: juntar as três capacidades em uma aplicação exige integração e novos testes.

## O que os dados mostram?

Os números abaixo vêm dos arquivos de métricas salvos em cada pasta. **Não são uma disputa direta entre os três padrões:** foram obtidos em experiências diferentes.

| Experiência | Resultado registrado | Como interpretar |
| --- | --- | --- |
| **Adapter** | Mediana de **1,09 ms** no modo de teste, comparada a uma referência histórica Python de **1,82 ms**. | É uma observação local, não uma prova de ganho causado pelo Adapter. A referência Python é fixa no script, não medida novamente. |
| **Observer** | Medianas de **1,709 ms** sem observadores e **1,641 ms** com três observadores. | A diferença de **−0,068 ms** nessa execução não prova que adicionar observadores acelera o programa. O teste não faz gravação real do arquivo de auditoria. |
| **Strategy** | Em **10 cenários**, foi mais rápida em **9**; no bloqueio de mensagem, Python marcou **0,012 ms** e Strategy **0,044 ms**. | A comparação foi feita com a melhoria Python integrada ao projeto completo. Tecnologias e buscas diferentes impedem atribuir a diferença ao Strategy. |

As medições foram feitas sem chamada real a serviços de inteligência artificial. Os tempos variam conforme o ambiente e não representam, necessariamente, a experiência completa de uma conversa.

### Respostas e testes

- **Adapter:** o material registra **21 testes de roteamento**.
- **Observer:** o material registra **32 testes**, incluindo os 21 de roteamento e 11 específicos do padrão.
- **Strategy:** passaram **41 testes**; na comparação com a melhoria Python, as respostas e o estado coincidiram em **10 cenários e 3 conversas**, sem LLM.

As quantidades não indicam que uma versão é mais confiável: as suítes testam coisas diferentes. A igualdade observada no Strategy vale apenas para os casos comparados.

### Segurança, respostas inventadas e manutenção

Os gráficos de Adapter e Observer apresentam índices de 0 a 100, mas eles são **indicadores didáticos**, não medições diretas de segurança ou qualidade:

- **Segurança:** a nota é baseada em uma lista de itens, como validação e testes sem API real. **100 não significa segurança garantida.**
- **Controle de resposta:** o índice **86** corresponde a **18 de 21 cenários** classificados como apoiados em dados ou recusa. Não é uma taxa medida de acerto nem de alucinação.
- **Manutenção:** os índices usam fórmulas diferentes em cada gráfico; não devem ser comparados entre si como uma nota universal.

No Observer, a contagem informada para o método público cai para **1**, mas a decisão foi movida para outro método, que continua com complexidade **30**. Isso não significa que as regras ficaram 30 vezes mais simples.

## Gráficos existentes

Os gráficos ajudam a visualizar cada experiência separadamente. No Adapter e no Observer, as barras são índices calculados; no Strategy, as barras são tempos por cenário. **Não compare as alturas das barras entre gráficos diferentes.**

### Adapter

![Gráfico do Adapter: índices comparativos](adapter/docs/comparativo-adapter.svg)

### Observer

![Gráfico do Observer: índices comparativos](observer/docs/comparativo-observer.svg)

### Strategy

![Gráfico do Strategy: tempo mediano por cenário](strategy/docs/comparativo-strategy.svg)

**Atenção:** alguns tempos apresentados nos READMEs do Adapter e do Observer são diferentes dos arquivos de métricas e gráficos atualmente salvos. Nesta conclusão foram usados os arquivos de métricas; é recomendável atualizar os materiais juntos antes da apresentação.

## Recomendação para o TechBot

1. **Manter Adapter** para isolar a base de conhecimento e os provedores de inteligência artificial.
2. **Usar Strategy** para organizar as alternativas de resposta e facilitar a inclusão de novas opções.
3. **Adicionar Observer conforme a necessidade** para acompanhar eventos, registrar ocorrências e organizar alertas.

Antes de apresentar a combinação como solução final, é preciso integrá-la em uma única aplicação e testar respostas, integrações reais, falhas e tempos sob as mesmas condições. O alerta de atendimento atual é **simulado**: não transfere a conversa nem contata o controle de tráfego. Os dados são didáticos e não devem ser usados para planejar ou realizar voos.

**Conclusão:** a combinação dos três padrões oferece responsabilidades bem separadas e espaço para evolução. A principal melhoria observável é a organização do projeto; ganhos gerais de desempenho, segurança e precisão ainda precisam ser comprovados.

## Fontes

- [Adapter: explicação](adapter/README.md) e [métricas](adapter/docs/comparativo-metricas.json).
- [Observer: explicação](observer/README.md) e [métricas](observer/docs/comparativo-metricas.json).
- [Strategy: explicação](strategy/README.md) e [métricas](strategy/docs/comparativo-metricas.json).
