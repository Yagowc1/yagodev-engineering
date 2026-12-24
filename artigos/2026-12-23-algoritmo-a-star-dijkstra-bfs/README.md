# Simulador de Pathfinding: BFS, Dijkstra e A*

Material complementar do artigo **Como jogos e mapas encontram o menor caminho sem explorar tudo: A*, Dijkstra e BFS na prática**, da linha editorial **YagoDev Engineering**.

## Arquivos

- `artigo_final.md`: versão oficial do artigo em Markdown (usa notação LaTeX `$g(n)$`, `$h(n)$` e `$$f(n) = g(n) + h(n)$$` para renderização em plataformas compatíveis como GitHub; não deve ser colada diretamente no Medium).
- `artigo_medium.html`: versão HTML semântica autocontida, pronta para abrir no navegador, copiar (`Ctrl+C`) e colar (`Ctrl+V`) no Medium.
- `fontes.md`: referências técnicas e acadêmicas consultadas.
- `index.html`: simulador interativo em HTML, CSS e JavaScript puro para testar BFS, Dijkstra e A* em uma grade 2D.
- `assets/diagrama-bfs-vs-astar.svg`: diagrama vetorial exato da grade 9×6 (BFS: 46 nós vs. A*: 28 nós, ambos com caminho ótimo de 10 passos).

## Requisitos

- Qualquer navegador web moderno.
- Nenhuma dependência externa, build ou servidor local necessário.

## Como executar o simulador

1. Abra `index.html` diretamente no navegador (clique duplo no arquivo).
2. Escolha o algoritmo (**BFS**, **Dijkstra** ou **A\***).
3. Use o modo **Desenhar parede** ou **Terreno pesado (custo 5)** para editar a grade, ou clique em **Executar busca** diretamente.
4. O simulador já abre com o mapa exato de **9×6** citado no artigo e no diagrama SVG (`46` nós expandidos na BFS vs. `28` no A\* para o mesmo caminho de `10` passos).

## Limitações conhecidas

- A implementação usa um array ordenado (`open.sort`) em vez de uma fila de prioridade binária (*binary heap*) para manter o código simples e legível; em grades grandes de produção, recomenda-se *heap*.
- O comparativo da grade 9×6 foi verificado via script Python com a mesma ordem de vizinhos e critério de desempate do `index.html`. A interface HTML e a colagem no editor do Medium não foram testadas manualmente em navegador real nesta entrega.
