# TechBot REH — Strategy em TypeScript

Versão didática do TechBot que aplica o padrão **Strategy** para separar as formas de gerar respostas. A comparação usa o motor Python de [melhoria-techbot](https://github.com/arcorreiaa/melhoria-techbot), integrado ao projeto completo [TECHBOOT-REH](https://github.com/arcorreiaa/TECHBOOT-REH).

A aplicação TypeScript aproveitou uma versão Adapter feita por um colega e foi comparada com a melhoria em Python; não é uma tradução direta de todo o projeto Python.

> **Uso didático:** os dados podem estar desatualizados, não substituem informações oficiais e não devem ser usados para planejar ou realizar voos. O atendimento ao controle é simulado: o aplicativo não transfere a conversa nem contata o CTA.

## Como iniciar

Requisito: **Node.js 20 ou superior**.

```powershell
cd padroes\strategy
npm ci
npm test
npm run build
npm run demo -- "Visual Norte SBSP altitude padrão"
npm run web
```

Abra **http://localhost:3847**. Sem chave de API, o programa usa respostas locais. Para habilitar uma LLM, copie `.env.example` para `.env` e informe a chave: **a mensagem e o contexto recuperado serão enviados ao provedor externo**. Não envie o `.env` ao repositório.

Na instalação anterior, o npm informou **8 vulnerabilidades** nas dependências herdadas. Elas não foram analisadas ou corrigidas; execute `npm audit` e trate-as antes de uso fora de ambiente didático.

## Como o Strategy foi aplicado

O motor mantém as verificações de segurança e delega a resposta a uma estratégia:

- **Local:** usa as informações disponíveis no programa.
- **LLM primeiro:** tenta uma inteligência artificial e usa a estratégia local se ela não responder.

A estratégia é escolhida na construção do motor. As verificações de segurança continuam antes dela.

![Arquitetura: melhoria Python integrada e versão Strategy](docs/arquitetura-strategy.svg)

## Comparação com a versão inicial

| Aspecto | Melhoria Python integrada | Strategy em TypeScript |
| --- | --- | --- |
| Organização | Responsabilidades já separadas; escolha da resposta no motor. | Formas de resposta separadas em estratégias. |
| Alterações | Mudar a escolha da resposta exige alterar a orquestração. | Uma estratégia pode ser adicionada ou escolhida sem alterar o motor. |
| Cuidados | Menos partes para acompanhar. | Mais arquivos e maior necessidade de conhecer as estratégias. |

Com a LLM desligada e os mesmos dados, foram comparados **10 cenários e 3 conversas**. As respostas e o estado da conversa coincidiram nos casos avaliados. Os **41 testes** da versão TypeScript passaram; chamadas reais à LLM e a suíte Python integrada não foram verificadas.

### Tempo de resposta

![Latência mediana por cenário entre melhoria Python integrada e Strategy TypeScript](docs/comparativo-strategy.svg)

Na medição local, a versão Strategy foi mais rápida em nove cenários; no bloqueio de mensagem, a versão Python foi mais rápida. Cada consulta teve 10 aquecimentos e 80 medições por versão, em processos separados e com os índices carregados.

**Limite da análise:** as versões usam tecnologias e buscas diferentes. Os resultados não isolam o efeito do Strategy e não comprovam ganho geral de velocidade, segurança ou facilidade de manutenção. Também não garantem respostas iguais para todas as situações.

Os resultados completos estão em [comparativo-metricas.json](docs/comparativo-metricas.json). Para uma apresentação em linguagem simples, consulte o [resumo](RESUMO-SIMPLES.md).

## Reproduzir o comparativo

São necessários Python 3, Node.js e cópias dos dois repositórios. O script integra temporariamente o motor da melhoria ao projeto completo, desliga a LLM e verifica os arquivos utilizados. As cópias não são modificadas.

Exemplo no PowerShell:

```powershell
git clone https://github.com/arcorreiaa/TECHBOOT-REH.git C:\temp\techboot-referencia
git clone https://github.com/arcorreiaa/melhoria-techbot.git C:\temp\melhoria-referencia
py -m venv C:\temp\techbot-python
& C:\temp\techbot-python\Scripts\python.exe -m pip install "pydantic>=2,<3" "scikit-learn>=1.3" python-dotenv
$env:PYTHON_REFERENCE = "C:\temp\techbot-python\Scripts\python.exe"
$env:TECHBOT_BASELINE = "C:\temp\techboot-referencia"
$env:TECHBOT_IMPROVEMENT = "C:\temp\melhoria-referencia"
cd padroes\strategy
npm ci
npm run comparativo
npm test
```

As cópias devem estar nas versões exigidas pelo script; se necessário, ele informa a versão esperada. O comparativo atualiza o JSON e o gráfico e registra possíveis diferenças; os testes de paridade verificam as respostas geradas.
