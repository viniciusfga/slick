// ─────────────────────────────────────────────────────────────────────────────
// reportPdf.ts — Exportação limpa em PDF (A4) do Relatório Final do Quiz
// ─────────────────────────────────────────────────────────────────────────────

import type { QuizFinalReport } from '../types/lobby';

function esc(value: string | number): string {
  return String(value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function fmtSec(ms: number | null): string {
  if (ms === null || !Number.isFinite(ms)) return '—';
  return `${(ms / 1000).toFixed(1)}s`;
}

export function exportQuizReportPdf(report: QuizFinalReport, className?: string): boolean {
  const popup = window.open('', '_blank', 'width=960,height=780');
  if (!popup) {
    alert('Permita pop-ups para gerar o PDF do relatório.');
    return false;
  }

  const finishedDate = new Date(report.finishedAt).toLocaleString('pt-BR');

  const questionRowsHtml = report.questionReports
    .map((q) => {
      const mostChosen = [...q.optionBreakdown].sort((a, b) => b.count - a.count)[0];
      const optionsHtml = q.optionBreakdown
        .map(
          (o) => `
          <div class="opt-row">
            <span class="opt-name">${o.isCorrect ? '✓ ' : ''}${esc(o.text)}</span>
            <div class="opt-bar-wrap">
              <div class="opt-bar ${o.isCorrect ? 'ok' : 'neutral'}" style="width:${Math.max(4, o.percentage)}%"></div>
            </div>
            <span class="opt-val">${o.count} (${o.percentage}%)</span>
          </div>`
        )
        .join('');

      return `
        <div class="q-card">
          <div class="q-head">
            <div>
              <strong>Pergunta ${q.questionIndex + 1}:</strong> ${esc(q.prompt)}
            </div>
            <span class="badge ${q.accuracyPct >= 70 ? 'ok' : q.accuracyPct >= 40 ? 'warn' : 'bad'}">
              ${q.accuracyPct}% de acerto
            </span>
          </div>
          <div class="q-meta">
            <span><strong>Correta:</strong> ${esc(q.correctOptionTexts.join(', '))}</span>
            <span><strong>Acertos:</strong> ${q.correctCount}</span>
            <span><strong>Erros/Sem resp.:</strong> ${q.wrongCount + q.unansweredCount}</span>
            <span><strong>Tempo médio:</strong> ${fmtSec(q.averageResponseTimeMs)}</span>
            <span><strong>Mais escolhida:</strong> ${mostChosen && mostChosen.count > 0 ? esc(`${mostChosen.text} (${mostChosen.count})`) : '—'}</span>
          </div>
          <div class="opt-list">${optionsHtml}</div>
        </div>
      `;
    })
    .join('');

  const standingsHtml = report.standings
    .map(
      (p) => `
      <tr>
        <td><strong>${p.rank}º</strong></td>
        <td>${esc(p.nickname)}</td>
        <td><strong>${p.score.toLocaleString('pt-BR')}</strong></td>
        <td>${p.correctCount}/${report.totalQuestions}</td>
        <td>${p.bestStreak >= 2 ? `${p.bestStreak} seguidos` : '—'}</td>
        <td>${fmtSec(p.averageResponseTimeMs)}</td>
      </tr>
    `
    )
    .join('');

  const html = `<!doctype html>
<html lang="pt-BR">
<head>
  <meta charset="UTF-8" />
  <title>Relatório — ${esc(report.quizTitle)}</title>
  <style>
    @page { size: A4; margin: 14mm; }
    * { box-sizing: border-box; -webkit-print-color-adjust: exact !important; print-color-adjust: exact !important; }
    body { font-family: 'Segoe UI', Arial, sans-serif; color: #1f1235; margin: 0; padding: 20px; background: #fff; }
    .header { background: #46178f; color: #fff; padding: 18px 22px; border-radius: 14px; display: flex; justify-content: space-between; align-items: center; margin-bottom: 18px; }
    .header h1 { margin: 0; font-size: 22px; }
    .header p { margin: 4px 0 0; font-size: 12px; opacity: 0.85; }
    .kpis { display: grid; grid-template-columns: repeat(4, 1fr); gap: 10px; margin-bottom: 18px; }
    .kpi { border: 1px solid #e5e7eb; border-radius: 10px; padding: 10px 12px; background: #fafafa; }
    .kpi .label { font-size: 10px; text-transform: uppercase; font-weight: 700; color: #6b7280; }
    .kpi .value { font-size: 18px; font-weight: 800; margin-top: 4px; color: #2b0a5e; }
    .kpi .sub { font-size: 11px; color: #4b5563; margin-top: 2px; }
    h2 { font-size: 15px; color: #46178f; border-bottom: 2px solid #ede9fe; padding-bottom: 4px; margin: 18px 0 10px; }
    .ratio-bar { height: 18px; border-radius: 9px; overflow: hidden; display: flex; background: #fee2e2; margin-bottom: 14px; }
    .ratio-ok { background: #16a34a; color: #fff; font-size: 11px; font-weight: 700; display: flex; align-items: center; justify-content: center; }
    .ratio-err { background: #e11d48; color: #fff; font-size: 11px; font-weight: 700; display: flex; align-items: center; justify-content: center; }
    table { width: 100%; border-collapse: collapse; font-size: 12px; margin-bottom: 16px; }
    th, td { border: 1px solid #e5e7eb; padding: 7px 10px; text-align: left; }
    th { background: #f3e8ff; color: #46178f; font-weight: 800; }
    .q-card { border: 1px solid #e5e7eb; border-radius: 10px; padding: 12px; margin-bottom: 10px; page-break-inside: avoid; }
    .q-head { display: flex; justify-content: space-between; align-items: flex-start; gap: 8px; font-size: 13px; margin-bottom: 6px; }
    .q-meta { display: flex; flex-wrap: wrap; gap: 12px; font-size: 11px; color: #4b5563; margin-bottom: 8px; }
    .badge { padding: 3px 8px; border-radius: 999px; font-size: 11px; font-weight: 700; white-space: nowrap; }
    .badge.ok { background: #dcfce7; color: #166534; }
    .badge.warn { background: #fef3c7; color: #92400e; }
    .badge.bad { background: #ffe4e6; color: #9f1239; }
    .opt-row { display: grid; grid-template-columns: 160px 1fr 74px; gap: 8px; align-items: center; font-size: 11px; margin-top: 4px; }
    .opt-name { font-weight: 600; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
    .opt-bar-wrap { background: #f3f4f6; height: 10px; border-radius: 5px; overflow: hidden; }
    .opt-bar { height: 100%; border-radius: 5px; }
    .opt-bar.ok { background: #16a34a; }
    .opt-bar.neutral { background: #6366f1; }
    .opt-val { text-align: right; font-weight: 700; }
    .footer { margin-top: 20px; font-size: 11px; color: #6b7280; text-align: center; }
  </style>
</head>
<body>
  <div class="header">
    <div>
      <h1>${esc(report.quizTitle)}</h1>
      <p>${className ? `Turma: ${esc(className)} • ` : ''}Categoria: ${esc(report.quizCategory)} • Finalizado em ${esc(finishedDate)}</p>
    </div>
    <div style="text-align:right;font-size:12px;font-weight:700;">
      PIN ${esc(report.pin)}<br/>${report.totalQuestions} pergunta(s)
    </div>
  </div>

  <div class="kpis">
    <div class="kpi"><div class="label">Participantes</div><div class="value">${report.totalParticipants}</div></div>
    <div class="kpi"><div class="label">Taxa de Acertos</div><div class="value" style="color:#15803d">${report.accuracyRate}%</div><div class="sub">${report.totalCorrectAnswers} acertos</div></div>
    <div class="kpi"><div class="label">Taxa de Erros</div><div class="value" style="color:#be123c">${report.errorRate}%</div><div class="sub">${report.totalWrongAnswers} erros/sem resp.</div></div>
    <div class="kpi"><div class="label">Aproveitamento</div><div class="value">${esc(report.performanceLabel)}</div><div class="sub">${report.overallPerformancePct}% geral</div></div>
    <div class="kpi"><div class="label">Média de Pontuação</div><div class="value">${report.averageScore.toLocaleString('pt-BR')}</div><div class="sub">pontos por aluno</div></div>
    <div class="kpi"><div class="label">Melhor Desempenho</div><div class="value" style="font-size:15px">${report.topPerformer ? esc(report.topPerformer.nickname) : '—'}</div><div class="sub">${report.topPerformer ? `${report.topPerformer.score.toLocaleString('pt-BR')} pts` : ''}</div></div>
    <div class="kpi" style="grid-column: span 2"><div class="label">Resposta Mais Rápida</div><div class="value" style="font-size:15px">${report.fastestResponder ? esc(report.fastestResponder.nickname) : '—'}</div><div class="sub">${report.fastestResponder ? `${fmtSec(report.fastestResponder.responseTimeMs)} na Pergunta #${report.fastestResponder.questionIndex + 1}` : 'Sem respostas'}</div></div>
  </div>

  <h2>Distribuição Geral — Acertos vs Erros</h2>
  <div class="ratio-bar">
    <div class="ratio-ok" style="width:${report.accuracyRate}%">${report.accuracyRate >= 12 ? `${report.accuracyRate}% Acertos` : ''}</div>
    <div class="ratio-err" style="width:${report.errorRate}%">${report.errorRate >= 12 ? `${report.errorRate}% Erros` : ''}</div>
  </div>

  <h2>Ranking Final dos Participantes</h2>
  <table>
    <thead>
      <tr>
        <th>Pos.</th>
        <th>Aluno</th>
        <th>Pontuação</th>
        <th>Acertos</th>
        <th>Melhor Streak</th>
        <th>Tempo Médio</th>
      </tr>
    </thead>
    <tbody>${standingsHtml}</tbody>
  </table>

  <h2>Detalhamento por Pergunta</h2>
  ${questionRowsHtml}

  <div class="footer">Gerado pelo sistema Ranking da Turma</div>
  <script>window.onload = () => { setTimeout(() => { window.print(); }, 250); };</script>
</body>
</html>`;

  popup.document.open();
  popup.document.write(html);
  popup.document.close();
  return true;
}
