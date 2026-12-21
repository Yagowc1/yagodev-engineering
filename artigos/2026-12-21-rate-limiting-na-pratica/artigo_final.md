# Rate Limiting na prática: por que um limite de 5 requisições pode deixar passar 10 (e como resolver)

Você cria uma API, protege um endpoint de login ou de consulta mais cara com uma regra simples — "no máximo 5 requisições a cada 10 segundos por cliente" — e testa no navegador. Na sexta chamada, o servidor devolve `429 Too Many Requests`. Tudo parece certo.

O problema aparece quando o tráfego não chega de forma espaçada. Se um cliente envia 5 requisições no último segundo de uma janela e mais 5 no primeiro segundo da janela seguinte, um contador simples aprova **todas as 10 requisições em pouco mais de 1 segundo** — o dobro do limite planejado.

Esse comportamento tem nome: *boundary burst* (rajada de fronteira). Ele é um dos exemplos mais didáticos de como a escolha do algoritmo de *rate limiting* muda completamente o comportamento de uma API sob pressão.

Neste artigo, vamos entender os três algoritmos mais usados no dia a dia — **Fixed Window Counter**, **Sliding Window Counter** e **Token Bucket** —, como comunicá-los corretamente usando o protocolo HTTP e como testá-los lado a lado no simulador interativo que acompanha este material.

## O papel do Rate Limiting e do código HTTP 429

O *rate limiting* controla quantas requisições um cliente pode fazer dentro de um intervalo de tempo. Ele serve para evitar sobrecarga acidental (como um loop mal configurado no front-end), reduzir custos em APIs pagas e dificultar abusos como tentativas repetidas de autenticação.

Quando o limite é atingido, a resposta padrão é o status **429 Too Many Requests**, definido na RFC 6585 (seção 4). Uma boa resposta `429` não apenas recusa a requisição: ela avisa o cliente sobre quando vale a pena tentar novamente por meio do cabeçalho `Retry-After`, que aceita um número inteiro de segundos ou uma data HTTP.

```http
HTTP/1.1 429 Too Many Requests
Content-Type: application/json
Retry-After: 4

{
  "erro": "limite_excedido",
  "mensagem": "Muitas requisições em sequência. Tente novamente em 4 segundos."
}
```

Sem `Retry-After`, clientes bem-intencionados costumam insistir imediatamente, piorando o congestionamento. Além dele, existe um trabalho de padronização em andamento no IETF (`draft-ietf-httpapi-ratelimit-headers`) para unificar cabeçalhos informativos como `RateLimit-Policy` (a regra configurada) e `RateLimit` (quanto da cota ainda resta), ajudando clientes a reduzir o ritmo antes mesmo de receber um `429`.

## 1. Fixed Window Counter: simples, barato e vulnerável na virada

O **Fixed Window Counter** (contador de janela fixa) é o algoritmo mais direto. Ele divide o tempo em blocos discretos de tamanho fixo — por exemplo, de 00s a 10s, de 10s a 20s, e assim por diante — e mantém apenas um número por cliente: quantas requisições chegaram na janela atual.

Quando uma requisição chega:

1. Calcula-se qual é a janela atual.
2. Se o contador for menor que o limite, incrementa-se o contador e a requisição é permitida para seguir até a aplicação.
3. Caso contrário, ela é bloqueada (`429 Too Many Requests`).
4. Ao virar a janela, o contador volta a zero.

O custo de memória é mínimo (um inteiro por cliente). O defeito está justamente no reset abrupto:

```mermaid
flowchart LR
    A["09.4s – 09.9s<br/>5 requisições<br/>(Janela 1: 5/5 OK)"] --> B["Virada em 10.0s<br/>Contador zera"]
    B --> C["10.1s – 10.6s<br/>5 requisições<br/>(Janela 2: 5/5 OK)"]
```

