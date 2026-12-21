# Rate Limiting na prática — Simulador Interativo

Material complementar do artigo **Rate Limiting na prática: por que um limite de 5 requisições pode deixar passar 10 (e como resolver)**, da **YagoDev Engineering**.

## O que é este projeto

Uma demonstração visual e interativa em HTML, CSS e JavaScript puros que envia exatamente o mesmo tráfego simultaneamente para três algoritmos de *rate limiting*:

1. **Fixed Window Counter** (contador de janela fixa)
2. **Sliding Window Counter** (contador de janela deslizante ponderado)
3. **Token Bucket** (balde de fichas com reposição contínua)

Para facilitar a comparação entre os três modelos, o simulador adota uma configuração didática para o **Token Bucket**, derivando sua capacidade (`B`) do limite informado e sua taxa de reposição (`R`) de `limite / duração_da_janela`. Em uma implementação real, `B` e `R` são parâmetros independentes.

## Requisitos

- Qualquer navegador moderno (Chrome, Firefox, Edge ou Safari).
- Nenhuma instalação, servidor, Node.js ou conexão com a internet é necessária.

## Como usar

1. Coloque os arquivos `index.html`, `style.css` e `script.js` na mesma pasta.
2. Abra o arquivo `index.html` diretamente no navegador (duplo clique).
3. Use os botões de simulação:
   - **Enviar 1 requisição:** testa chamadas manuais e acompanha o estado interno de cada algoritmo.
   - **Rajada (N req):** dispara instantaneamente uma quantidade igual ao limite configurado.
   - **Simular virada de janela:** agenda um lote no final da janela fixa atual e outro logo após a virada, evidenciando o *boundary burst*.
   - **Tráfego contínuo (1 req/s):** alterna o envio automático de 1 requisição por segundo.
   - **Reiniciar:** limpa contadores, timers pendentes e o log.

## Resultado esperado

O simulador indica **PERMITIDA** quando o limitador autoriza a requisição a seguir para a aplicação (a resposta HTTP final dependeria da aplicação) e **BLOQUEADA (429)** quando o limite é excedido.

No modo padrão (limite `5` / janela `10 s`), ao clicar em **Simular virada de janela**:

- O **Fixed Window Counter** tende a permitir as 5 requisições antes da virada e mais 5 logo após a virada (totalizando 10 permitidas em ~1,2 s).
- O **Sliding Window Counter** bloqueia a maior parte do segundo lote por considerar o peso da janela anterior.
- O **Token Bucket** bloqueia o segundo lote enquanto não houver tempo suficiente para repor tokens.

## Estrutura dos arquivos

- `index.html` — estrutura semântica da interface.
- `style.css` — estilos, hierarquia visual e responsividade.
- `script.js` — implementação dos três algoritmos, controle de janela, linha do tempo visual e log de decisões.

## Limitações conhecidas e transparência

- Todo o estado reside em memória no navegador; não há simulação de concorrência distribuída (múltiplos servidores/Redis) nem latência de rede.
- O `Sliding Window Counter` é uma aproximação ponderada e pode apresentar pequenas diferenças em relação a um *Sliding Window Log* exato.
- O tempo de espera exibido para o `Sliding Window Counter` quando bloqueado é uma **estimativa simplificada** baseada no fim da janela fixa atual; na prática, o algoritmo pode liberar capacidade antes dessa fronteira conforme o peso da janela anterior diminui.
- Os arquivos passaram apenas por **revisão estática** (coerência de IDs, sintaxe e lógica matemática) e **não foram executados em um navegador** neste ambiente.