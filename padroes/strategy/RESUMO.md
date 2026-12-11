# TechBot: analises, testes e resumo conclusivo

## 1. Objetivo:

Organizar o TechBot para facilitar futuras mudanças na maneira como ele responde, procurando manter as respostas que já oferecia.

Para comparar, usamos a melhoria em Python do [melhoria-techbot](https://github.com/arcorreiaa/melhoria-techbot) junto com os arquivos necessários do [TECHBOOT-REH](https://github.com/arcorreiaa/TECHBOOT-REH). A nova versão foi criada separadamente, aproveitando uma versão em TypeScript feita por um colega.

## 2. O que mudou?

Imagine que o programa tem **caminhos diferentes para chegar a uma resposta**:

1. Usar as informações disponíveis no próprio programa.
2. Tentar uma inteligência artificial e, se ela não responder, usar as informações locais.

Na versão inicial, várias partes já eram separadas, mas a escolha entre essas formas de responder ficava concentrada em uma parte central. Na nova versão, organizamos cada forma de resposta separadamente. Essa organização recebe o nome de **Strategy**.

As verificações de segurança continuam acontecendo antes da escolha da resposta.

## 3. Comparação rápida

| Pergunta | Versão inicial | Nova versão |
| --- | --- | --- |
| Como escolhe a resposta? | A decisão fica na parte central do programa. | A decisão usa formas de resposta organizadas separadamente. |
| Como adicionar outra forma? | É necessário alterar a parte central. | É possível acrescentar uma opção sem alterar essa parte. |
| É mais simples de entender? | Tem menos partes para acompanhar. | Tem mais partes, mas cada uma tem uma função mais definida. |
| Precisa de inteligência artificial externa? | Não para funcionar localmente. | Também não: pode usar somente informações locais. |

## 4. Vantagens e desvantagens

**Vantagens da nova versão**

- Facilita acrescentar ou trocar uma forma de responder.
- Deixa mais claro onde encontrar cada forma de resposta.
- Permite testar essas formas separadamente.

**Desvantagens e cuidados**

- Há mais arquivos e partes para conhecer.
- Uma forma de resposta mal construída ainda pode causar erros.
- A mudança de organização, sozinha, não garante respostas mais corretas ou seguras.

## 5. O que podemos observar?

Efetuou-se **10 comparações de perguntas ou situações** e forma analisadas **3 conversas**, sem usar inteligência artificial externa. Nos casos analisados, as respostas e o andamento das conversas foram iguais.

Também foram verificadas nove situações de segurança: as duas versões atenderam ao resultado esperado em **oito delas**. Na outra, pediram mais detalhes, mas não apresentaram o aviso de bloqueio esperado. Em oito consultas com respostas esperadas, as duas atenderam aos critérios. Esses testes são limitados e não garantem que todas as respostas sejam corretas ou seguras.

Também medimos o tempo de resposta:

- A nova versão foi mais rápida em **9 dos 10 exemplos**.
- No exemplo de bloqueio de mensagem, a versão inicial foi mais rápida.

Esses resultados são um sinal positivo, mas **não provam que o Strategy tornou o programa mais rápido**. As versões usam tecnologias diferentes e foram medidas em momentos separados. Precisaríamos de mais testes para chegar a uma conclusão geral.

Os dados do programa são apenas para estudo: não devem ser usados para planejar ou realizar voos. O pedido de atendimento ao controle é simulado; o programa não contata o controle de tráfego aéreo.

## 6. Resumo conclusivo:

> O objetivo foi organizar melhor o TechBot para facilitar mudanças futuras, procurando manter suas respostas. A versão inicial já tinha algumas partes separadas, mas a escolha de como responder ficava concentrada em uma delas.
>
> Na nova versão, organizou-se as formas de resposta separadamente. Assim, podemos acrescentar outra opção sem precisar mudar a parte central. Essa organização é chamada de Strategy.
>
> Comparou-se dez situações e três conversas, sem usar inteligência artificial externa. Nesses casos, as respostas e o andamento das conversas foram iguais. A nova versão também foi mais rápida em nove situações, mas não podemos dizer que isso aconteceu apenas por causa do Strategy, pois as tecnologias usadas são diferentes.
>
> A principal conclusão é que a nova organização ajuda a preparar o projeto para mudanças futuras, mas acrescenta partes para entender e ainda precisa de mais avaliações.”

O gráfico e os detalhes da comparação estão no [README](README.md).
