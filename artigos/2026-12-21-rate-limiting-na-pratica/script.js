(function () {
    "use strict";

    const MAX_DOTS = 20;
    const MAX_LOG_ROWS = 16;

    const els = {
        limitInput: document.getElementById("limit-input"),
        windowInput: document.getElementById("window-input"),
        windowClock: document.getElementById("window-clock"),
        windowProgress: document.getElementById("window-progress"),
        btnSingle: document.getElementById("btn-single"),
        btnBurst: document.getElementById("btn-burst"),
        btnBoundary: document.getElementById("btn-boundary"),
        btnAuto: document.getElementById("btn-auto"),
        btnReset: document.getElementById("btn-reset"),
        statusBanner: document.getElementById("status-banner"),
        badgeFixed: document.getElementById("badge-fixed"),
        badgeSliding: document.getElementById("badge-sliding"),
        badgeToken: document.getElementById("badge-token"),
        fixedAllowed: document.getElementById("fixed-allowed"),
        fixedBlocked: document.getElementById("fixed-blocked"),
        fixedState: document.getElementById("fixed-state"),
        fixedTimeline: document.getElementById("fixed-timeline"),
        slidingAllowed: document.getElementById("sliding-allowed"),
        slidingBlocked: document.getElementById("sliding-blocked"),
        slidingState: document.getElementById("sliding-state"),
        slidingTimeline: document.getElementById("sliding-timeline"),
        tokenRateDesc: document.getElementById("token-rate-desc"),
        tokenAllowed: document.getElementById("token-allowed"),
        tokenBlocked: document.getElementById("token-blocked"),
        tokenState: document.getElementById("token-state"),
        tokenBar: document.getElementById("token-bar"),
        tokenTimeline: document.getElementById("token-timeline"),
        logBody: document.getElementById("log-body")
    };

    let config = {
        limit: 5,
        windowMs: 10000
    };

    let state = null;
    let autoIntervalId = null;
    let scheduledTimeouts = [];
    let boundaryRunning = false;
    let startTime = Date.now();

    function formatNumber(value, decimals = 2) {
        return value.toFixed(decimals).replace(".", ",");
    }

    function createInitialState() {
        const now = Date.now();
        const currentIndex = Math.floor(now / config.windowMs);
        return {
            fixed: {
                windowIndex: currentIndex,
                count: 0,
                allowed: 0,
                blocked: 0,
                history: []
            },
            sliding: {
                windowIndex: currentIndex,
                prevCount: 0,
                currCount: 0,
                allowed: 0,
                blocked: 0,
                history: []
            },
            token: {
                tokens: config.limit,
                lastRefill: now,
                allowed: 0,
                blocked: 0,
                history: []
            },
            logs: []
        };
    }

    function getRefillRatePerSec() {
        return config.limit / (config.windowMs / 1000);
    }

    function syncFixedWindow(now) {
        const index = Math.floor(now / config.windowMs);
        if (index !== state.fixed.windowIndex) {
            state.fixed.windowIndex = index;
            state.fixed.count = 0;
        }
    }

    function syncSlidingWindow(now) {
        const index = Math.floor(now / config.windowMs);
        const diff = index - state.sliding.windowIndex;
        if (diff === 1) {
            state.sliding.prevCount = state.sliding.currCount;
            state.sliding.currCount = 0;
            state.sliding.windowIndex = index;
        } else if (diff >= 2) {
            state.sliding.prevCount = 0;
            state.sliding.currCount = 0;
            state.sliding.windowIndex = index;
        }
    }

    function refillTokenBucket(now) {
        const elapsedSec = Math.max(0, (now - state.token.lastRefill) / 1000);
        const added = elapsedSec * getRefillRatePerSec();
        state.token.tokens = Math.min(config.limit, state.token.tokens + added);
        state.token.lastRefill = now;
    }

    function evaluateFixed(now) {
        syncFixedWindow(now);
        const elapsedMs = now % config.windowMs;
        const retrySec = Math.max(1, Math.ceil((config.windowMs - elapsedMs) / 1000));

        if (state.fixed.count < config.limit) {
            state.fixed.count += 1;
            state.fixed.allowed += 1;
            return {
                ok: true,
                detail: `${state.fixed.count}/${config.limit} na janela`
            };
        }

        state.fixed.blocked += 1;
        return {
            ok: false,
            retryLabel: `${retrySec}s`,
            detail: `cheia (${state.fixed.count}/${config.limit}) · Retry-After: ${retrySec}s`
        };
    }

    function evaluateSliding(now) {
        syncSlidingWindow(now);
        const elapsedMs = now % config.windowMs;
        const weight = (config.windowMs - elapsedMs) / config.windowMs;
        const estimate = state.sliding.prevCount * weight + state.sliding.currCount;

        if (estimate < config.limit) {
            state.sliding.currCount += 1;
            state.sliding.allowed += 1;
            const updatedEstimate = state.sliding.prevCount * weight + state.sliding.currCount;
            return {
                ok: true,
                detail: `est. ${formatNumber(updatedEstimate)} (${state.sliding.prevCount}×${formatNumber(weight)} + ${state.sliding.currCount})`
            };
        }

        // Estimativa simplificada baseada no fim da janela fixa atual;
        // a capacidade pode ser liberada antes dependendo do peso da janela anterior.
        const approxRetrySec = Math.max(1, Math.ceil((config.windowMs - elapsedMs) / 1000));
        state.sliding.blocked += 1;
        return {
            ok: false,
            retryLabel: `~${approxRetrySec}s est.`,
            detail: `est. ${formatNumber(estimate)} ≥ ${config.limit} · espera simplif.: ~${approxRetrySec}s`
        };
    }

    function evaluateToken(now) {
        refillTokenBucket(now);
        const rate = getRefillRatePerSec();

        if (state.token.tokens >= 1) {
            state.token.tokens -= 1;
            state.token.allowed += 1;
            return {
                ok: true,
                detail: `restam ${formatNumber(state.token.tokens)} tokens`
            };
        }

        const waitSec = (1 - state.token.tokens) / rate;
        const retrySec = Math.max(1, Math.ceil(waitSec));
        state.token.blocked += 1;
        return {
            ok: false,
            retryLabel: `${retrySec}s`,
            detail: `balde vazio (${formatNumber(state.token.tokens)}) · Retry-After: ${retrySec}s`
        };
    }

    function pushHistory(arr, ok, isBoundary) {
        arr.push({ ok, isBoundary });
        if (arr.length > MAX_DOTS) {
            arr.shift();
        }
    }

    function sendRequest(tag = "") {
        const now = Date.now();
        const isBoundary = tag === "boundary";

        const rFixed = evaluateFixed(now);
        const rSliding = evaluateSliding(now);
        const rToken = evaluateToken(now);

        pushHistory(state.fixed.history, rFixed.ok, isBoundary);
        pushHistory(state.sliding.history, rSliding.ok, isBoundary);
        pushHistory(state.token.history, rToken.ok, isBoundary);

        const relSec = (now - startTime) / 1000;
        const winPos = (now % config.windowMs) / 1000;

        state.logs.unshift({
            timeLabel: `${formatNumber(relSec, 1)} s (j: ${formatNumber(winPos, 1)} s)`,
            fixed: rFixed,
            sliding: rSliding,
            token: rToken
        });
        if (state.logs.length > MAX_LOG_ROWS) {
            state.logs.pop();
        }

        updateBadge(els.badgeFixed, rFixed);
        updateBadge(els.badgeSliding, rSliding);
        updateBadge(els.badgeToken, rToken);
        renderState(now);
        renderLogs();
    }

    function updateBadge(el, result) {
        if (result.ok) {
            el.textContent = "PERMITIDA";
            el.className = "status-badge ok";
        } else {
            el.textContent = `429 · ${result.retryLabel}`;
            el.className = "status-badge err";
        }
    }

    function renderTimeline(container, history) {
        container.innerHTML = "";
        history.forEach((item) => {
            const dot = document.createElement("span");
            dot.className = `dot ${item.ok ? "ok" : "err"}${item.isBoundary ? " boundary" : ""}`;
            dot.title = item.ok ? "PERMITIDA" : "BLOQUEADA (429 Too Many Requests)";
            container.appendChild(dot);
        });
    }

    function renderLogs() {
        if (state.logs.length === 0) {
            els.logBody.innerHTML = '<tr><td colspan="4" class="empty-log">Nenhuma requisição enviada ainda.</td></tr>';
            return;
        }

        els.logBody.innerHTML = state.logs
            .map((row) => {
                return `
          <tr>
            <td>${row.timeLabel}</td>
            <td>
              <span class="${row.fixed.ok ? "cell-ok" : "cell-err"}">${row.fixed.ok ? "PERMITIDA" : "BLOQUEADA (429)"}</span>
              <span class="cell-detail">${row.fixed.detail}</span>
            </td>
            <td>
              <span class="${row.sliding.ok ? "cell-ok" : "cell-err"}">${row.sliding.ok ? "PERMITIDA" : "BLOQUEADA (429)"}</span>
              <span class="cell-detail">${row.sliding.detail}</span>
            </td>
            <td>
              <span class="${row.token.ok ? "cell-ok" : "cell-err"}">${row.token.ok ? "PERMITIDA" : "BLOQUEADA (429)"}</span>
              <span class="cell-detail">${row.token.detail}</span>
            </td>
          </tr>
        `;
            })
            .join("");
    }

    function renderState(now = Date.now()) {
        syncFixedWindow(now);
        syncSlidingWindow(now);
        refillTokenBucket(now);

        const elapsedMs = now % config.windowMs;
        const elapsedSec = elapsedMs / 1000;
        const windowSec = config.windowMs / 1000;
        const pct = Math.min(100, (elapsedMs / config.windowMs) * 100);

        els.windowClock.textContent = `${formatNumber(elapsedSec, 1)} s / ${formatNumber(windowSec, 1)} s`;
        els.windowProgress.style.width = `${pct}%`;

        els.fixedAllowed.textContent = String(state.fixed.allowed);
        els.fixedBlocked.textContent = String(state.fixed.blocked);
        els.fixedState.textContent = `${state.fixed.count} / ${config.limit}`;
        renderTimeline(els.fixedTimeline, state.fixed.history);

        const weight = (config.windowMs - elapsedMs) / config.windowMs;
        const slidingEst = state.sliding.prevCount * weight + state.sliding.currCount;
        els.slidingAllowed.textContent = String(state.sliding.allowed);
        els.slidingBlocked.textContent = String(state.sliding.blocked);
        els.slidingState.textContent = `${formatNumber(slidingEst)} / ${config.limit}`;
        renderTimeline(els.slidingTimeline, state.sliding.history);

        els.tokenAllowed.textContent = String(state.token.allowed);
        els.tokenBlocked.textContent = String(state.token.blocked);
        els.tokenState.textContent = `${formatNumber(state.token.tokens)} / ${config.limit}`;
        els.tokenBar.style.width = `${(state.token.tokens / config.limit) * 100}%`;
        renderTimeline(els.tokenTimeline, state.token.history);
    }

    function setStatus(message) {
        els.statusBanner.textContent = message;
    }

    function clearScheduled() {
        scheduledTimeouts.forEach((id) => clearTimeout(id));
        scheduledTimeouts = [];
        boundaryRunning = false;
        els.btnBoundary.disabled = false;
    }

    function stopAutoTraffic() {
        if (autoIntervalId !== null) {
            clearInterval(autoIntervalId);
            autoIntervalId = null;
            els.btnAuto.setAttribute("aria-pressed", "false");
            els.btnAuto.textContent = "Tráfego contínuo (1 req/s)";
        }
    }

    function readConfigFromInputs() {
        const rawLimit = Number.parseInt(els.limitInput.value, 10);
        const rawWindow = Number.parseInt(els.windowInput.value, 10);

        const limit = Number.isNaN(rawLimit) ? 5 : Math.min(15, Math.max(2, rawLimit));
        const windowSec = Number.isNaN(rawWindow) ? 10 : Math.min(20, Math.max(4, rawWindow));

        els.limitInput.value = String(limit);
        els.windowInput.value = String(windowSec);

        config.limit = limit;
        config.windowMs = windowSec * 1000;

        els.btnBurst.textContent = `Rajada (${limit} req)`;
        els.tokenRateDesc.textContent = `Configuração didática: ${formatNumber(getRefillRatePerSec())} token/s (em produção, B e R são independentes).`;
    }

    function resetSimulation(message = "Simulação reiniciada.") {
        clearScheduled();
        stopAutoTraffic();
        readConfigFromInputs();
        startTime = Date.now();
        state = createInitialState();

        [els.badgeFixed, els.badgeSliding, els.badgeToken].forEach((badge) => {
            badge.textContent = "—";
            badge.className = "status-badge neutral";
        });

        renderState(startTime);
        renderLogs();
        setStatus(message);
    }

    function simulateBoundaryBurst() {
        if (boundaryRunning) return;

        resetSimulation("Preparando cenário de virada de janela...");
        boundaryRunning = true;
        els.btnBoundary.disabled = true;

        const now = Date.now();
        const remainingMs = config.windowMs - (now % config.windowMs);
        const boundaryDelay = remainingMs < 1100 ? remainingMs + config.windowMs : remainingMs;
        const count = config.limit;

        const waitSec = formatNumber(boundaryDelay / 1000, 1);
        setStatus(
            `Aguardando virada da janela (~${waitSec} s) para disparar ${count} req antes e ${count} req logo depois.`
        );

        for (let i = 0; i < count; i++) {
            const beforeDelay = Math.max(0, boundaryDelay - 650 + i * 100);
            const id = setTimeout(() => sendRequest("boundary"), beforeDelay);
            scheduledTimeouts.push(id);
        }

        for (let i = 0; i < count; i++) {
            const afterDelay = boundaryDelay + 120 + i * 100;
            const id = setTimeout(() => sendRequest("boundary"), afterDelay);
            scheduledTimeouts.push(id);
        }

        const doneId = setTimeout(() => {
            boundaryRunning = false;
            els.btnBoundary.disabled = false;
            setStatus(
                `Virada concluída! Fixed Window permitiu ${state.fixed.allowed}, Sliding Window permitiu ${state.sliding.allowed} e Token Bucket permitiu ${state.token.allowed}.`
            );
        }, boundaryDelay + 120 + count * 100 + 80);

        scheduledTimeouts.push(doneId);
    }

    els.btnSingle.addEventListener("click", () => {
        sendRequest("manual");
        setStatus("1 requisição enviada para os três algoritmos.");
    });

    els.btnBurst.addEventListener("click", () => {
        for (let i = 0; i < config.limit; i++) {
            sendRequest("burst");
        }
        setStatus(`Rajada instantânea de ${config.limit} requisições enviada.`);
    });

    els.btnBoundary.addEventListener("click", simulateBoundaryBurst);

    els.btnAuto.addEventListener("click", () => {
        if (autoIntervalId !== null) {
            stopAutoTraffic();
            setStatus("Tráfego contínuo pausado.");
            return;
        }

        sendRequest("auto");
        autoIntervalId = setInterval(() => sendRequest("auto"), 1000);
        els.btnAuto.setAttribute("aria-pressed", "true");
        els.btnAuto.textContent = "Pausar tráfego contínuo";
        setStatus("Tráfego contínuo ativo: 1 requisição por segundo.");
    });

    els.btnReset.addEventListener("click", () => resetSimulation());
    els.limitInput.addEventListener("change", () => resetSimulation("Limite atualizado e simulação reiniciada."));
    els.windowInput.addEventListener("change", () => resetSimulation("Duração da janela atualizada e simulação reiniciada."));

    readConfigFromInputs();
    state = createInitialState();
    renderState(Date.now());
    renderLogs();

    setInterval(() => {
        renderState(Date.now());
    }, 100);
})();