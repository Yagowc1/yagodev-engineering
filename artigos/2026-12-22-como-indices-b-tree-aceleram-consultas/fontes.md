# Fontes e Referências

Artigo: **Como índices B-Tree evitam que o banco de dados leia a tabela inteira**  
Data de consulta: 22/12/2026

1. **PostgreSQL Documentation — 11.2. Index Types**
   - Organização: The PostgreSQL Global Development Group
   - URL: https://www.postgresql.org/docs/current/indexes-types.html
   - Contribuição: comportamento padrão do `CREATE INDEX` (B-Tree) e operadores suportados (`<`, `<=`, `=`, `>=`, `>`, `BETWEEN`, `IN`, `IS NULL`, `IS NOT NULL` e `LIKE` ancorado no início).

2. **PostgreSQL Documentation — 65.1. B-Tree Indexes**
   - Organização: The PostgreSQL Global Development Group
   - URL: https://www.postgresql.org/docs/current/btree.html
   - Contribuição: fundamentos da estrutura B-Tree (árvore balanceada de múltiplos caminhos) e requisitos de ordenação linear.

3. **PostgreSQL Documentation — 11.3. Multicolumn Indexes**
   - Organização: The PostgreSQL Global Development Group
   - URL: https://www.postgresql.org/docs/current/indexes-multicolumn.html
   - Contribuição: criação de índices compostos, limite padrão de até 32 colunas (incluindo `INCLUDE`) e recomendação prática sobre o uso de poucas colunas.

4. **PostgreSQL Documentation — 11.9. Index-Only Scans and Covering Indexes**
   - Organização: The PostgreSQL Global Development Group
   - URL: https://www.postgresql.org/docs/current/indexes-index-only-scans.html
   - Contribuição: funcionamento de *Index-Only Scans* e uso da cláusula `INCLUDE` em índices B-Tree para evitar acesso à tabela (*heap*).

5. **PostgreSQL Documentation — 67.4. B-Tree Implementation (v16)**
   - Organização: The PostgreSQL Global Development Group
   - URL: https://www.postgresql.org/docs/16/btree-implementation.html
   - Contribuição: organização física em página raiz, internas e folhas duplamente encadeadas, e funcionamento de *page splits* em inserções.
