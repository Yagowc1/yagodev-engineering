# Como jogos e mapas encontram o menor caminho sem explorar tudo: A*, Dijkstra e BFS na prática

Quando um personagem em um jogo desvia de uma parede para alcançar o jogador, ou quando um mapa calcula a rota entre dois bairros, o problema por trás da cena é o mesmo: **encontrar o caminho de menor custo dentro de um grafo**.

**TL;DR:** BFS ignora pesos; Dijkstra respeita pesos mas é cego para o destino; A* adiciona uma heurística admissível `h(n)` e, no mapa 9×6 deste artigo, expande 28 nós contra 46 da BFS (−39%) encontrando o mesmo caminho ótimo de 10 passos. Teste em `index.html`.

A primeira tentação é testar caminhos em todas as direções até esbarrar no destino. Isso funciona em mapas pequenos, mas desperdiça processamento olhando para o lado oposto da saída.

Neste artigo, vamos comparar três algoritmos clássicos e determinísticos — **BFS**, **Dijkstra** e **A\*** — e entender como uma simples estimativa matemática (heurística) faz o A\* ir direto na direção do objetivo sem abrir mão do menor caminho. O repositório acompanha um simulador interativo em HTML, CSS e JavaScript puro para desenhar obstáculos e testar cada algoritmo no navegador.

> Uma distinção importante antes de começar: embora o A\* seja muito associado à “IA de jogos”, ele é um **algoritmo determinístico de busca em grafos**, não um modelo de aprendizado de máquina treinado com dados.

---

## O mapa como um grafo

Antes de buscar uma rota, o programa traduz o cenário em nós (posições) e arestas (ligações entre vizinhos). Em uma grade 2D simples:

- Cada célula livre é um nó.
- As células adjacentes (cima, baixo, esquerda, direita) formam arestas.
- Paredes são nós bloqueados que o algoritmo ignora.
- Terrenos mais difíceis (como lama ou trânsito intenso) podem ser representados por arestas com **custo maior** que `1`.

---

## 1. BFS (Busca em Largura): simples, mas cega para o destino

A **Busca em Largura** (*Breadth-First Search*) expande a fronteira igualmente em todas as direções usando uma fila simples (*FIFO*). Ela visita primeiro todos os vizinhos a 1 passo da origem, depois a 2 passos, a 3 passos e assim por diante.

- **Ponto forte:** garante o menor número de passos quando todas as arestas têm o mesmo custo.
- **Limitações:** ignora pesos diferentes nos terrenos e não tem noção de onde fica o destino — expande células atrás da origem com o mesmo entusiasmo com que expande células na direção da saída.

---

## 2. Algoritmo de Dijkstra: respeitando o custo real

Proposto por Edsger W. Dijkstra em 1959, esse algoritmo substitui a fila simples por uma **fila de prioridade**, escolhendo sempre o nó com o menor custo acumulado desde a origem, chamado de $g(n)$.

Se você atravessa uma célula normal, o custo soma `+1`; se atravessa um terreno difícil (peso `5`), o custo soma `+5`. Por isso, Dijkstra garante o **caminho de menor custo total** mesmo em mapas com pesos variados.

O problema é que Dijkstra continua sem saber em que direção o destino está. Em um mapa de custo uniforme, ele se comporta exatamente como uma BFS: espalha-se em ondas concêntricas até encostar no alvo.

---

## 3. Algoritmo A* (A-Star): adicionando direção com heurística

Publicado em 1968 por Peter Hart, Nils Nilsson e Bertram Raphael, o **A\*** parte do mesmo princípio de Dijkstra, mas adiciona uma estimativa do custo restante até o destino, chamada de heurística $h(n)$.

A cada passo, o A\* escolhe o nó que minimiza a função:

$$f(n) = g(n) + h(n)$$

- $g(n)$ é o **custo real já percorrido** desde a origem até o nó $n$.
- $h(n)$ é o **custo estimado** de $n$ até o objetivo.

Em uma grade 2D onde o movimento só ocorre nas 4 direções ortogonais (sem diagonais), a heurística mais usada é a **distância de Manhattan**:

```javascript
function manhattan(a, b) {
  return Math.abs(a.x - b.x) + Math.abs(a.y - b.y);
}
```

Ela calcula quantos passos seriam necessários se não houvesse nenhuma parede no caminho.

### Por que o A* continua encontrando o menor caminho?

Como a distância de Manhattan **nunca superestima** a distância real (não dá para chegar ao destino em menos passos do que a linha ortogonal livre), dizemos que ela é uma heurística **admissível**.

Na prova original de Hart, Nilsson e Raphael, sempre que $h(n)$ é admissível (nunca maior que o custo real restante), o A\* é garantidamente **ótimo** — encontra o caminho de menor custo, assim como Dijkstra, mas normalmente expandindo bem menos nós.

- Se $h(n) = 0$, o A\* vira exatamente o algoritmo de **Dijkstra**.
- Se você ignorar $g(n)$ e olhar apenas para $h(n)$, tem uma **Busca Gulosa** (*Greedy Best-First*): rápida, mas sem garantia de encontrar o menor caminho.

---

## Comparando BFS e A* em um mapa real

