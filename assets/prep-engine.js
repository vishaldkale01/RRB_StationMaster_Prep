/**
 * Shared Interactive Assessment & Persistence Engine
 * Used by diagnostics, lesson quizzes, timed drills, and spaced reviews.
 */
(function (global) {
  'use strict';

  const ERROR_CATEGORIES = [
    { id: 'Calculation slip', icon: '🔢', desc: 'Method right; arithmetic/sign/decimal slipped' },
    { id: 'Rule gap', icon: '📖', desc: 'Forgot or missed a formula, table fact, or rule' },
    { id: 'Misread', icon: '👁️', desc: 'Misread numbers, units, or what was asked' },
    { id: 'Method confusion', icon: '🔀', desc: 'Picked the wrong formula or technique' },
    { id: 'Time collapse', icon: '⏱️', desc: 'Rushed or guessed under time pressure' },
  ];

  function shuffle(arr) {
    const copy = arr.slice();
    for (let i = copy.length - 1; i > 0; i -= 1) {
      const j = Math.floor(Math.random() * (i + 1));
      const tmp = copy[i];
      copy[i] = copy[j];
      copy[j] = tmp;
    }
    return copy;
  }

  function escapeHtml(str) {
    return String(str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function initPrepSession(config) {
    const root = document.getElementById(config.rootId || 'prep-app');
    if (!root) {
      throw new Error('Missing root container for prep-engine');
    }

    const total = config.questions.length;
    const passPct = config.passPct ?? 0.8;
    const gateCount = Math.ceil(total * passPct);
    const localKey = `rrb_prep_${config.mode}_${config.topicSlug}`;

    const state = {
      deck: [],
      cur: 0,
      results: [],
      t0: 0,
      elapsed: 0,
      ticker: null,
      answered: false,
      lastPayload: null,
    };

    function renderIntro() {
      const grouped = {};
      config.questions.forEach((q) => {
        if (!grouped[q.tp]) grouped[q.tp] = { count: 0, bm: q.bm };
        grouped[q.tp].count += 1;
      });

      const chipsHtml = Object.keys(grouped)
        .map(
          (tp) => `
          <div class="topic-chip">
            <span class="count">${grouped[tp].count}</span>
            <strong>${escapeHtml(tp)}</strong><br>
            <small style="color:var(--text-muted)">Target: ≤ ${grouped[tp].bm} s each</small>
          </div>`
        )
        .join('');

      root.innerHTML = `
        <div class="prep-screen">
          <div class="prep-hero">
            <span class="lesson-tag" style="background:rgba(255,255,255,.15);color:#fff">${escapeHtml(config.mode.toUpperCase())}</span>
            <h1>${escapeHtml(config.title)}</h1>
            <p class="subtitle">${escapeHtml(config.subtitle)}</p>
          </div>
          <div class="prep-card">
            <p>${config.instructionsHtml || 'Answer from memory without notes or calculator. Each strand uses its own time benchmark.'}</p>
            <div class="topic-grid">${chipsHtml}</div>
            <div class="callout warning" style="margin:1rem 0 1.25rem">
              <div class="callout-title">Benchmark &amp; Passing Standard</div>
              <p style="margin:0">Target accuracy: <strong>${gateCount}/${total} (${Math.round(passPct * 100)}%)</strong> within topic benchmarks. On any wrong answer or timeout, record <em>why</em> it happened so your error pattern reflects actual reasoning.</p>
            </div>
            <button id="prep-start-btn" class="btn-primary full">Start ${escapeHtml(config.mode)} (${total} Q) →</button>
          </div>
          <p style="text-align:center;font-size:.8rem;color:var(--text-muted)">
            Options and question order randomize on every attempt.
          </p>
        </div>
      `;

      document.getElementById('prep-start-btn').onclick = startRun;
    }

    function startRun() {
      state.deck = shuffle(config.questions).map((q) => ({
        ...q,
        opts: shuffle(q.opts),
      }));
      state.cur = 0;
      state.results = [];
      renderQuestion();
    }

    function renderQuestion() {
      const q = state.deck[state.cur];
      const hardLimit = q.timeout || Math.max(q.bm * 3, 20);
      state.answered = false;

      root.innerHTML = `
        <div class="prep-screen">
          <div class="prep-meta">
            <span>Question ${state.cur + 1} / ${total}</span>
            <span class="type-badge">${escapeHtml(q.tp)} · target ≤ ${q.bm} s</span>
          </div>
          <div class="progress-track">
            <div class="progress-fill" style="width:${(state.cur / total) * 100}%"></div>
          </div>
          <div class="timer-wrap">
            <div class="timer-label">
              <span>Elapsed: <strong id="prep-timer-txt">0.0 s</strong></span>
              <span>Target: ${q.bm} s (auto-close ${hardLimit} s)</span>
            </div>
            <div class="timer-track">
              <div id="prep-timer-fill" class="timer-fill" style="width:100%"></div>
            </div>
          </div>
          <div class="prep-card">
            <div class="prep-question">${escapeHtml(q.q)}</div>
            <div id="prep-opts" class="prep-options"></div>
          </div>
        </div>
      `;

      const optsWrap = document.getElementById('prep-opts');
      q.opts.forEach((opt) => {
        const btn = document.createElement('button');
        btn.className = 'prep-opt-btn';
        btn.textContent = opt;
        btn.onclick = () => selectOption(opt, btn);
        optsWrap.appendChild(btn);
      });

      startTimer(q.bm, hardLimit);
    }

    function startTimer(bm, hardLimit) {
      clearInterval(state.ticker);
      state.t0 = Date.now();
      state.elapsed = 0;
      const fill = document.getElementById('prep-timer-fill');
      const txt = document.getElementById('prep-timer-txt');

      state.ticker = setInterval(() => {
        state.elapsed = (Date.now() - state.t0) / 1000;
        const pct = Math.min((state.elapsed / bm) * 100, 100);
        const left = Math.max(0, 100 - pct);
        if (fill) {
          fill.style.width = `${left}%`;
          if (state.elapsed > bm) fill.className = 'timer-fill danger';
          else if (pct >= 70) fill.className = 'timer-fill warn';
          else fill.className = 'timer-fill';
        }
        if (txt) txt.textContent = `${state.elapsed.toFixed(1)} s`;

        if (state.elapsed >= hardLimit && !state.answered) {
          clearInterval(state.ticker);
          handleTimeout();
        }
      }, 80);
    }

    function stopTimer() {
      clearInterval(state.ticker);
      state.elapsed = (Date.now() - state.t0) / 1000;
    }

    function selectOption(chosen, btn) {
      if (state.answered) return;
      state.answered = true;
      stopTimer();

      const q = state.deck[state.cur];
      const ok = chosen === q.ans;

      document.querySelectorAll('.prep-opt-btn').forEach((b) => {
        b.disabled = true;
        if (b.textContent === q.ans) b.classList.add('correct');
      });
      if (!ok) btn.classList.add('wrong-pick');

      state.results.push({
        id: q.id,
        tp: q.tp,
        q: q.q,
        bm: q.bm,
        chosen,
        ans: q.ans,
        ok,
        t: Number(state.elapsed.toFixed(2)),
        cat: null,
        reasonNote: '',
      });

      setTimeout(() => renderFeedback(ok, q, false), 260);
    }

    function handleTimeout() {
      if (state.answered) return;
      state.answered = true;
      const q = state.deck[state.cur];
      state.results.push({
        id: q.id,
        tp: q.tp,
        q: q.q,
        bm: q.bm,
        chosen: '(timeout)',
        ans: q.ans,
        ok: false,
        t: Number(state.elapsed.toFixed(2)),
        cat: null,
        reasonNote: '',
      });
      renderFeedback(false, q, true);
    }

    function renderFeedback(ok, q, timedOut) {
      const withinBM = state.elapsed <= q.bm;
      const diff = (state.elapsed - q.bm).toFixed(1);
      const speedText = `${state.elapsed.toFixed(1)} s vs ${q.bm} s target ` +
        (withinBM ? '✓ within benchmark' : `(+${diff} s over target)`);

      const bannerClass = ok ? 'ok' : 'err';
      const icon = ok ? '✅' : timedOut ? '⏱️' : '❌';
      const title = ok
        ? 'Correct'
        : timedOut
        ? `Timed out — correct answer: ${q.ans}`
        : `Incorrect — correct answer: ${q.ans}`;

      const chipsHtml = !ok
        ? ERROR_CATEGORIES.map(
            (c) => `
            <button class="error-chip" type="button" data-cat="${escapeHtml(c.id)}">
              <strong>${c.icon} ${escapeHtml(c.id)}</strong>
              <small>${escapeHtml(c.desc)}</small>
            </button>`
          ).join('')
        : '';

      const reasonBlock = !ok
        ? `
          <div style="margin-top:.5rem">
            <p style="font-weight:600;margin-bottom:.35rem">What actually happened? (Required to classify from your reasoning)</p>
            <div class="error-chips" id="prep-err-chips">${chipsHtml}</div>
            <input id="prep-reason-note" class="reason-input" type="text"
              placeholder="Optional 1-line note on your thought process (e.g., 'thought 91 was prime' or 'forgot decimal point')">
          </div>`
        : '';

      root.innerHTML = `
        <div class="prep-screen">
          <div class="fb-banner ${bannerClass}">
            <div class="fb-icon">${icon}</div>
            <div>
              <div class="fb-title">${escapeHtml(title)}</div>
              <div class="fb-sub">${escapeHtml(speedText)}</div>
            </div>
          </div>
          <div class="prep-card">
            <div style="font-size:.78rem;font-weight:700;color:var(--text-muted);letter-spacing:.04em;margin-bottom:.35rem">VERIFIED METHOD</div>
            <div class="method-box">${escapeHtml(q.m)}</div>
            ${reasonBlock}
            <button id="prep-next-btn" class="btn-primary full" ${ok ? '' : 'disabled'}>
              ${state.cur + 1 >= total ? 'Finish &amp; Save Results →' : 'Next Question →'}
            </button>
          </div>
        </div>
      `;

      const nextBtn = document.getElementById('prep-next-btn');
      if (!ok) {
        const chips = document.querySelectorAll('#prep-err-chips .error-chip');
        chips.forEach((chip) => {
          chip.onclick = () => {
            chips.forEach((c) => c.classList.remove('selected'));
            chip.classList.add('selected');
            state.results[state.results.length - 1].cat = chip.dataset.cat;
            nextBtn.disabled = false;
          };
        });
      }

      nextBtn.onclick = () => {
        if (!ok) {
          const noteEl = document.getElementById('prep-reason-note');
          if (noteEl) {
            state.results[state.results.length - 1].reasonNote = noteEl.value.trim();
          }
        }
        state.cur += 1;
        if (state.cur >= total) {
          renderResults();
        } else {
          renderQuestion();
        }
      };
    }

    function buildSummaryPayload() {
      const score = state.results.filter((r) => r.ok).length;
      const pct = total ? Math.round((score / total) * 100) : 0;
      const avgTime = total
        ? Number((state.results.reduce((s, r) => s + r.t, 0) / total).toFixed(2))
        : 0;
      const overBmCount = state.results.filter((r) => r.t > r.bm).length;
      const date = new Date().toISOString().slice(0, 10);
      const passedAccuracy = score >= gateCount;
      const passedSpeed = overBmCount <= Math.floor(total * 0.25);
      const gatePassed = passedAccuracy && passedSpeed;

      const byTopic = {};
      state.results.forEach((r) => {
        if (!byTopic[r.tp]) byTopic[r.tp] = { correct: 0, total: 0, sumT: 0, bm: r.bm };
        byTopic[r.tp].total += 1;
        if (r.ok) byTopic[r.tp].correct += 1;
        byTopic[r.tp].sumT += r.t;
      });

      const topicBreakdown = Object.keys(byTopic).map((tp) => {
        const d = byTopic[tp];
        return {
          topic: tp,
          correct: d.correct,
          total: d.total,
          avgSec: Number((d.sumT / d.total).toFixed(1)),
          benchmarkSec: d.bm,
        };
      });

      const weakTopics = topicBreakdown
        .filter((t) => t.correct / t.total < passPct || t.avgSec > t.benchmarkSec * 1.35)
        .map((t) => t.topic);

      const errorCounts = {};
      const wrongItems = state.results.filter((r) => !r.ok);
      wrongItems.forEach((r) => {
        const cat = r.cat || 'Unclassified';
        errorCounts[cat] = (errorCounts[cat] || 0) + 1;
      });

      let recommendation = '';
      if (gatePassed) {
        recommendation = config.nextStepPass ||
          `Immediate proficiency met (${score}/${total}). Advance to next ZPD topic and schedule +1 day independent check.`;
      } else {
        const focus = weakTopics.length ? weakTopics.join(', ') : 'missed items';
        recommendation = config.nextStepFail ||
          `Flag weak strands (${focus}) in-remediation; run targeted micro-drill alongside independent new topics.`;
      }

      const payload = {
        schemaVersion: 1,
        date,
        timestamp: new Date().toISOString(),
        mode: config.mode,
        topicSlug: config.topicSlug,
        title: config.title,
        score,
        total,
        accuracyPct: pct,
        gateThreshold: gateCount,
        proficiencyMet: gatePassed,
        passedAccuracy,
        passedSpeed,
        avgTimeSec: avgTime,
        overBenchmarkCount: overBmCount,
        topicBreakdown,
        weakTopics,
        errorCounts,
        errors: wrongItems.map((r) => ({
          id: r.id,
          topic: r.tp,
          question: r.q,
          chosen: r.chosen,
          correctAnswer: r.ans,
          timeSec: r.t,
          benchmarkSec: r.bm,
          category: r.cat || 'Unclassified',
          reasoning: r.reasonNote || '',
        })),
        mastery: {
          proficiency: gatePassed ? 'MET' : 'NOT MET',
          independence: config.mode === 'assess' && gatePassed ? 'MET' : 'Not yet assessed (requires separate cold session + explanation)',
          retention: 'Pending spaced review (+1, +3, +7, +14 days)',
        },
        recommendation,
        scheduleReview: gatePassed && (config.mode === 'assess' || config.mode === 'drill'),
      };

      payload.markdownReport = formatMarkdownReport(payload);
      return payload;
    }

    function formatMarkdownReport(p) {
      const lines = [
        `# ${p.mode.toUpperCase()}: ${p.title}`,
        ``,
        `Date: ${p.date}`,
        `Score: ${p.score}/${p.total} (${p.accuracyPct}%) — Proficiency: ${p.proficiencyMet ? 'MET' : 'NOT MET'} (Accuracy ${p.passedAccuracy ? 'PASS' : 'FAIL'}, Speed ${p.passedSpeed ? 'PASS' : 'SLOW'})`,
        `Time profile: avg ${p.avgTimeSec}s; ${p.overBenchmarkCount}/${p.total} items over topic benchmark`,
        ``,
        `## Topic Breakdown`,
        `| Topic | Score | Avg Time | Target |`,
        `|:---|:---:|:---:|:---:|`,
      ];
      p.topicBreakdown.forEach((t) => {
        lines.push(`| ${t.topic} | ${t.correct}/${t.total} | ${t.avgSec} s | ${t.benchmarkSec} s |`);
      });

      lines.push(``, `## Error Breakdown (Learner Reasoning)`);
      if (!p.errors.length) {
        lines.push(`- Zero errors recorded.`);
      } else {
        Object.keys(p.errorCounts).forEach((k) => {
          lines.push(`- ${p.errorCounts[k]} × ${k}`);
        });
        lines.push(``);
        p.errors.forEach((e) => {
          const note = e.reasoning ? ` — Note: "${e.reasoning}"` : '';
          lines.push(`- [${e.topic}] \`${e.question}\` | Picked \`${e.chosen}\`, Ans \`${e.correctAnswer}\` (${e.timeSec}s/${e.benchmarkSec}s) → **${e.category}**${note}`);
        });
      }

      lines.push(
        ``,
        `## Mastery Status`,
        `- **Immediate Proficiency**: ${p.mastery.proficiency}`,
        `- **Independent Mastery**: ${p.mastery.independence}`,
        `- **Long-Term Retention**: ${p.mastery.retention}`,
        ``,
        `## Recommended Next Step`,
        p.recommendation,
        ``
      );
      return lines.join('\n');
    }

    async function persistResult(payload) {
      try {
        localStorage.setItem(localKey, JSON.stringify(payload));
      } catch (_) {}

      const statusEl = document.getElementById('prep-save-status');
      if (window.location.protocol === 'http:' || window.location.protocol === 'https:') {
        try {
          const res = await fetch('/api/save-result', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(payload),
          });
          if (res.ok) {
            const data = await res.json();
            if (statusEl) {
              statusEl.className = 'save-banner saved';
              statusEl.innerHTML = `<strong>✓ Auto-saved persistently</strong><br>` +
                `Learning record: <code>${escapeHtml(data.recordPath)}</code><br>` +
                `Raw JSON: <code>${escapeHtml(data.jsonPath)}</code> · Progress log updated.`;
            }
            return;
          }
        } catch (_) {}
      }

      if (statusEl) {
        statusEl.className = 'save-banner fallback';
        statusEl.innerHTML = `<strong>Local server not running — use Download JSON or Copy Report below</strong><br>` +
          `Saved to browser localStorage backup. To auto-save directly to disk next time, launch via <code>python scripts/prep_server.py</code>.`;
      }
    }

    function renderResults() {
      const p = buildSummaryPayload();
      state.lastPayload = p;

      const topicRows = p.topicBreakdown
        .map((t) => {
          const okTime = t.avgSec <= t.benchmarkSec;
          const status = t.correct === t.total ? '✅' : t.correct / t.total >= passPct ? '⚠️' : '❌';
          return `
            <tr>
              <td>${escapeHtml(t.topic)}</td>
              <td><strong>${t.correct}/${t.total}</strong> ${status}</td>
              <td style="color:${okTime ? 'var(--success)' : 'var(--danger)'}">${t.avgSec} s</td>
              <td>${t.benchmarkSec} s</td>
            </tr>`;
        })
        .join('');

      const errRows = !p.errors.length
        ? `<p style="color:var(--success);font-weight:600;margin:0">No errors — clean sweep.</p>`
        : Object.keys(p.errorCounts)
            .map(
              (cat) => `
              <div class="stat-row">
                <span>${escapeHtml(cat)}</span>
                <strong>${p.errorCounts[cat]} ×</strong>
              </div>`
            )
            .join('') +
          `<ul style="margin-top:.75rem;margin-bottom:0;font-size:.86rem">` +
          p.errors
            .map(
              (e) =>
                `<li><strong>${escapeHtml(e.topic)}</strong> (${escapeHtml(e.question)}): <em>${escapeHtml(e.category)}</em>` +
                (e.reasoning ? ` — "${escapeHtml(e.reasoning)}"` : '') +
                `</li>`
            )
            .join('') +
          `</ul>`;

      root.innerHTML = `
        <div class="prep-screen">
          <div class="prep-card" style="text-align:center">
            <div style="font-size:.82rem;text-transform:uppercase;letter-spacing:.06em;color:var(--text-muted)">${escapeHtml(p.title)}</div>
            <div style="margin:.5rem 0">
              <span class="score-big">${p.score}</span><span class="score-denom">/${p.total}</span>
            </div>
            <div class="gate-badge ${p.proficiencyMet ? 'gate-pass' : 'gate-fail'}">
              ${p.proficiencyMet ? '✓ Proficiency Benchmark Met' : '✗ Needs Remediation / Speed Drill'}
            </div>
            <p style="font-size:.84rem;color:var(--text-muted);margin:.6rem 0 0">
              Accuracy: ${p.accuracyPct}% (target ≥ ${Math.round(passPct * 100)}%) · Avg time: ${p.avgTimeSec}s · Over benchmark: ${p.overBenchmarkCount}/${p.total}
            </p>
          </div>

          <div id="prep-save-status" class="save-banner">Saving result…</div>

          <div class="prep-card">
            <h3 style="margin-top:0">By Topic &amp; Benchmark</h3>
            <table class="res-table">
              <thead><tr><th>Topic</th><th>Accuracy</th><th>Avg Time</th><th>Target</th></tr></thead>
              <tbody>${topicRows}</tbody>
            </table>
          </div>

          <div class="prep-card">
            <h3 style="margin-top:0">Error Analysis (From Your Reasoning)</h3>
            ${errRows}
          </div>

          <div class="prep-card">
            <h3 style="margin-top:0">Mastery Separation Status</h3>
            <div class="stat-row"><span>1. Immediate Proficiency</span><strong>${escapeHtml(p.mastery.proficiency)}</strong></div>
            <div class="stat-row"><span>2. Independent Mastery</span><strong>${escapeHtml(p.mastery.independence)}</strong></div>
            <div class="stat-row"><span>3. Long-Term Retention</span><strong>${escapeHtml(p.mastery.retention)}</strong></div>
          </div>

          <div class="callout warning">
            <div class="callout-title">Recommended Next Step</div>
            <p style="margin:0">${escapeHtml(p.recommendation)}</p>
          </div>

          <div class="prep-card">
            <h3 style="margin-top:0">Persistent Record Export</h3>
            <textarea id="prep-lr-text" class="lr-textarea" readonly>${escapeHtml(p.markdownReport)}</textarea>
            <div class="action-row">
              <button id="prep-download-json" class="btn-primary" type="button">Download Result (.json)</button>
              <button id="prep-copy-md" class="btn-secondary" type="button">Copy Report for Coach</button>
              <button id="prep-retry" class="btn-secondary" type="button">Retake (New Order)</button>
            </div>
          </div>
        </div>
      `;

      document.getElementById('prep-download-json').onclick = () => {
        const blob = new Blob([JSON.stringify(p, null, 2)], { type: 'application/json' });
        const a = document.createElement('a');
        a.href = URL.createObjectURL(blob);
        a.download = `${p.date}-${p.mode}-${p.topicSlug}.json`;
        a.click();
        URL.revokeObjectURL(a.href);
      };

      document.getElementById('prep-copy-md').onclick = async () => {
        const ta = document.getElementById('prep-lr-text');
        const btn = document.getElementById('prep-copy-md');
        ta.select();
        try {
          if (navigator.clipboard) await navigator.clipboard.writeText(ta.value);
          else document.execCommand('copy');
          btn.textContent = '✓ Copied';
          setTimeout(() => { btn.textContent = 'Copy Report for Coach'; }, 2000);
        } catch (_) {}
      };

      document.getElementById('prep-retry').onclick = startRun;

      persistResult(p);
    }

    renderIntro();
  }

  global.RRBPrepEngine = {
    init: initPrepSession,
    ERROR_CATEGORIES,
  };
}(window));
