# Como índices B-Tree evitam que o banco de dados leia a tabela inteira

Quase todo desenvolvedor já viveu o mesmo roteiro: em ambiente de desenvolvimento, com poucas dezenas de registros, uma consulta SQL responde em poucos milissegundos. Meses depois, em produção, a mesma tabela chega a centenas de milhares de linhas — e a tela que antes era instantânea começa a travar.

Na maioria das vezes, a primeira solução recomendada é criar um índice:

```sql
CREATE INDEX idx_usuarios_email ON usuarios (email);
```

Mas **o que realmente muda dentro do banco de dados quando você executa esse comando?** E por que nem todo `WHERE` consegue aproveitar um índice?

Neste artigo, vamos entender como funciona a estrutura **B-Tree** (o tipo de índice padrão do PostgreSQL), quando ela ajuda de verdade, qual é o preço que ela cobra nas operações de escrita e por que a ordem das colunas importa em índices compostos. Para deixar a comparação concreta, o repositório acompanha um visualizador interativo que coloca uma varredura linear (*Sequential Scan*) lado a lado com uma busca em B-Tree direto no navegador.

---

## O problema: procurar sem mapa (*Sequential Scan*)

Imagine uma tabela `usuarios` armazenada no disco sem nenhum índice na coluna `email`. Quando você executa:

```sql
SELECT id, nome
FROM usuarios
WHERE email = 'ana@exemplo.com';
```

Sem uma estrutura auxiliar ordenada, o banco de dados não sabe onde `'ana@exemplo.com'` está guardado. A única garantia de encontrar o registro é ler a tabela inteira, linha por linha — uma operação conhecida como **Sequential Scan** (ou varredura sequencial).

Se a tabela tiver 100 registros, ler tudo é praticamente gratuito. Se tiver 10 milhões, o custo cresce linearmente ($O(n)$): dobrar a tabela significa dobrar o volume de páginas que precisam ser inspecionadas.

---

## O que é um índice B-Tree

No PostgreSQL, o comando `CREATE INDEX` cria por padrão um índice **B-Tree** (árvore balanceada de múltiplos caminhos). A ideia é semelhante ao índice remissivo de um livro técnico: em vez de folhear cada página em busca de um termo, você consulta uma estrutura ordenada que aponta exatamente para a página onde o dado mora.

Uma B-Tree mantém seus dados em três níveis conceituais:

- **Nó raiz (*root*):** o ponto de entrada da busca, contendo intervalos de chaves que direcionam o caminho para baixo.
- **Nós internos:** dividem o espaço de busca em faixas cada vez menores, guiando a consulta até o nível inferior.
- **Nós folha (*leaves*):** guardam as chaves ordenadas e os ponteiros para as linhas reais da tabela (*heap*). No PostgreSQL, as páginas folha também são encadeadas entre si, o que torna buscas por intervalo muito eficientes.

Como a árvore permanece **balanceada**, todas as folhas ficam praticamente à mesma distância da raiz. Em termos práticos, isso significa que a profundidade cresce de forma logarítmica ($O(\log n)$): mesmo quando uma tabela salta de milhares para milhões de registros, a busca continua atravessando apenas poucos níveis.

---

## Quais consultas aproveitam uma B-Tree

Segundo a documentação oficial do PostgreSQL, o planejador de consultas considera um índice B-Tree sempre que a coluna indexada aparece com operadores de ordenação e igualdade:

- `<`, `<=`, `=`, `>=`, `>`
- Construções equivalentes como `BETWEEN` e `IN`
- Verificações `IS NULL` e `IS NOT NULL`
- Padrões `LIKE` ancorados **no início** do texto (ex.: `email LIKE 'ana%'`), desde que compatíveis com a *collation* / classe de operadores configurada

Por outro lado, uma consulta com curinga no início — como `WHERE email LIKE '%exemplo.com'` — normalmente **não** consegue navegar diretamente pela árvore B-Tree, porque os valores são ordenados a partir do primeiro caractere. Sem saber como o texto começa, o banco não tem como decidir qual ramo seguir.