Dentro de cada janela isolada, a regra foi respeitada. Ainda assim, o servidor recebeu 10 requisições em cerca de 1,2 segundo. Em limites mais amplos (por exemplo, "100 requisições por minuto"), isso permite 200 requisições em 2 segundos — o suficiente para derrubar um serviço sensível ou dobrar a taxa de tentativas em um endpoint de login.

## 2. Sliding Window Counter: suavizando a fronteira

Para eliminar o salto da virada sem guardar o timestamp de cada requisição individual (o que ficaria caro em memória sob alto volume, como ocorre no *Sliding Window Log*), uma alternativa muito adotada é o **Sliding Window Counter** (contador de janela deslizante ponderado), popularizado pela Cloudflare em seu sistema de proteção de borda.

Ele mantém **apenas dois contadores** por cliente: o total da janela anterior e o total da janela atual. A cada requisição, calcula-se uma estimativa proporcional de quanto da janela anterior ainda "sobrepõe" o instante presente:

```text
peso_anterior = (duracao_janela - tempo_decorrido_na_atual) / duracao_janela
taxa_estimada = (contador_anterior * peso_anterior) + contador_atual
```

Imagine uma janela de 10 segundos com limite de 5 requisições. Na janela anterior, o cliente gastou todas as 5 requisições. Agora estamos em 2 segundos dentro da nova janela (restam 80% de sobreposição com a janela anterior):

- `taxa_estimada = (5 * 0,8) + 0 = 4,0` — ainda há espaço para 1 requisição (`4,0 < 5`).
- Na tentativa seguinte, logo em seguida: `taxa_estimada = (5 * 0,8) + 1 = 5,0` — bloqueada (`429`).

Em vez de liberar mais 5 requisições de uma só vez na virada, o algoritmo libera a capacidade gradualmente conforme o tempo avança. Ele é uma aproximação — não garante precisão absoluta em todos os cenários —, mas entrega um equilíbrio excelente entre uso de memória constante e proteção contra rajadas de fronteira.

No artigo técnico da Cloudflare que descreveu essa técnica, uma análise sobre 400 milhões de requisições vindas de 270 mil fontes apontou que apenas 0,003% das requisições foram classificadas incorretamente, com diferença média de 6% entre a taxa real e a aproximada. São números específicos daquele tráfego e infraestrutura, mas ilustram por que o método funciona tão bem em larga escala.

## 3. Token Bucket: separando taxa média e tolerância a rajadas

O **Token Bucket** (balde de fichas) pensa o problema de outra forma. Em vez de contar janelas no relógio, ele imagina um balde que comporta até `B` tokens (a capacidade de *burst*) e recebe novos tokens em uma taxa constante `R` por segundo.

- Cada requisição consome 1 token.
- Se houver pelo menos 1 token disponível, a requisição passa.
- Se o balde estiver vazio, a requisição recebe `429`.
- Se o cliente ficar ocioso, o balde enche novamente — mas nunca ultrapassa a capacidade `B`.

A grande vantagem do Token Bucket é separar duas decisões de produto:

- **Taxa sustentada (`R`):** quão rápido um cliente pode chamar a API continuamente ao longo do tempo.
- **Tolerância a pico (`B`):** quantas requisições simultâneas são aceitáveis quando um aplicativo abre e precisa carregar vários recursos de uma vez.

Na virada de uma janela fixa, se um cliente acabou de esvaziar o balde com 5 requisições, o relógio virar para o segundo 10 não lhe dá 5 novos tokens de graça. Ele precisa esperar o tempo real de reposição.

## Comparativo rápido

| Algoritmo | Memória por cliente | Problema de fronteira | Permite rajada controlada |
| :--- | :--- | :--- | :--- |
| **Fixed Window Counter** | 1 contador | Sim (até 2x na virada) | Apenas dentro da janela |
| **Sliding Window Counter** | 2 contadores | Mitigado (aproximação) | Reduzida gradualmente |
| **Token Bucket** | 2 valores (tokens e timestamp) | Não | Sim, até a capacidade `B` |

