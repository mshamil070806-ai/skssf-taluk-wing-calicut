import PDFDocument from 'pdfkit';
import ExcelJS from 'exceljs';
import { computeLeaderboard } from './scoringService.js';
import { ActivityReport } from '../models/ActivityReport.js';
import { AuditLog } from '../models/AuditLog.js';
import { NOT_ADMIN_LEDGER_FILTER } from '../config/constants.js';

export async function generateLeaderboardPDF({ period = 'monthly', month, quarter, year }) {
  const data = await computeLeaderboard({ period, month, quarter, year });

  return new Promise((resolve, reject) => {
    const doc = new PDFDocument({ margin: 48, size: 'A4' });
    const chunks = [];
    doc.on('data', (chunk) => chunks.push(chunk));
    doc.on('end', () => resolve(Buffer.concat(chunks)));
    doc.on('error', reject);

    // Header band in civic Navy + Gold rule
    doc.rect(0, 0, doc.page.width, 96).fill('#0E2436');
    doc.rect(0, 96, doc.page.width, 4).fill('#0D9488');

    doc.fillColor('#5EEAD4').fontSize(9).font('Helvetica-Bold')
      .text('SKSSF TWALABA WING CALICUT  ·  RANK REPORT', 48, 28);
    doc.fillColor('#FFFFFF').fontSize(21).font('Helvetica-Bold')
      .text('SKSSF TWALABA WING CALICUT', 48, 44);
    doc.fillColor('#CBD5E1').fontSize(10).font('Helvetica')
      .text(`Period: ${period.toUpperCase()} (${period === 'monthly' ? data.activeMonth : period === 'quarterly' ? data.activeQuarter : 'Total Marks'})  ·  Generated ${new Date().toISOString().slice(0, 10)}`, 48, 72);

    doc.moveDown(3.5);
    doc.fillColor('#0E2436').fontSize(14).font('Helvetica-Bold').text('Committee Live Rank Board', 48, 122);
    doc.fillColor('#4B6478').fontSize(9).font('Helvetica')
      .text('Ranked automatically by highest total marks awarded by Admin', 48, 142);

    // Table header
    let y = 170;
    doc.rect(48, y, 499, 26).fill('#0E2436');
    doc.fillColor('#FFFFFF').fontSize(9).font('Helvetica-Bold');
    doc.text('Rank', 58, y + 8, { width: 40 });
    doc.text('Area Committee', 102, y + 8, { width: 175 });
    doc.text('Coordinator', 280, y + 8, { width: 105 });
    doc.text('Approved', 390, y + 8, { width: 55, align: 'right' });
    doc.text('Reach', 448, y + 8, { width: 45, align: 'right' });
    doc.text('Score', 496, y + 8, { width: 42, align: 'right' });
    y += 28;

    data.leaderboard.forEach((row, i) => {
      if (y + 30 > doc.page.height - 64) {
        doc.addPage();
        y = 48;
        doc.rect(48, y, 499, 26).fill('#0E2436');
        doc.fillColor('#FFFFFF').fontSize(9).font('Helvetica-Bold');
        doc.text('Rank', 58, y + 8, { width: 40 });
        doc.text('Area Committee', 102, y + 8, { width: 175 });
        doc.text('Coordinator', 280, y + 8, { width: 105 });
        doc.text('Approved', 390, y + 8, { width: 55, align: 'right' });
        doc.text('Reach', 448, y + 8, { width: 45, align: 'right' });
        doc.text('Score', 496, y + 8, { width: 42, align: 'right' });
        y += 28;
      }
      if (i % 2 === 1) {
        doc.rect(48, y - 2, 499, 26).fill('#ECF5F4');
      }
      doc.fillColor(row.rank === 1 ? '#0F766E' : '#0E2436').fontSize(10).font('Helvetica-Bold')
        .text(row.rank ? `#${row.rank}` : '—', 58, y + 6, { width: 40 });
      doc.fillColor('#0E2436').fontSize(9.5).font('Helvetica-Bold')
        .text(`${row.name} (${row.code})`, 102, y + 6, { width: 175 });
      doc.fillColor('#4B6478').fontSize(9).font('Helvetica')
        .text(row.coordinatorName, 280, y + 6, { width: 105 });
      doc.fillColor('#10283B').font('Helvetica')
        .text(String(row.approvedReports), 390, y + 6, { width: 55, align: 'right' });
      doc.text(String(row.totalParticipants), 448, y + 6, { width: 45, align: 'right' });
      doc.fillColor('#0E2436').font('Helvetica-Bold')
        .text(`${row.score.toFixed(1)}`, 496, y + 6, { width: 42, align: 'right' });
      y += 28;
    });

    // Criterion matrix (start on new page if running low on vertical space)
    y += 24;
    if (y + 220 > doc.page.height - 56) {
      doc.addPage();
      y = 48;
    }
    doc.fillColor('#0E2436').fontSize(13).font('Helvetica-Bold').text('100-Point Evaluation Criteria Breakdown', 48, y);
    y += 24;
    doc.rect(48, y, 499, 22).fill('#134054');
    doc.fillColor('#FFFFFF').fontSize(8.5).font('Helvetica-Bold');
    doc.text('Criterion', 56, y + 7, { width: 205 });
    doc.text('Max', 265, y + 7, { width: 35, align: 'right' });
    data.leaderboard.slice(0, 5).forEach((row, idx) => {
      doc.text(row.code, 310 + idx * 46, y + 7, { width: 42, align: 'right' });
    });
    y += 24;

    data.criteria.forEach((c, idx) => {
      if (idx % 2 === 1) doc.rect(48, y - 1, 499, 21).fill('#ECF5F4');
      doc.fillColor('#10283B').fontSize(8.5).font('Helvetica').text(c.label, 56, y + 5, { width: 205 });
      doc.fillColor('#0F766E').font('Helvetica-Bold').text(String(c.maxPoints), 265, y + 5, { width: 35, align: 'right' });
      data.leaderboard.slice(0, 5).forEach((row, rIdx) => {
        const val = row.criteriaBreakdown?.[c.key] ?? 0;
        doc.fillColor('#10283B').font('Helvetica').text(val.toFixed(1), 310 + rIdx * 46, y + 5, { width: 42, align: 'right' });
      });
      y += 21;
    });

    // Footer
    doc.fillColor('#4B6478').fontSize(8).font('Helvetica')
      .text('SKSSF TWALABA WING CALICUT · Official Rank Board & Marks Export', 48, doc.page.height - 46, {
        align: 'center',
        width: doc.page.width - 96,
      });

    doc.end();
  });
}

