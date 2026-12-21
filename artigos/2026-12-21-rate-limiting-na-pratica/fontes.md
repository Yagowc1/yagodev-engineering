# Fontes e Referências

1. **RFC 6585: Additional HTTP Status Codes (Seção 4 — 429 Too Many Requests)**
   - **Organização:** IETF / RFC Editor
   - **URL:** https://www.rfc-editor.org/info/rfc6585/
   - **Publicação:** Abril de 2012
   - **Data de acesso:** 21 de dezembro de 2026
   - **Contribuição:** Especificação oficial do código de status HTTP `429 Too Many Requests` e recomendações de uso do cabeçalho `Retry-After`.

2. **429 Too Many Requests — HTTP | MDN Web Docs (pt-BR)**
   - **Organização:** Mozilla / MDN Web Docs
   - **URL:** https://developer.mozilla.org/pt-BR/docs/Web/HTTP/Reference/Status/429
   - **Data de acesso:** 21 de dezembro de 2026
   - **Contribuição:** Referência em português sobre semântica do código 429 e uso prático de `Retry-After`.

3. **Retry-After header — HTTP | MDN Web Docs**
   - **Organização:** Mozilla / MDN Web Docs
   - **URL:** https://developer.mozilla.org/en-US/docs/Web/HTTP/Reference/Headers/Retry-After
   - **Data de acesso:** 21 de dezembro de 2026
   - **Contribuição:** Formatos válidos para o cabeçalho `Retry-After` (`delay-seconds` inteiro não negativo ou HTTP-date).

4. **How we built rate limiting capable of scaling to millions of domains**
   - **Organização:** Cloudflare Blog
   - **URL:** https://blog.cloudflare.com/counting-things-a-lot-of-different-things/
   - **Publicação:** Junho de 2017
   - **Data de acesso:** 21 de dezembro de 2026
   - **Contribuição:** Fórmula do *Sliding Window Counter* ponderado entre duas janelas fixas e dados de avaliação em 400 milhões de requisições / 270 mil fontes (0,003% de classificações incorretas, diferença média de 6%).

5. **RateLimit header fields for HTTP (`draft-ietf-httpapi-ratelimit-headers`)**
   - **Organização:** IETF Datatracker
   - **URL:** https://datatracker.ietf.org/doc/draft-ietf-httpapi-ratelimit-headers/
   - **Versão/Data:** Internet-Draft (novembro de 2026)
   - **Data de acesso:** 21 de dezembro de 2026
   - **Contribuição:** Padronização em andamento dos cabeçalhos `RateLimit-Policy` e `RateLimit` para comunicação de cotas e janelas em APIs HTTP.

6. **429 Too Many Requests: what it means and how to handle it**
   - **Organização:** Microsoft Learn (Dev Proxy)
   - **URL:** https://learn.microsoft.com/en-us/microsoft-cloud/dev/dev-proxy/concepts/http-429-too-many-requests
   - **Publicação:** Outubro de 2026
   - **Data de acesso:** 21 de dezembro de 2026
   - **Contribuição:** Boas práticas do lado do cliente ao receber 429 (respeitar `Retry-After`, *backoff* exponencial com *jitter* e distinção entre limite de taxa e esgotamento de créditos).