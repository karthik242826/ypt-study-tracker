import {
  clipSessionToDate,
  formatCompactDuration,
  formatMonthTitle,
  pad2,
  parseDateKey,
} from './time';

function hexToRgb(hex) {
  const clean = (hex || '#3b82f6').replace('#', '');
  const full =
    clean.length === 3
      ? clean
          .split('')
          .map((c) => c + c)
          .join('')
      : clean;
  const num = parseInt(full, 16);
  return [(num >> 16) & 255, (num >> 8) & 255, num & 255];
}

/**
 * Computes complete monthly study statistics for a given (year, monthIndex).
 * Pure function — easy to preview in React and render identically to PDF.
 */
export function buildMonthlyReportData({
  year,
  monthIndex,
  subjects,
  sessions,
  activeTimer,
  now = Date.now(),
  dailyGoalMinutes = 480,
}) {
  const totalDaysInMonth = new Date(year, monthIndex + 1, 0).getDate();
  const dailyGoalMs = Math.max(0, dailyGoalMinutes) * 60000;
  const monthTitle = formatMonthTitle(year, monthIndex);
  const monthKey = `${year}-${pad2(monthIndex + 1)}`;

  const subjectMap = {};
  const subjectTotals = {};
  const subjectSessionCounts = {};
  for (const s of subjects) {
    subjectMap[s.id] = s;
    subjectTotals[s.id] = 0;
    subjectSessionCounts[s.id] = 0;
  }

  let totalMs = 0;
  let totalSessions = 0;
  let activeDays = 0;
  let goalHitDays = 0;
  let bestDay = null;
  let currentStreak = 0;
  let longestStreak = 0;

  const dailyRows = [];

  for (let day = 1; day <= totalDaysInMonth; day++) {
    const dateKey = `${monthKey}-${pad2(day)}`;
    const dateObj = parseDateKey(dateKey);
    const weekday = dateObj.toLocaleDateString('en-IN', { weekday: 'short' });
    const perSubj = {};
    let dayMs = 0;
    let daySessionCount = 0;
    const notes = [];

    for (const sess of sessions) {
      const clip = clipSessionToDate(sess.startTime, sess.endTime, dateKey);
      if (clip && clip.durationMs > 0) {
        dayMs += clip.durationMs;
        daySessionCount++;
        perSubj[sess.subjectId] = (perSubj[sess.subjectId] || 0) + clip.durationMs;
        subjectTotals[sess.subjectId] = (subjectTotals[sess.subjectId] || 0) + clip.durationMs;
        subjectSessionCounts[sess.subjectId] = (subjectSessionCounts[sess.subjectId] || 0) + 1;
        if (sess.note && notes.length < 2) notes.push(sess.note);
      }
    }

    if (activeTimer) {
      const liveClip = clipSessionToDate(activeTimer.activeStartTime, now, dateKey);
      if (liveClip && liveClip.durationMs > 0) {
        dayMs += liveClip.durationMs;
        daySessionCount++;
        perSubj[activeTimer.subjectId] = (perSubj[activeTimer.subjectId] || 0) + liveClip.durationMs;
        subjectTotals[activeTimer.subjectId] =
          (subjectTotals[activeTimer.subjectId] || 0) + liveClip.durationMs;
        subjectSessionCounts[activeTimer.subjectId] =
          (subjectSessionCounts[activeTimer.subjectId] || 0) + 1;
      }
    }

    totalMs += dayMs;
    totalSessions += daySessionCount;

    if (dayMs > 0) {
      activeDays++;
      currentStreak++;
      if (currentStreak > longestStreak) longestStreak = currentStreak;
      if (!bestDay || dayMs > bestDay.ms) {
        bestDay = { dateKey, day, weekday, ms: dayMs };
      }
    } else {
      currentStreak = 0;
    }

    const goalStatus =
      dayMs <= 0
        ? 'Rest'
        : dailyGoalMs > 0 && dayMs >= dailyGoalMs
        ? 'Goal Hit'
        : 'Partial';
    if (goalStatus === 'Goal Hit') goalHitDays++;

    const topSubjects = Object.entries(perSubj)
      .filter(([, ms]) => ms > 0)
      .sort((a, b) => b[1] - a[1])
      .map(([sid, ms]) => ({
        id: sid,
        shortName: subjectMap[sid]?.shortName || 'Study',
        color: subjectMap[sid]?.color || '#3b82f6',
        ms,
      }));

    dailyRows.push({
      day,
      dateKey,
      weekday,
      ms: dayMs,
      hours: dayMs / 3600000,
      sessionCount: daySessionCount,
      goalStatus,
      subjectsSummary: topSubjects
        .map((t) => `${t.shortName} (${formatCompactDuration(t.ms)})`)
        .join(', '),
      topSubjects,
      notes,
    });
  }

  const subjectRows = subjects
    .map((s) => {
      const ms = subjectTotals[s.id] || 0;
      const pct = totalMs > 0 ? Math.round((ms / totalMs) * 100) : 0;
      return {
        id: s.id,
        name: s.name,
        shortName: s.shortName,
        color: s.color,
        ms,
        hours: Number((ms / 3600000).toFixed(2)),
        pct,
        sessionCount: subjectSessionCounts[s.id] || 0,
        targetMinutesPerDay: s.targetMinutesPerDay || 0,
      };
    })
    .sort((a, b) => b.ms - a.ms);

  // Weekly buckets inside the month (days 1–7, 8–14, 15–21, 22–28, 29–end)
  const weeklyRows = [];
  for (let start = 1; start <= totalDaysInMonth; start += 7) {
    const end = Math.min(totalDaysInMonth, start + 6);
    const slice = dailyRows.slice(start - 1, end);
    const weekMs = slice.reduce((sum, r) => sum + r.ms, 0);
    const weekActive = slice.filter((r) => r.ms > 0).length;
    const weekGoalHits = slice.filter((r) => r.goalStatus === 'Goal Hit').length;
    weeklyRows.push({
      label: `${pad2(start)}–${pad2(end)} ${monthTitle.split(' ')[0].slice(0, 3)}`,
      days: slice.length,
      ms: weekMs,
      hours: Number((weekMs / 3600000).toFixed(2)),
      activeDays: weekActive,
      goalHits: weekGoalHits,
    });
  }

  const avgPerActiveDayMs = activeDays > 0 ? totalMs / activeDays : 0;
  const avgPerCalendarDayMs = totalDaysInMonth > 0 ? totalMs / totalDaysInMonth : 0;
  const goalHitRate = activeDays > 0 ? Math.round((goalHitDays / activeDays) * 100) : 0;
  const maxDailyMs = Math.max(dailyGoalMs || 0, ...dailyRows.map((d) => d.ms), 3600000);

  return {
    year,
    monthIndex,
    monthKey,
    monthTitle,
    totalDaysInMonth,
    dailyGoalMs,
    dailyGoalMinutes,
    totalMs,
    totalHours: Number((totalMs / 3600000).toFixed(2)),
    totalSessions,
    activeDays,
    goalHitDays,
    goalHitRate,
    avgPerActiveDayMs,
    avgPerCalendarDayMs,
    longestStreak,
    bestDay,
    subjectRows,
    weeklyRows,
    dailyRows,
    maxDailyMs,
    generatedAt: new Date().toISOString(),
  };
}

