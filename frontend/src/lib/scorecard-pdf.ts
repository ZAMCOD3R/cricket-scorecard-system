/**
 * Cricket Scorecard PDF Generator
 * Generates high-fidelity, print-friendly match scorecard PDFs using jsPDF and jspdf-autotable.
 */

import { jsPDF } from 'jspdf';
import autoTable from 'jspdf-autotable';

export interface ScorecardPdfData {
  match: {
    matchId: string;
    tournamentName?: string;
    stage?: string;
    matchNumber?: number;
    venue?: string;
    date?: string;
    matchDate?: string;
    team1: { name: string; shortName?: string };
    team2: { name: string; shortName?: string };
    result?: string | null;
    winnerName?: string | null;
    winMargin?: string | null;
    playerOfTheMatch?: { name: string; teamName?: string; summary?: string } | null;
    oversPerInnings?: number;
  };
  innings: Array<{
    inningsNumber: number;
    battingTeam: { name: string; shortName?: string };
    bowlingTeam: { name: string; shortName?: string };
    totalRuns: number;
    wicketsCount: number;
    displayOvers: string;
    extras: {
      total: number;
      wides: number;
      noBalls: number;
      byes: number;
      legByes: number;
      penalty?: number;
    };
    batting: Array<{
      playerName: string;
      runs: number;
      ballsFaced: number;
      fours: number;
      sixes: number;
      strikeRate: number;
      isOut: boolean;
      dismissalType?: string;
      bowlerName?: string | null;
      fielderName?: string | null;
    }>;
    bowling: Array<{
      playerName: string;
      overs: string;
      maidens: number;
      runsConceded: number;
      wickets: number;
      economy: number;
    }>;
    fallOfWickets?: Array<{
      wicketNumber: number;
      runsAtWicket?: number;
      runs?: number;
      oversAtWicket?: string;
      overs?: string;
      dismissedPlayerName?: string;
    }>;
  }>;
}