Para medir a diferença de forma concreta, vamos testar um mapa de **9 × 6 células** com uma parede vertical de 4 blocos no meio (`(4,1)` a `(4,4)`), saindo de `(1,2)` até `(7,2)`:

- **BFS:** expande **46 nós** para encontrar o menor caminho de **10 passos**.
- **A\* (Manhattan):** expande apenas **28 nós** — **39% menos nós expandidos** — e encontra exatamente o mesmo caminho ótimo de **10 passos**.

Em mapas de jogos ou redes rodoviárias com milhares de nós, essa redução de área explorada é o que mantém o cálculo fluido em tempo real.

<img width="2875" height="1250" alt="diagrama-bfs-vs-astar" src="https://github.com/user-attachments/assets/8905dc3e-0c35-4ab4-bc25-f28aadce1aa3" />
 Grade 9×6 exata mostrando BFS expandindo 46 células em todas as direções vs. A* com heurística Manhattan expandindo 28 células e encontrando o mesmo caminho ótimo de 10 passos

---

## Resumo comparativo

| Algoritmo | Considera custos de terreno? | Usa heurística? | Garante caminho ótimo? | Melhor cenário |
| --- | --- | --- | --- | --- |
| **BFS** | Não (assume custo igual) | Não | Sim (em passos) | Grades pequenas e sem pesos |
| **Dijkstra** | Sim | Não | Sim (com pesos ≥ 0) | Um ponto para vários destinos |
| **A\*** | Sim | Sim ($h(n)$) | Sim (se $h(n)$ admissível) | Um ponto para um destino específico |

---

## Implementação essencial do A* em JavaScript

Abaixo está o núcleo da busca A\* usada no simulador que acompanha este artigo (com vizinhos ortogonais de custo `1` ou peso do terreno):

```javascript
function findPathAStar(grid, start, goal) {
  const open = [{ node: start, f: manhattan(start, goal) }];
  const cameFrom = new Map([[key(start), null]]);
  const gScore = new Map([[key(start), 0]]);
  const closed = new Set();

  while (open.length > 0) {
    // Escolhe o nó com menor f = g + h
    open.sort((a, b) => a.f - b.f);
    const current = open.shift().node;
    const curKey = key(current);

    if (closed.has(curKey)) continue;
    closed.add(curKey);

    if (current.x === goal.x && current.y === goal.y) {
      return reconstructPath(cameFrom, goal);
    }

    for (const next of getNeighbors(grid, current)) {
      const nextKey = key(next);
      const tentativeG = gScore.get(curKey) + getCost(grid, next);

      if (!gScore.has(nextKey) || tentativeG < gScore.get(nextKey)) {
        gScore.set(nextKey, tentativeG);
        cameFrom.set(nextKey, current);
        const f = tentativeG + manhattan(next, goal);
        open.push({ node: next, f });
      }
    }
  }

  return null; // Nenhum caminho possível
}
```

*Os helpers `getNeighbors(grid, node)`, `getCost(grid, cell)`, `key(node)` e `reconstructPath(cameFrom, goal)` foram omitidos por brevidade; a versão completa e executável está no `index.html`.*

Em projetos de produção com mapas grandes, a lista ordenada (`open.sort`) é substituída por uma **fila de prioridade** (*binary heap*) para evitar reordenar todo o array a cada iteração. Para grades didáticas pequenas, a versão acima mantém o código enxuto e fácil de acompanhar.

---

## Experimente no simulador interativo

O arquivo `index.html` traz um laboratório visual sem dependências externas que roda direto no navegador. Com ele, você pode:

1. Alternar entre **BFS**, **Dijkstra** e **A\* (Manhattan)**.
2. Desenhar **paredes** (bloqueio total) ou **terrenos pesados** (custo `5`) clicando e arrastando no mapa.
3. Carregar o **mapa exato do artigo (9×6)** para reproduzir os números `46` vs. `28` nós expandidos.
4. Acompanhar passo a passo a fronteira explorada e o caminho final encontrado, comparando total de nós visitados e custo total da rota.

Experimente adicionar uma faixa de terreno pesado (custo `5`) no caminho mais curto e rodar primeiro a **BFS** e depois o **Dijkstra** ou o **A\***: você verá imediatamente a BFS atravessar a área cara enquanto os outros dois contornam pelo trajeto mais barato.

---

## Conclusão

BFS, Dijkstra e A\* fazem parte da mesma família de algoritmos. Entender como `g(n)` (o que já custou) e `h(n)` (uma boa estimativa do que falta) se combinam explica não apenas como jogos e mapas calculam rotas rapidamente, mas também como uma boa escolha de heurística reduz drasticamente o trabalho sem abrir mão da resposta correta.

---

## Materiais complementares

Os códigos-fonte, o simulador interativo (`index.html`), o diagrama vetorial SVG e a lista completa de fontes fazem parte do projeto aberto **YagoDev Engineering**:

- Repositório principal: [https://github.com/Yagowc1/yagodev-engineering](https://github.com/Yagowc1/yagodev-engineering)
- Pasta deste artigo: [https://github.com/Yagowc1/yagodev-engineering/tree/main/artigos/2026-12-23-algoritmo-a-star-dijkstra-bfs](https://github.com/Yagowc1/yagodev-engineering/tree/main/artigos/2026-12-23-algoritmo-a-star-dijkstra-bfs)