export async function generateLeaderboardExcel({ period = 'monthly', month, quarter, year }) {
  const data = await computeLeaderboard({ period, month, quarter, year });
  const wb = new ExcelJS.Workbook();
  wb.creator = 'SKSSF TWALABA WING CALICUT';
  wb.created = new Date();

  // Sheet 1: Rankings
  const ws = wb.addWorksheet('Leaderboard');
  ws.columns = [
    { header: 'Rank', key: 'rank', width: 8 },
    { header: 'Code', key: 'code', width: 10 },
    { header: 'Area Committee', key: 'name', width: 28 },
    { header: 'Coordinator', key: 'coordinatorName', width: 22 },
    { header: 'Approved Reports', key: 'approvedReports', width: 18 },
    { header: 'Participants', key: 'totalParticipants', width: 15 },
    { header: 'Total Marks', key: 'score', width: 14 },
    { header: 'Prev Score', key: 'previousScore', width: 14 },
    { header: 'Delta', key: 'delta', width: 10 },
  ];
  ws.getRow(1).font = { bold: true, color: { argb: 'FFFFFFFF' } };
  ws.getRow(1).fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF0E2436' } };

  for (const r of data.leaderboard) {
    ws.addRow(r);
  }

  // Sheet 2: Criterion Breakdown
  const cs = wb.addWorksheet('Criteria Breakdown');
  cs.columns = [
    { header: 'Criterion', key: 'label', width: 38 },
    { header: 'Max Points', key: 'maxPoints', width: 12 },
    ...data.leaderboard.map((r) => ({ header: r.name, key: r.code, width: 20 })),
  ];
  cs.getRow(1).font = { bold: true, color: { argb: 'FFFFFFFF' } };
  cs.getRow(1).fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF134054' } };
  for (const c of data.criteria) {
    const row = { label: c.label, maxPoints: c.maxPoints };
    for (const a of data.leaderboard) {
      row[a.code] = a.criteriaBreakdown?.[c.key] ?? 0;
    }
    cs.addRow(row);
  }

  // Sheet 3: Approved Activity Reports (excluding synthetic admin score ledgers)
  const reports = await ActivityReport.find({
    ...NOT_ADMIN_LEDGER_FILTER,
    ...(period === 'monthly'
      ? { month: data.activeMonth }
      : period === 'quarterly'
        ? { quarter: data.activeQuarter }
        : {}),
    status: 'approved',
  })
    .populate('areaId', 'name code')
    .sort({ eventDate: -1 })
    .lean();

  const rs = wb.addWorksheet('Approved Reports');
  rs.columns = [
    { header: 'Unique ID', key: 'uniqueId', width: 18 },
    { header: 'Area', key: 'area', width: 24 },
    { header: 'Title', key: 'title', width: 34 },
    { header: 'Category', key: 'categoryKey', width: 24 },
    { header: 'Event Date', key: 'eventDate', width: 14 },
    { header: 'Venue', key: 'venue', width: 22 },
    { header: 'Participants', key: 'participationCount', width: 13 },
    { header: 'Score Awarded', key: 'totalAwardedScore', width: 14 },
  ];
  rs.getRow(1).font = { bold: true, color: { argb: 'FFFFFFFF' } };
  rs.getRow(1).fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF0E2436' } };
  for (const rep of reports) {
    rs.addRow({
      uniqueId: rep.uniqueId,
      area: rep.areaId?.name || '',
      title: rep.title,
      categoryKey: rep.categoryKey,
      eventDate: rep.eventDate ? new Date(rep.eventDate).toISOString().slice(0, 10) : '',
      venue: rep.venue,
      participationCount: rep.participationCount,
      totalAwardedScore: rep.totalAwardedScore,
    });
  }

  return Buffer.from(await wb.xlsx.writeBuffer());
}

export async function generateAuditCSV() {
  const logs = await AuditLog.find({}).sort({ createdAt: -1 }).limit(1000).lean();
  const escape = (val) => {
    const raw = String(val ?? '');
    const neutralized = /^[=+\-@\t\r]/.test(raw) ? `'${raw}` : raw;
    return `"${neutralized.replace(/"/g, '""')}"`;
  };
  const lines = [
    ['Timestamp', 'Actor', 'Role', 'Action', 'Entity Type', 'Entity ID', 'Summary'].join(','),
    ...logs.map((l) =>
      [
        l.createdAt ? new Date(l.createdAt).toISOString() : '',
        l.actorName,
        l.actorRole,
        l.action,
        l.entityType,
        l.entityId,
        l.summary,
      ]
        .map(escape)
        .join(',')
    ),
  ];
  return lines.join('\n');
}