/**
 * Generates and downloads a crisp vector PDF report using jsPDF + jspdf-autotable.
 * Dynamically imports jsPDF so the initial app bundle stays lightweight.
 */
export async function downloadMonthlyReportPdf(report) {
  const [{ jsPDF }, autoTableMod] = await Promise.all([
    import('jspdf'),
    import('jspdf-autotable'),
  ]);
  const autoTable = autoTableMod.default || autoTableMod;

  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
  const pageW = doc.internal.pageSize.getWidth();
  const pageH = doc.internal.pageSize.getHeight();
  const margin = 14;
  const contentW = pageW - margin * 2;

  // --- Header Banner ---
  doc.setFillColor(12, 16, 28);
  doc.rect(0, 0, pageW, 38, 'F');
  doc.setFillColor(59, 130, 246);
  doc.rect(0, 36.5, pageW, 1.5, 'F');

  doc.setTextColor(148, 163, 184);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8.5);
  doc.text('YPT BANKING & IT OFFICER STUDY TRACKER', margin, 12);

  doc.setTextColor(255, 255, 255);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(19);
  doc.text(`Monthly Study Report — ${report.monthTitle}`, margin, 22);

  doc.setTextColor(203, 213, 225);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9);
  const genDate = new Date(report.generatedAt).toLocaleString('en-IN', {
    dateStyle: 'medium',
    timeStyle: 'short',
  });
  doc.text(
    `Daily Goal: ${formatCompactDuration(report.dailyGoalMs)}   •   Generated: ${genDate}`,
    margin,
    30
  );

  // --- KPI Cards Grid ---
  let y = 46;
  const kpis = [
    {
      label: 'TOTAL STUDIED',
      value: formatCompactDuration(report.totalMs),
      sub: `${report.totalHours} hrs • ${report.totalSessions} sessions`,
      accent: [59, 130, 246],
    },
    {
      label: 'ACTIVE DAYS',
      value: `${report.activeDays} / ${report.totalDaysInMonth}`,
      sub: `${report.longestStreak}d best streak`,
      accent: [139, 92, 246],
    },
    {
      label: 'AVG / ACTIVE DAY',
      value: formatCompactDuration(report.avgPerActiveDayMs),
      sub: `Overall: ${formatCompactDuration(report.avgPerCalendarDayMs)}/d`,
      accent: [245, 158, 11],
    },
    {
      label: 'GOAL HIT DAYS',
      value: `${report.goalHitDays}`,
      sub: `${report.goalHitRate}% of active days`,
      accent: [16, 185, 129],
    },
  ];

  const cardGap = 3.5;
  const cardW = (contentW - cardGap * 3) / 4;
  kpis.forEach((kpi, idx) => {
    const x = margin + idx * (cardW + cardGap);
    doc.setFillColor(248, 250, 252);
    doc.setDrawColor(226, 232, 240);
    doc.roundedRect(x, y, cardW, 22, 2.5, 2.5, 'FD');

    doc.setFillColor(...kpi.accent);
    doc.rect(x, y + 3, 1.4, 16, 'F');

    doc.setTextColor(100, 116, 139);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(6.5);
    doc.text(kpi.label, x + 4, y + 6.5);

    doc.setTextColor(15, 23, 42);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(13);
    doc.text(kpi.value, x + 4, y + 13.5);

    doc.setTextColor(100, 116, 139);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(6.8);
    doc.text(kpi.sub, x + 4, y + 18.5);
  });

  y += 30;

  // --- Subject Breakdown Section ---
  doc.setTextColor(15, 23, 42);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11);
  doc.text('Subject Breakdown', margin, y);
  y += 3;

  autoTable(doc, {
    startY: y,
    margin: { left: margin, right: margin },
    head: [['Subject', 'Sessions', 'Time Studied', 'Hours', 'Share']],
    body: report.subjectRows.map((row) => [
      `  ${row.name}`,
      String(row.sessionCount),
      formatCompactDuration(row.ms),
      `${row.hours.toFixed(2)}h`,
      `${row.pct}%`,
    ]),
    styles: {
      fontSize: 8.5,
      cellPadding: 3,
      textColor: [30, 41, 59],
      lineColor: [226, 232, 240],
      lineWidth: 0.2,
    },
    headStyles: {
      fillColor: [15, 23, 42],
      textColor: [255, 255, 255],
      fontStyle: 'bold',
      fontSize: 8,
    },
    alternateRowStyles: { fillColor: [248, 250, 252] },
    columnStyles: {
      0: { cellWidth: 86 },
      1: { halign: 'center', cellWidth: 20 },
      2: { halign: 'right', cellWidth: 28, fontStyle: 'bold' },
      3: { halign: 'right', cellWidth: 22 },
      4: { halign: 'right', cellWidth: 26 },
    },
    didDrawCell: (data) => {
      if (data.section === 'body' && data.column.index === 0) {
        const subj = report.subjectRows[data.row.index];
        if (subj) {
          const [r, g, b] = hexToRgb(subj.color);
          doc.setFillColor(r, g, b);
          doc.circle(data.cell.x + 2.8, data.cell.y + data.cell.height / 2, 1.4, 'F');
        }
      }
    },
  });

  y = doc.lastAutoTable.finalY + 9;

  // --- Visual Daily Bar Chart ---
  if (y > pageH - 65) {
    doc.addPage();
    y = 18;
  }

  doc.setTextColor(15, 23, 42);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11);
  doc.text('Daily Study Hours Trend', margin, y);
  if (report.bestDay) {
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8);
    doc.setTextColor(100, 116, 139);
    doc.text(
      `Best Day: ${report.bestDay.dateKey} (${formatCompactDuration(report.bestDay.ms)})`,
      pageW - margin,
      y,
      { align: 'right' }
    );
  }
  y += 4;

  const chartH = 34;
  doc.setFillColor(248, 250, 252);
  doc.setDrawColor(226, 232, 240);
  doc.roundedRect(margin, y, contentW, chartH + 8, 2, 2, 'FD');

  const innerX = margin + 5;
  const innerW = contentW - 10;
  const innerBottom = y + chartH + 1;
  const maxMs = Math.max(report.maxDailyMs, 3600000);
  const barSlot = innerW / report.totalDaysInMonth;
  const barW = Math.max(2, barSlot - 1.4);

  // Dashed goal line
  if (report.dailyGoalMs > 0) {
    const goalY = innerBottom - Math.min(1, report.dailyGoalMs / maxMs) * (chartH - 4);
    doc.setDrawColor(16, 185, 129);
    doc.setLineDashPattern([1.5, 1.5], 0);
    doc.line(innerX, goalY, innerX + innerW, goalY);
    doc.setLineDashPattern([], 0);
    doc.setFontSize(6);
    doc.setTextColor(16, 185, 129);
    doc.text(`Goal ${formatCompactDuration(report.dailyGoalMs)}`, innerX + innerW, goalY - 1.2, {
      align: 'right',
    });
  }

  report.dailyRows.forEach((d, idx) => {
    const bx = innerX + idx * barSlot + (barSlot - barW) / 2;
    const h = d.ms > 0 ? Math.max(1.2, (d.ms / maxMs) * (chartH - 4)) : 0.6;
    if (d.goalStatus === 'Goal Hit') {
      doc.setFillColor(16, 185, 129);
    } else if (d.ms > 0) {
      doc.setFillColor(59, 130, 246);
    } else {
      doc.setFillColor(203, 213, 225);
    }
    doc.rect(bx, innerBottom - h, barW, h, 'F');

    if (d.day === 1 || d.day % 5 === 0 || d.day === report.totalDaysInMonth) {
      doc.setTextColor(100, 116, 139);
      doc.setFontSize(5.8);
      doc.text(String(d.day), bx + barW / 2, innerBottom + 4.5, { align: 'center' });
    }
  });

  y += chartH + 15;

  // --- Weekly Summary Table ---
  if (y > pageH - 48) {
    doc.addPage();
    y = 18;
  }

  doc.setTextColor(15, 23, 42);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11);
  doc.text('Weekly Summary', margin, y);
  y += 3;

  autoTable(doc, {
    startY: y,
    margin: { left: margin, right: margin },
    head: [['Week Range', 'Total Time', 'Hours', 'Active Days', 'Goal Hit Days']],
    body: report.weeklyRows.map((w) => [
      w.label,
      formatCompactDuration(w.ms),
      `${w.hours.toFixed(2)}h`,
      `${w.activeDays} / ${w.days}`,
      String(w.goalHits),
    ]),
    styles: {
      fontSize: 8.2,
      cellPadding: 2.6,
      textColor: [30, 41, 59],
      lineColor: [226, 232, 240],
      lineWidth: 0.2,
    },
    headStyles: {
      fillColor: [30, 41, 59],
      textColor: [255, 255, 255],
      fontStyle: 'bold',
      fontSize: 7.8,
    },
    alternateRowStyles: { fillColor: [248, 250, 252] },
    columnStyles: {
      1: { halign: 'right', fontStyle: 'bold' },
      2: { halign: 'right' },
      3: { halign: 'center' },
      4: { halign: 'center' },
    },
  });

  // --- Daily Log Table (starts cleanly on page 2 for tidy reading) ---
  doc.addPage();
  doc.setTextColor(15, 23, 42);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(12);
  doc.text(`Daily Study Log — ${report.monthTitle}`, margin, 16);

  autoTable(doc, {
    startY: 20,
    margin: { left: margin, right: margin, bottom: 16 },
    head: [['Date', 'Day', 'Total', 'Sessions', 'Subjects Covered', 'Status']],
    body: report.dailyRows.map((d) => [
      d.dateKey,
      d.weekday,
      d.ms > 0 ? formatCompactDuration(d.ms) : '—',
      d.sessionCount > 0 ? String(d.sessionCount) : '—',
      d.subjectsSummary || '—',
      d.goalStatus,
    ]),
    styles: {
      fontSize: 7.5,
      cellPadding: 2.3,
      textColor: [30, 41, 59],
      lineColor: [226, 232, 240],
      lineWidth: 0.18,
    },
    headStyles: {
      fillColor: [15, 23, 42],
      textColor: [255, 255, 255],
      fontStyle: 'bold',
      fontSize: 7.5,
    },
    alternateRowStyles: { fillColor: [248, 250, 252] },
    columnStyles: {
      0: { cellWidth: 22 },
      1: { cellWidth: 12 },
      2: { cellWidth: 18, halign: 'right', fontStyle: 'bold' },
      3: { cellWidth: 15, halign: 'center' },
      4: { cellWidth: 96 },
      5: { cellWidth: 19, halign: 'center' },
    },
    didParseCell: (data) => {
      if (data.section === 'body' && data.column.index === 5) {
        if (data.cell.raw === 'Goal Hit') {
          data.cell.styles.textColor = [5, 150, 105];
          data.cell.styles.fontStyle = 'bold';
        } else if (data.cell.raw === 'Partial') {
          data.cell.styles.textColor = [37, 99, 235];
        } else {
          data.cell.styles.textColor = [148, 163, 184];
        }
      }
    },
  });

  // --- Footer page numbers on every page ---
  const totalPages = doc.internal.getNumberOfPages();
  for (let i = 1; i <= totalPages; i++) {
    doc.setPage(i);
    doc.setFontSize(7.5);
    doc.setTextColor(148, 163, 184);
    doc.text(
      `YPT Banking & IT Study Tracker  •  ${report.monthTitle}`,
      margin,
      pageH - 7
    );
    doc.text(`Page ${i} of ${totalPages}`, pageW - margin, pageH - 7, { align: 'right' });
  }

  doc.save(`ypt-monthly-report-${report.monthKey}.pdf`);
}
