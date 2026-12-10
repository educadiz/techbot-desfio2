# TechBot: comparação simples entre as versões

## Qual era o objetivo?

Organizar o TechBot para facilitar futuras mudanças, mantendo suas principais respostas. A versão inicial foi preservada, e a nova foi criada separadamente.

## O que mudou?

| Versão inicial | Nova versão |
| --- | --- |
| As decisões sobre como responder ficavam mais concentradas em um mesmo lugar. | As diferentes formas de responder foram separadas e organizadas. |
| O material recebido precisava de partes de outro projeto para funcionar. | A nova versão inclui o necessário para rodar no computador, depois da instalação. |
| Para mudar a forma de responder, era preciso mexer na parte central do programa. | Fica mais fácil escolher ou acrescentar uma forma de responder sem mudar essa parte central. |

O nome dado a essa organização é **Strategy**. Podemos pensar nela como escolher entre caminhos diferentes para chegar a uma resposta: usar as informações disponíveis no próprio programa ou tentar uma inteligência artificial e, caso ela não responda, usar as informações locais.

As verificações de segurança continuam acontecendo antes da escolha do caminho.

## Vantagens da nova versão

- **Mais organizada:** cada forma de resposta tem seu próprio espaço.
- **Mais fácil de adaptar:** novas formas de responder podem ser acrescentadas com menos mudanças na parte central.
- **Pode funcionar sem inteligência artificial externa:** nesse caso, usa as informações disponíveis no próprio programa.
- **Tem uma página para interação:** é possível conversar com o programa pelo navegador.

## Desvantagens e cuidados

- **Há mais partes para conhecer:** a separação facilita mudanças, mas pode tornar o projeto menos simples para quem está começando.
- **Uma mudança mal feita ainda pode causar erros:** a organização, sozinha, não garante respostas corretas.
- **Ainda há verificações pendentes:** foram identificados problemas nas ferramentas usadas pelo projeto que precisam ser analisados antes de um uso mais amplo.
- **Os dados são apenas para estudo:** o programa não substitui informações oficiais nem deve ser usado para planejar ou realizar voos.
- **O atendimento ao controle é simulado:** o programa não transfere a conversa nem contata o controle de tráfego aéreo.

## O que foi observado na comparação?

Foram feitas dez perguntas ou situações nas duas versões, como consulta de corredor, meteorologia e pedido de atendimento. **Nesses dez casos, as respostas e o estado da conversa coincidiram.** Isso é um bom sinal, mas não garante que as versões se comportem da mesma forma em todas as situações.

Em algumas medições, a nova versão respondeu mais rápido; em outra, a inicial foi mais rápida. Como as versões usam tecnologias diferentes, **não podemos afirmar que a nova organização, por si só, deixou o programa mais rápido**.

## Sugestão de fala para a apresentação

> “Nosso objetivo foi organizar melhor o TechBot sem mudar suas principais respostas. Antes, a escolha de como responder ficava concentrada em uma parte do programa. Agora, separamos as opções: ele pode responder com as informações locais ou tentar uma inteligência artificial e, se necessário, usar a resposta local. Isso facilita futuras mudanças, embora acrescente mais partes ao projeto. Nas dez situações comparadas, as respostas foram iguais. Ainda precisamos de mais avaliações para afirmar que houve uma melhora geral de velocidade ou segurança.”

Para quem quiser consultar os detalhes e gráficos, eles estão no [README da nova versão](README.md).