export function generateScorecardPdf(data: ScorecardPdfData): void {
  const doc = new jsPDF({
    orientation: 'portrait',
    unit: 'mm',
    format: 'a4',
  });

  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const margin = 14;
  let currentY = 16;

  // Colors (Cobalt Precision Theme)
  const primaryBlue: [number, number, number] = [30, 58, 138]; // #1e3a8a
  const slateDark: [number, number, number] = [15, 23, 42]; // #0f172a
  const slateMuted: [number, number, number] = [100, 116, 139]; // #64748b
  const accentGreen: [number, number, number] = [16, 185, 129]; // #10b981
  const bgLight: [number, number, number] = [248, 250, 252]; // #f8fafc

  const m = data.match;
  const matchDate = m.date || m.matchDate || new Date().toISOString().split('T')[0];

  // Helper: check page overflow before rendering next block
  const checkPageOverflow = (neededHeight: number) => {
    if (currentY + neededHeight > pageHeight - margin) {
      doc.addPage();
      currentY = margin;
    }
  };

  // --- 1. HEADER SECTION ---
  doc.setFillColor(...primaryBlue);
  doc.rect(margin, currentY, pageWidth - margin * 2, 24, 'F');

  // Title & Brand
  doc.setTextColor(255, 255, 255);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(14);
  doc.text('CRICKET SCORECARD SYSTEM', margin + 6, currentY + 9);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9);
  doc.text('Official Match Record & Summary', margin + 6, currentY + 16);

  // Tournament & Match Number (Right-aligned in header)
  const tournamentText = m.tournamentName || 'Friendly / Bilateral Series';
  const stageText = m.stage ? ` • ${m.stage}` : '';
  const matchNumText = m.matchNumber ? `Match #${m.matchNumber}` : '';
  const headerRight = `${tournamentText}${stageText} ${matchNumText}`.trim();
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10);
  doc.text(headerRight, pageWidth - margin - 6, currentY + 10, { align: 'right' });

  const venueText = m.venue ? `Venue: ${m.venue}  |  Date: ${matchDate}` : `Date: ${matchDate}`;
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.5);
  doc.text(venueText, pageWidth - margin - 6, currentY + 16, { align: 'right' });

  currentY += 28;

  // --- 2. MATCH TEAMS & RESULT BANNER ---
  doc.setFillColor(...bgLight);
  doc.setDrawColor(226, 232, 240);
  doc.roundedRect(margin, currentY, pageWidth - margin * 2, 20, 2, 2, 'FD');

  // Match Fixture
  doc.setTextColor(...slateDark);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(13);
  const fixtureStr = `${m.team1.name}  vs  ${m.team2.name}`;
  doc.text(fixtureStr, margin + 6, currentY + 8);

  // Match Result
  doc.setFontSize(10.5);
  if (m.result) {
    doc.setTextColor(...accentGreen);
    doc.text(`Result: ${m.result}`, margin + 6, currentY + 15);
  } else if (m.winnerName && m.winMargin) {
    doc.setTextColor(...accentGreen);
    doc.text(`Result: ${m.winnerName} won by ${m.winMargin}`, margin + 6, currentY + 15);
  } else {
    doc.setTextColor(...slateMuted);
    doc.text('Result: Match Completed', margin + 6, currentY + 15);
  }

  // Player of the Match (if present)
  if (m.playerOfTheMatch?.name) {
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(9);
    doc.setTextColor(...primaryBlue);
    const pomStr = `Player of the Match: ${m.playerOfTheMatch.name} (${m.playerOfTheMatch.teamName || ''})`;
    doc.text(pomStr, pageWidth - margin - 6, currentY + 15, { align: 'right' });
  }

  currentY += 25;

  // --- 3. INNINGS SECTIONS ---
  const sortedInnings = [...data.innings].sort((a, b) => a.inningsNumber - b.inningsNumber);

  if (sortedInnings.length === 0) {
    doc.setFont('helvetica', 'italic');
    doc.setFontSize(10);
    doc.setTextColor(...slateMuted);
    doc.text('No detailed innings data recorded for this match.', margin, currentY + 6);
  }

  sortedInnings.forEach((inn) => {
    checkPageOverflow(50);

    // Innings Header Bar
    doc.setFillColor(241, 245, 249);
    doc.setDrawColor(203, 213, 225);
    doc.rect(margin, currentY, pageWidth - margin * 2, 9, 'FD');

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(10.5);
    doc.setTextColor(...primaryBlue);
    doc.text(
      `INNINGS ${inn.inningsNumber}: ${inn.battingTeam.name.toUpperCase()}`,
      margin + 4,
      currentY + 6.2
    );

    // Innings Score Summary (Right-aligned)
    doc.setFontSize(10.5);
    doc.setTextColor(...slateDark);
    const runRate =
      parseFloat(inn.displayOvers || '0') > 0
        ? (inn.totalRuns / (Math.floor(parseFloat(inn.displayOvers)) + (parseFloat(inn.displayOvers) % 1) * (10 / 6))).toFixed(2)
        : '0.00';
    const innScoreStr = `${inn.totalRuns}/${inn.wicketsCount} (${inn.displayOvers} ov)  •  CRR: ${runRate}`;
    doc.text(innScoreStr, pageWidth - margin - 4, currentY + 6.2, { align: 'right' });

    currentY += 12;

    // --- Batting Table ---
    const battingHead = [['Batter', 'Dismissal', 'R', 'B', '4s', '6s', 'SR']];
    const battingBody = (inn.batting || []).map((b) => {
      let dismissal = 'not out';
      if (b.isOut) {
        if (b.dismissalType === 'BOWLED') dismissal = `b ${b.bowlerName || ''}`;
        else if (b.dismissalType === 'CAUGHT') dismissal = `c ${b.fielderName || ''} b ${b.bowlerName || ''}`;
        else if (b.dismissalType === 'LBW') dismissal = `lbw b ${b.bowlerName || ''}`;
        else if (b.dismissalType === 'RUN_OUT') dismissal = `run out (${b.fielderName || ''})`;
        else if (b.dismissalType === 'STUMPED') dismissal = `st ${b.fielderName || ''} b ${b.bowlerName || ''}`;
        else if (b.dismissalType === 'HIT_WICKET') dismissal = `hit wicket b ${b.bowlerName || ''}`;
        else dismissal = b.dismissalType || 'out';
      }

      return [
        b.playerName,
        dismissal.trim(),
        b.runs.toString(),
        b.ballsFaced.toString(),
        b.fours.toString(),
        b.sixes.toString(),
        b.strikeRate.toFixed(1),
      ];
    });

    autoTable(doc, {
      startY: currentY,
      margin: { left: margin, right: margin },
      head: battingHead,
      body: battingBody,
      theme: 'grid',
      headStyles: {
        fillColor: primaryBlue,
        textColor: [255, 255, 255],
        fontStyle: 'bold',
        fontSize: 8.5,
      },
      styles: {
        fontSize: 8,
        cellPadding: 2,
        textColor: slateDark,
      },
      columnStyles: {
        0: { cellWidth: 46, fontStyle: 'bold' },
        1: { cellWidth: 54, textColor: slateMuted },
        2: { halign: 'right', fontStyle: 'bold' },
        3: { halign: 'right' },
        4: { halign: 'right' },
        5: { halign: 'right' },
        6: { halign: 'right' },
      },
      didDrawPage: (hookData) => {
        currentY = hookData.cursor?.y || currentY;
      },
    });

    // Extras & Innings Total Line
    currentY = (doc as any).lastAutoTable.finalY + 3;
    checkPageOverflow(16);

    const ext = inn.extras || { total: 0, wides: 0, noBalls: 0, byes: 0, legByes: 0 };
    doc.setFillColor(...bgLight);
    doc.rect(margin, currentY, pageWidth - margin * 2, 7, 'F');
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8);
    doc.setTextColor(...slateDark);

    const extrasStr = `Extras: ${ext.total} (w ${ext.wides || 0}, nb ${ext.noBalls || 0}, b ${ext.byes || 0}, lb ${ext.legByes || 0})`;
    doc.text(extrasStr, margin + 4, currentY + 4.5);

    doc.setFont('helvetica', 'bold');
    doc.text(
      `Total: ${inn.totalRuns}/${inn.wicketsCount} (${inn.displayOvers} Overs)`,
      pageWidth - margin - 4,
      currentY + 4.5,
      { align: 'right' }
    );

    currentY += 9;

    // --- Bowling Table ---
    if (inn.bowling && inn.bowling.length > 0) {
      checkPageOverflow(30);

      const bowlingHead = [['Bowler', 'O', 'M', 'R', 'W', 'Econ']];
      const bowlingBody = inn.bowling.map((bw) => [
        bw.playerName,
        bw.overs,
        bw.maidens.toString(),
        bw.runsConceded.toString(),
        bw.wickets.toString(),
        bw.economy.toFixed(2),
      ]);

      autoTable(doc, {
        startY: currentY,
        margin: { left: margin, right: margin },
        head: bowlingHead,
        body: bowlingBody,
        theme: 'grid',
        headStyles: {
          fillColor: [51, 65, 85], // Slate 700
          textColor: [255, 255, 255],
          fontStyle: 'bold',
          fontSize: 8.5,
        },
        styles: {
          fontSize: 8,
          cellPadding: 1.8,
          textColor: slateDark,
        },
        columnStyles: {
          0: { cellWidth: 70, fontStyle: 'bold' },
          1: { halign: 'right' },
          2: { halign: 'right' },
          3: { halign: 'right' },
          4: { halign: 'right', fontStyle: 'bold' },
          5: { halign: 'right' },
        },
        didDrawPage: (hookData) => {
          currentY = hookData.cursor?.y || currentY;
        },
      });

      currentY = (doc as any).lastAutoTable.finalY + 3;
    }

    // --- Fall of Wickets (if recorded) ---
    if (inn.fallOfWickets && inn.fallOfWickets.length > 0) {
      checkPageOverflow(14);
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(7.5);
      doc.setTextColor(...slateMuted);
      doc.text('Fall of Wickets:', margin, currentY + 3);

      doc.setFont('helvetica', 'normal');
      doc.setFontSize(7.5);
      const fowStr = inn.fallOfWickets
        .map(
          (w) =>
            `${w.runsAtWicket ?? w.runs ?? '?'}/${w.wicketNumber} (${w.dismissedPlayerName || 'Wkt'}, ${w.oversAtWicket ?? w.overs ?? '?'} ov)`
        )
        .join('  •  ');

      const splitFow = doc.splitTextToSize(fowStr, pageWidth - margin * 2 - 24);
      doc.text(splitFow, margin + 24, currentY + 3);
      currentY += Math.max(7, splitFow.length * 3.5);
    }

    currentY += 6;
  });

  // --- FOOTER ON ALL PAGES ---
  const totalPages = doc.getNumberOfPages();
  for (let i = 1; i <= totalPages; i++) {
    doc.setPage(i);
    doc.setDrawColor(226, 232, 240);
    doc.line(margin, pageHeight - 10, pageWidth - margin, pageHeight - 10);

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.5);
    doc.setTextColor(...slateMuted);
    doc.text(
      `Generated by Cricket Scorecard System  •  ${new Date().toLocaleDateString()}`,
      margin,
      pageHeight - 6
    );
    doc.text(`Page ${i} of ${totalPages}`, pageWidth - margin, pageHeight - 6, { align: 'right' });
  }

  // File naming: scorecard-{team1}-vs-{team2}-{date}.pdf
  const cleanTeam1 = m.team1.name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
  const cleanTeam2 = m.team2.name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
  const cleanDate = matchDate.replace(/[^0-9-]+/g, '');
  const fileName = `scorecard-${cleanTeam1}-vs-${cleanTeam2}-${cleanDate}.pdf`;

  doc.save(fileName);
}