![Comparativo entre Sequential Scan (12 comparações para achar a chave 72) e busca em B-Tree t = 2 (3 nós visitados: 20 → 42, 65, 81 → 72)](https://github.com/user-attachments/assets/7a96a82c-ffb5-462f-8a85-95e4eaa56b4a)

*Comparativo visual entre varredura sequencial e busca em árvore B-Tree para a chave 72.*

---

## Índices compostos e a regra da coluna mais à esquerda

Você pode criar um índice com mais de uma coluna (no PostgreSQL, até 32 colunas, incluindo colunas de `INCLUDE` — limite da definição do índice, não da tabela). Ainda assim, a documentação oficial recomenda cautela, pois índices com mais de três colunas raramente compensam:

```sql
CREATE INDEX idx_pedidos_cliente_data
ON pedidos (cliente_id, criado_em);
```

Pense nesse índice como uma lista telefônica ordenada primeiro por `cliente_id` e, dentro de cada cliente, por `criado_em`.

Isso gera uma consequência direta:

- `WHERE cliente_id = 42 AND criado_em >= '2026-01-01'` aproveita o índice muito bem.
- `WHERE cliente_id = 42` também aproveita o índice, pois filtra pela primeira coluna.
- `WHERE criado_em >= '2026-01-01'` (sem filtrar `cliente_id`) costuma ignorar a busca rápida em árvore, porque as datas estão espalhadas dentro de cada cliente.

A ordem das colunas na definição do índice define quais perguntas o banco consegue responder com agilidade.

---

## Quando o índice evita até abrir a tabela (*Index-Only Scan*)

Normalmente, depois de encontrar a chave na folha da B-Tree, o banco ainda precisa visitar a tabela principal (*heap*) para buscar as demais colunas pedidas no `SELECT`.

No PostgreSQL, índices B-Tree suportam **Index-Only Scan**: se todas as colunas exigidas pela consulta já estiverem armazenadas no índice, o banco pode responder diretamente a partir dele (desde que o mapa de visibilidade confirme que as páginas estão limpas). A cláusula `INCLUDE` permite adicionar colunas extras apenas como carga útil (*payload*), sem transformá-las em chaves de ordenação:

```sql
CREATE INDEX idx_usuarios_email_nome
ON usuarios (email) INCLUDE (nome);
```

Para a consulta `SELECT nome FROM usuarios WHERE email = 'ana@exemplo.com'`, o valor de `nome` já está disponível na folha do índice.

---

## O preço de um índice: não indexe tudo

Se índices aceleram leituras, por que não indexar todas as colunas de todas as tabelas?

Porque todo índice é uma estrutura física adicional que precisa ser mantida sincronizada:

1. **Escritas mais lentas:** cada `INSERT`, `DELETE` e muitos `UPDATE`s passam a exigir atualizações tanto na tabela quanto em cada índice afetado (e podem provocar divisões de página — *page splits* — quando uma página da B-Tree enche).
2. **Mais espaço em disco e memória:** índices ocupam armazenamento e disputam cache com os dados reais da aplicação.
3. **Nem sempre o banco usa o índice:** em tabelas muito pequenas ou quando o filtro retorna grande parte das linhas, o planejador pode concluir que um *Sequential Scan* sequencial é mais barato do que fazer saltos aleatórios entre índice e tabela.

A regra prática é direta: crie índices orientados pelas consultas reais e recorrentes do seu sistema, e confirme o comportamento usando `EXPLAIN` (ou `EXPLAIN ANALYZE`).

---

## Experimente na prática: Sequential Scan vs. B-Tree

Para visualizar essa diferença sem precisar subir um banco de dados local, o repositório traz o arquivo `index.html`: um simulador didático em HTML, CSS e JavaScript puro.

Ao abri-lo no navegador, você pode:

1. Escolher qualquer chave para buscar em uma tabela fictícia de 15 registros.
2. Acionar **Comparar buscas** e assistir passo a passo a quantas comparações o *Sequential Scan* faz até encontrar o registro (12 para a chave `72`) versus quantos nós a árvore B-Tree visita (3 nós para a chave `72`).
3. Inserir novos números inteiros para observar a árvore sendo reorganizada com divisões de nó.

Para manter a visualização legível, o simulador implementa uma **B-Tree clássica de grau mínimo `t = 2`** (até 3 chaves por nó, em que chaves promovidas ficam apenas nos nós internos e não se repetem nas folhas). Em bancos reais como o PostgreSQL, as páginas de disco têm tipicamente 8 KB e armazenam centenas de chaves por nó, com folhas encadeadas contendo os ponteiros para a tabela — o que mantém a profundidade em poucos níveis mesmo com milhões de linhas.

---

## Conclusão

Um índice B-Tree não faz mágica: ele troca espaço em disco e um custo extra na escrita por uma estrutura ordenada que mantém a busca em profundidade logarítmica. Entender como ela navega pelos nós, por que o curinga à esquerda (`'%texto'`) quebra a ordenação e como a ordem das colunas afeta índices compostos evita tanto lentidão em produção quanto o erro oposto de criar índices desnecessários.

---

## Materiais complementares

O código-fonte do visualizador interativo (`index.html`), o diagrama vetorial SVG e a lista completa de referências estão disponíveis no repositório aberto **YagoDev Engineering**:

- Repositório principal: [https://github.com/Yagowc1/yagodev-engineering](https://github.com/Yagowc1/yagodev-engineering)
- Pasta deste artigo: [https://github.com/Yagowc1/yagodev-engineering/tree/main/artigos/2026-12-22-como-indices-b-tree-aceleram-consultas](https://github.com/Yagowc1/yagodev-engineering/tree/main/artigos/2026-12-22-como-indices-b-tree-aceleram-consultas)