## Cuidados que fazem diferença em produção

Na demonstração didática deste artigo, todo o estado fica na memória do navegador. Quando você leva um *rate limiter* para uma API real com múltiplas instâncias, três detalhes costumam gerar dor de cabeça:

1. **Condições de corrida (*race conditions*):** ler o contador, checar se é menor que o limite e depois incrementar em etapas separadas permite que duas requisições simultâneas leiam `4/5` e ambas passem. Em Redis ou bancos compartilhados, a verificação e atualização precisam ser atômicas (por exemplo, via scripts Lua ou comandos atômicos).
2. **Estratégia de falha (*fail open* vs. *fail closed*):** se o armazenamento do *rate limiter* ficar indisponível, não existe uma regra única — a escolha depende da operação protegida, do impacto de permitir requisições sem controle e dos requisitos de disponibilidade e segurança. Em rotas de leitura ou fluxos não críticos onde a indisponibilidade total causaria maior prejuízo que um pico temporário de tráfego, *fail open* (permitir temporariamente as chamadas) pode ser adequado. Já em endpoints sensíveis — como autenticação, redefinição de senha ou operações com alto custo financeiro por chamada —, *fail closed* (bloquear requisições enquanto o limitador está indisponível) costuma ser mais seguro para evitar abusos ou sobrecarga descontrolada.
3. **Respeito ao relógio:** quando calcular o `Retry-After` para um *Token Bucket* cuja próxima ficha chega em `0,2 s`, lembre-se de arredondar para cima (`Retry-After: 1`), pois o valor em segundos desse cabeçalho é um número inteiro.

## Experimente na prática

Os arquivos deste artigo incluem um simulador interativo em HTML, CSS e JavaScript puros — sem frameworks, build ou dependências externas. Basta abrir `index.html` no navegador.

Nele, os três algoritmos recebem exatamente o mesmo fluxo de requisições ao mesmo tempo. Como o objetivo é comparar o comportamento sob condições equivalentes, o simulador usa uma **configuração didática** para o Token Bucket: define a capacidade do balde (`B`) como o mesmo valor do limite e a taxa de reposição (`R`) como `limite / duração_da_janela`. Em uma implementação real, `B` e `R` são parâmetros independentes e não precisam corresponder à janela de outros algoritmos.

Ao testar, observe que o simulador indica apenas se a requisição foi **PERMITIDA** (autorizada a seguir para a aplicação, cuja resposta final pode ser `200`, `201`, `404` etc.) ou **BLOQUEADA (429)**. Experimente clicar em **Simular virada de janela** e veja o que acontece:

- O **Fixed Window Counter** aprova 5 requisições antes da linha tracejada e outras 5 logo depois — 10 permitidas em pouco mais de 1 segundo.
- O **Sliding Window Counter** bloqueia a maior parte do segundo lote porque a janela anterior ainda pesa no cálculo.
- O **Token Bucket** segura as requisições excedentes enquanto o balde ainda não teve tempo de se recompor.

Você também pode ajustar o limite/capacidade e a duração da janela para testar diferentes configurações, ligar o tráfego contínuo de 1 req/s e inspecionar o log de cálculo exibido em cada decisão.

## Quando escolher cada um

Não existe um único algoritmo certo para todo endpoint. Se o limite for grosseiro — como "1.000 requisições por dia para exportar relatórios" —, um contador de janela fixa costuma ser suficiente e trivial de manter. Se você quer previsibilidade e suavização sem gastar muita memória, o *Sliding Window Counter* atende bem APIs públicas e rotas sensíveis. Já se a experiência real do seu usuário envolve picos legítimos (como abrir um dashboard ou sincronizar um app móvel), o *Token Bucket* oferece o comportamento mais natural.

Entender essas diferenças transforma o `429` de um erro misterioso em uma decisão de arquitetura consciente.