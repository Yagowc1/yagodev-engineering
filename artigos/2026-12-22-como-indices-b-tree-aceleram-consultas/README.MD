# Visualizador: Sequential Scan vs. Índice B-Tree

Material complementar do artigo **Como índices B-Tree evitam que o banco de dados leia a tabela inteira**, da linha editorial **YagoDev Engineering**.

## Arquivos

- `artigo_final.md`: versão oficial do artigo em Markdown (usa notação LaTeX `$O(n)$` e `$O(\log n)$` para renderização em plataformas compatíveis como GitHub; não deve ser colada diretamente no Medium).
- `artigo_medium.html`: versão HTML semântica autocontida, pronta para abrir no navegador, copiar (`Ctrl+C`) e colar (`Ctrl+V`) no Medium.
- `fontes.md`: referências técnicas consultadas.
- `index.html`: simulador interativo em HTML, CSS e JavaScript puro comparando busca linear (*Sequential Scan*) e busca em árvore B-Tree (`t = 2`).
- `assets/diagrama-seq-scan-vs-btree.svg`: diagrama vetorial sincronizado com a árvore exata gerada pelo simulador para as 15 chaves iniciais.

## Requisitos

- Qualquer navegador web moderno.
- Nenhuma dependência externa, build ou servidor local necessário.

## Como executar o simulador

1. Abra `index.html` diretamente no navegador (clique duplo no arquivo).
2. Digite um número inteiro para buscar (padrão: `72`) e clique em **Comparar buscas**.
3. Observe as **12 comparações** no *Sequential Scan* contra os **3 nós visitados** na B-Tree (`[20]` → `[42, 65, 81]` → `[72]`).
4. Digite um novo número e clique em **Inserir na árvore** para acompanhar a organização e as divisões de nó (*splits*).

## Limitações conhecidas

- A simulação utiliza uma **B-Tree clássica** simplificada de grau mínimo `t = 2` (até 3 chaves por nó, em que chaves promovidas não se repetem nas folhas) em memória. B-Trees de bancos reais como o PostgreSQL armazenam centenas de chaves por página de disco (tipicamente 8 KB) e usam folhas encadeadas com ponteiros para a tabela.
- A estrutura da árvore para as 15 chaves iniciais foi verificada via script Python idêntico ao algoritmo de `index.html`. A interface HTML e a colagem no editor do Medium não foram testadas manualmente em navegador real nesta entrega.
