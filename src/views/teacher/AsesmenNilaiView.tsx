import React, { useState, useEffect } from 'react';
import { useApp } from '../../context/AppContext';
import { GradeRecord } from '../../types';
import {
  Calculator,
  Save,
  Printer,
  FileSpreadsheet,
  FileText,
  CheckCircle2,
  AlertTriangle,
  RotateCcw,
  Sparkles,
  Database,
  Layers,
  Edit3,
  Trash2,
  Info,
  Sliders,
  Check,
  X,
  Copy,
  Lock,
  Plus,
  Minus,
} from 'lucide-react';
import { exportToExcel, exportToPdf } from '../../utils/exportUtils';

export const AsesmenNilaiView: React.FC = () => {
  const { students, subjects, gradeRecords, setGradeRecords, currentUser, schoolProfile } = useApp();
  const currentClass = currentUser?.kelas || 'Kelas IA';
  const myStudents = students.filter((s) => s.kelas === currentClass);

  // Subject and Settings
  const [selectedSubjectCode, setSelectedSubjectCode] = useState<string>(subjects[0]?.code || 'QH');
  const currentSubject =
    (subjects || []).find((s) => s && s.code === selectedSubjectCode) ||
    (subjects || [])[0] || { code: 'QH', name: "Al-Qur'an Hadis", kktp: 70, lingkupMateriCount: 3 };

  // User-configurable LM count and TP count per LM (disimpan per mata pelajaran)
  const [lmCount, setLmCount] = useState<number>(currentSubject.lingkupMateriCount || 3);
  const [selectedJenisPenilaian, setSelectedJenisPenilaian] = useState<'semua' | 'formatif' | 'sumatif' | 'sas'>('semua');

  const tpStorageKey = `kagum_tp_structure_${currentClass}`;
  const [tpStructureBySubject, setTpStructureBySubject] = useState<Record<string, Record<number, number>>>(() => {
    try {
      const saved = localStorage.getItem(`kagum_tp_structure_${currentClass}`);
      return saved ? JSON.parse(saved) : {};
    } catch {
      return {};
    }
  });

  // Sync storage when class changes
  useEffect(() => {
    try {
      const saved = localStorage.getItem(tpStorageKey);
      setTpStructureBySubject(saved ? JSON.parse(saved) : {});
    } catch {
      setTpStructureBySubject({});
    }
  }, [tpStorageKey]);

  const defaultTpMapForSubject = React.useMemo(() => {
    const map: Record<number, number> = {};
    for (let lm = 1; lm <= Math.max(lmCount, 6); lm++) {
      const recordedTps = (gradeRecords || [])
        .filter(
          (g) =>
            g.subjectCode === selectedSubjectCode &&
            g.type === 'formatif' &&
            g.lmNumber === lm &&
            typeof g.tpNumber === 'number'
        )
        .map((g) => g.tpNumber as number);
      map[lm] = recordedTps.length > 0 ? Math.max(...recordedTps) : 2;
    }
    return map;
  }, [selectedSubjectCode, lmCount, gradeRecords]);

  const tpCountsPerLm: Record<number, number> =
    tpStructureBySubject[selectedSubjectCode] || defaultTpMapForSubject;

  const getTpCount = (lm: number) => tpCountsPerLm[lm] ?? defaultTpMapForSubject[lm] ?? 2;

  // Calculate total formatif columns across all LMs
  const totalFormatifCols: number = Array.from({ length: lmCount }).reduce<number>(
    (sum, _, i) => sum + getTpCount(i + 1),
    0
  );

  const [printDate, setPrintDate] = useState(new Date().toISOString().split('T')[0]);
  const [message, setMessage] = useState('');

  // Mass input form states
  const [massTarget, setMassTarget] = useState<string>('all_ah');
  const [massScoreValue, setMassScoreValue] = useState<number>(85);

  // Modal states
  const [showMysqlModal, setShowMysqlModal] = useState<boolean>(false);
  const [editingStudentId, setEditingStudentId] = useState<string | null>(null);
  const [showStructureModal, setShowStructureModal] = useState<boolean>(false);
  const [draftTpCounts, setDraftTpCounts] = useState<Record<number, number>>({});

  const handleOpenStructureModal = () => {
    const initialDraft: Record<number, number> = {};
    for (let lm = 1; lm <= lmCount; lm++) {
      initialDraft[lm] = getTpCount(lm);
    }
    setDraftTpCounts(initialDraft);
    setShowStructureModal(true);
  };

  const handleSaveStructureModal = () => {
    const nextBySubject = {
      ...tpStructureBySubject,
      [selectedSubjectCode]: {
        ...(tpStructureBySubject[selectedSubjectCode] || {}),
        ...draftTpCounts,
      },
    };
    setTpStructureBySubject(nextBySubject);
    try {
      localStorage.setItem(tpStorageKey, JSON.stringify(nextBySubject));
    } catch {
      // ignore storage quota errors
    }
    setShowStructureModal(false);
    setMessage(`Struktur TP untuk ${currentSubject.name} berhasil diperbarui dan dikunci.`);
    setTimeout(() => setMessage(''), 3000);
  };

  const showFormatif = selectedJenisPenilaian === 'semua' || selectedJenisPenilaian === 'formatif';
  const showSumatif = selectedJenisPenilaian === 'semua' || selectedJenisPenilaian === 'sumatif';
  const showSas = selectedJenisPenilaian === 'semua' || selectedJenisPenilaian === 'sas';
  const visibleInputCols =
    (showFormatif ? totalFormatifCols : 0) + (showSumatif ? lmCount : 0) + (showSas ? 1 : 0);

  // Helper for keyboard navigation inside table inputs (Tab / Enter moves focus downward)
  const handleTableKeyDown = (
    e: React.KeyboardEvent<HTMLInputElement>,
    studentIdx: number,
    colIdx: number
  ) => {
    const totalCols = visibleInputCols;
    const totalStudents = myStudents.length;
    if (totalCols <= 0 || totalStudents <= 0) return;

    if (e.key === 'Tab' || e.key === 'Enter' || e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      let nextStudentIdx = studentIdx;
      let nextColIdx = colIdx;

      if (e.key === 'ArrowUp' || (e.key === 'Tab' && e.shiftKey)) {
        e.preventDefault();
        if (studentIdx > 0) {
          nextStudentIdx = studentIdx - 1;
        } else {
          nextColIdx = (colIdx - 1 + totalCols) % totalCols;
          nextStudentIdx = totalStudents - 1;
        }
      } else if (e.key === 'ArrowDown' || e.key === 'Enter' || (e.key === 'Tab' && !e.shiftKey)) {
        e.preventDefault();
        if (studentIdx < totalStudents - 1) {
          nextStudentIdx = studentIdx + 1;
        } else {
          nextColIdx = (colIdx + 1) % totalCols;
          nextStudentIdx = 0;
        }
      } else {
        return;
      }

      const nextSelector = `input[data-student-idx="${nextStudentIdx}"][data-col-idx="${nextColIdx}"]`;
      const nextElem = document.querySelector<HTMLInputElement>(nextSelector);
      if (nextElem) {
        nextElem.focus();
        nextElem.select();
      }
    }
  };

  // Update lmCount when selected subject changes
  useEffect(() => {
    if (currentSubject) {
      setLmCount(currentSubject.lingkupMateriCount || 3);
    }
  }, [selectedSubjectCode]);

  // Main local score matrix: map key -> score (0-100)
  // Keys:
  // Formatif: `fmt_${studentId}_lm${lmIndex}_tp${tpIndex}`
  // Sumatif AH: `smt_${studentId}_ah${ahIndex}`
  // SAS: `sas_${studentId}`
  const [scoreMatrix, setScoreMatrix] = useState<Record<string, number>>({});

  // Populate local matrix from existing gradeRecords or sensible default
  useEffect(() => {
    const initialMap: Record<string, number> = {};

    myStudents.forEach((st) => {
      // 1. Populate Formatif TP Scores
      for (let lm = 1; lm <= lmCount; lm++) {
        const count = getTpCount(lm);
        for (let tp = 1; tp <= count; tp++) {
          const key = `fmt_${st.id}_lm${lm}_tp${tp}`;
          const existing = (gradeRecords || []).find(
            (g) =>
              g.studentId === st.id &&
              g.subjectCode === selectedSubjectCode &&
              g.type === 'formatif' &&
              g.lmNumber === lm &&
              g.tpNumber === tp
          );
          initialMap[key] = existing ? existing.score : 0;
        }
      }

      // 2. Populate Sumatif AH Scores
      for (let ah = 1; ah <= lmCount; ah++) {
        const key = `smt_${st.id}_ah${ah}`;
        const existing = (gradeRecords || []).find(
          (g) =>
            g.studentId === st.id &&
            g.subjectCode === selectedSubjectCode &&
            g.type === 'sumatif' &&
            g.ahNumber === ah
        );
        initialMap[key] = existing ? existing.score : 0;
      }

      // 3. Populate SAS Score
      const sasKey = `sas_${st.id}`;
      const existingSas = (gradeRecords || []).find(
        (g) =>
          g.studentId === st.id &&
          g.subjectCode === selectedSubjectCode &&
          g.type === 'sas'
      );
      initialMap[sasKey] = existingSas ? existingSas.score : 0;
    });

    setScoreMatrix(initialMap);
  }, [selectedSubjectCode, lmCount, tpCountsPerLm, students, currentClass, gradeRecords]);

  // Individual cell update handler
  const handleScoreChange = (key: string, val: number) => {
    const num = Math.min(100, Math.max(0, isNaN(val) ? 0 : val));
    setScoreMatrix((prev) => ({ ...prev, [key]: num }));
  };

  // Per-column mass input values
  const [colMassValues, setColMassValues] = useState<Record<string, number>>({});

  const handleApplyMassColumn = (targetKey: string) => {
    const defaultVal = targetKey === 'sas' ? 80 : 85;
    const rawVal = colMassValues[targetKey] ?? defaultVal;
    const val = Math.min(100, Math.max(0, isNaN(rawVal) ? 0 : rawVal));

    setScoreMatrix((prev) => {
      const next = { ...prev };
      myStudents.forEach((st) => {
        if (targetKey.startsWith('fmt_')) {
          // e.g. fmt_lm1_tp2 -> fmt_${st.id}_lm1_tp2
          const cellKey = targetKey.replace('fmt_', `fmt_${st.id}_`);
          next[cellKey] = val;
        } else if (targetKey.startsWith('smt_')) {
          // e.g. smt_ah1 -> smt_${st.id}_ah1
          const cellKey = targetKey.replace('smt_', `smt_${st.id}_`);
          next[cellKey] = val;
        } else if (targetKey === 'sas') {
          next[`sas_${st.id}`] = val;
        }
      });
      return next;
    });

    const label = targetKey.startsWith('fmt_')
      ? targetKey.replace('fmt_lm', 'LM ').replace('_tp', ' TP ')
      : targetKey.startsWith('smt_')
      ? targetKey.replace('smt_ah', 'AH ')
      : 'SAS';

    setMessage(`Nilai masal (${val}) diterapkan untuk seluruh siswa pada kolom ${label.toUpperCase()}`);
    setTimeout(() => setMessage(''), 3000);
  };

  // Mass Input Handler for ALL columns
  const handleApplyMassInput = () => {
    const val = Math.min(100, Math.max(0, massScoreValue));
    setScoreMatrix((prev) => {
      const next = { ...prev };

      myStudents.forEach((st) => {
        if (massTarget === 'all') {
          // Fill everything
          for (let lm = 1; lm <= lmCount; lm++) {
            const count = getTpCount(lm);
            for (let tp = 1; tp <= count; tp++) {
              next[`fmt_${st.id}_lm${lm}_tp${tp}`] = val;
            }
            next[`smt_${st.id}_ah${lm}`] = val;
          }
          next[`sas_${st.id}`] = val;
        } else if (massTarget === 'all_tp') {
          // Fill all TP formatif
          for (let lm = 1; lm <= lmCount; lm++) {
            const count = getTpCount(lm);
            for (let tp = 1; tp <= count; tp++) {
              next[`fmt_${st.id}_lm${lm}_tp${tp}`] = val;
            }
          }
        } else if (massTarget === 'all_ah') {
          // Fill all AH sumatif
          for (let ah = 1; ah <= lmCount; ah++) {
            next[`smt_${st.id}_ah${ah}`] = val;
          }
        } else if (massTarget === 'sas') {
          next[`sas_${st.id}`] = val;
        }
      });

      return next;
    });

    setMessage(`Berhasil mengisi nilai masal (${val}) untuk target: ${massTarget.toUpperCase()}`);
    setTimeout(() => setMessage(''), 3000);
  };

  // Reset/Delete Single Student Scores
  const handleResetStudentScores = (studentId: string) => {
    setScoreMatrix((prev) => {
      const next = { ...prev };
      for (let lm = 1; lm <= lmCount; lm++) {
        const count = getTpCount(lm);
        for (let tp = 1; tp <= count; tp++) {
          next[`fmt_${studentId}_lm${lm}_tp${tp}`] = 0;
        }
        next[`smt_${studentId}_ah${lm}`] = 0;
      }
      next[`sas_${studentId}`] = 0;
      return next;
    });
    setMessage(`Nilai siswa telah dikosongkan/direset.`);
    setTimeout(() => setMessage(''), 3000);
  };

  // Helper calculation for student NA (Nilai Akhir)
  const getStudentCalculations = (studentId: string) => {
    // 1. Rata-rata Formatif (TP)
    let totalTpScore = 0;
    let tpCount = 0;
    for (let lm = 1; lm <= lmCount; lm++) {
      const count = getTpCount(lm);
      for (let tp = 1; tp <= count; tp++) {
        const score = scoreMatrix[`fmt_${studentId}_lm${lm}_tp${tp}`] ?? 0;
        totalTpScore += score;
        tpCount++;
      }
    }
    const avgFormatif = tpCount > 0 ? totalTpScore / tpCount : 0;

    // 2. Rata-rata Sumatif (AH)
    let totalAhScore = 0;
    for (let ah = 1; ah <= lmCount; ah++) {
      const score = scoreMatrix[`smt_${studentId}_ah${ah}`] ?? 0;
      totalAhScore += score;
    }
    const avgSumatifAH = lmCount > 0 ? totalAhScore / lmCount : 0;

    // 3. SAS Score
    const sasScore = scoreMatrix[`sas_${studentId}`] ?? 0;

    // 4. Nilai Akhir (NA)
    const sumativeWeightFraction = ((currentSubject as any).sumatifWeight || 60) / 100;
    const sasWeightFraction = ((currentSubject as any).sasWeight || 40) / 100;

    const finalScore = Math.round(
      avgSumatifAH * sumativeWeightFraction + sasScore * sasWeightFraction
    );

    const isLunas = finalScore >= currentSubject.kktp;

    return {
      avgFormatif: Math.round(avgFormatif),
      avgSumatifAH: Math.round(avgSumatifAH),
      sasScore,
      finalScore,
      isLunas,
    };
  };

  // Save All Grades
  const handleSaveGrades = () => {
    // Remove existing records for this subject
    const remaining = gradeRecords.filter((g) => g.subjectCode !== selectedSubjectCode);

    const newGrades: GradeRecord[] = [];

    myStudents.forEach((st) => {
      // 1. Save Formatif TPs
      for (let lm = 1; lm <= lmCount; lm++) {
        const count = getTpCount(lm);
        for (let tp = 1; tp <= count; tp++) {
          const score = scoreMatrix[`fmt_${st.id}_lm${lm}_tp${tp}`] ?? 0;
          newGrades.push({
            id: `grd-${st.id}-${selectedSubjectCode}-fmt-lm${lm}-tp${tp}`,
            studentId: st.id,
            subjectCode: selectedSubjectCode,
            type: 'formatif',
            lmNumber: lm,
            tpNumber: tp,
            score,
          });
        }
      }

      // 2. Save Sumatif AHs
      for (let ah = 1; ah <= lmCount; ah++) {
        const score = scoreMatrix[`smt_${st.id}_ah${ah}`] ?? 0;
        newGrades.push({
          id: `grd-${st.id}-${selectedSubjectCode}-smt-ah${ah}`,
          studentId: st.id,
          subjectCode: selectedSubjectCode,
          type: 'sumatif',
          ahNumber: ah,
          score,
        });
      }

      // 3. Save SAS
      const sasScore = scoreMatrix[`sas_${st.id}`] ?? 0;
      newGrades.push({
        id: `grd-${st.id}-${selectedSubjectCode}-sas`,
        studentId: st.id,
        subjectCode: selectedSubjectCode,
        type: 'sas',
        score: sasScore,
      });
    });

    setGradeRecords([...remaining, ...newGrades]);
    setMessage('Daftar Nilai Asesmen Kurikulum Merdeka berhasil disimpan ke database!');
    setTimeout(() => setMessage(''), 4000);
  };

  // Export PDF with Multi-Level Table Header matching UI
  const handleExportPdf = () => {
    const totalTpCols = totalFormatifCols;
    const totalAhCols = lmCount;

    // Header Row 1
    const headRow1: any[] = [
      { content: 'No.', rowSpan: 3, styles: { halign: 'center', valign: 'middle' } },
      { content: 'NISN', rowSpan: 3, styles: { halign: 'center', valign: 'middle' } },
      { content: 'Nama Siswa', rowSpan: 3, styles: { halign: 'center', valign: 'middle' } },
    ];

    if (totalTpCols > 0) {
      headRow1.push({
        content: 'Asesmen Formatif (Proses / TP)',
        colSpan: totalTpCols,
        styles: { halign: 'center', valign: 'middle' },
      });
    }

    headRow1.push(
      { content: 'Asesmen Sumatif (AH)', colSpan: totalAhCols, styles: { halign: 'center', valign: 'middle' } },
      { content: 'SAS', rowSpan: 3, styles: { halign: 'center', valign: 'middle' } },
      { content: 'Nilai Akhir (NA)', rowSpan: 3, styles: { halign: 'center', valign: 'middle' } }
    );

    // Header Row 2
    const headRow2: any[] = [];
    // Formatif LMs
    for (let lm = 1; lm <= lmCount; lm++) {
      const count = getTpCount(lm);
      if (count > 0) {
        headRow2.push({
          content: `LM ${lm}`,
          colSpan: count,
          styles: { halign: 'center', valign: 'middle' },
        });
      }
    }
    // Sumatif AHs
    for (let ah = 1; ah <= lmCount; ah++) {
      headRow2.push({
        content: `AH ${ah}`,
        rowSpan: 2,
        styles: { halign: 'center', valign: 'middle' },
      });
    }

    // Header Row 3
    const headRow3: any[] = [];
    for (let lm = 1; lm <= lmCount; lm++) {
      const count = getTpCount(lm);
      for (let tp = 1; tp <= count; tp++) {
        headRow3.push({
          content: `TP ${tp}`,
          styles: { halign: 'center', valign: 'middle' },
        });
      }
    }

    const customHead = [headRow1, headRow2, headRow3];

    // Body Rows
    const tableRows = myStudents.map((st, idx) => {
      const row: (string | number)[] = [idx + 1, st.nisn, st.name];

      // Formatif TP scores
      for (let lm = 1; lm <= lmCount; lm++) {
        const count = getTpCount(lm);
        for (let tp = 1; tp <= count; tp++) {
          row.push(scoreMatrix[`fmt_${st.id}_lm${lm}_tp${tp}`] ?? 0);
        }
      }

      // Sumatif AH scores
      for (let ah = 1; ah <= lmCount; ah++) {
        row.push(scoreMatrix[`smt_${st.id}_ah${ah}`] ?? 0);
      }

      // SAS Score
      row.push(scoreMatrix[`sas_${st.id}`] ?? 0);

      // NA
      const calc = getStudentCalculations(st.id);
      row.push(calc.finalScore);

      return row;
    });

    const titleLines = [
      'DAFTAR NILAI',
      `KELAS ${currentClass.toUpperCase()}`,
      `SEMESTER ${schoolProfile.semester.toUpperCase()} TAHUN AJARAN ${schoolProfile.tahunAjaran}`,
      `MATA PELAJARAN: ${currentSubject.name.toUpperCase()} (${currentSubject.code})  |  KKTP: ${currentSubject.kktp}`,
    ];

    exportToPdf({
      filename: `Daftar_Nilai_${currentSubject.code}_${currentClass.replace(' ', '_')}`,
      titleLines,
      customHead,
      tableRows,
      schoolProfile,
      printDate,
      teacherName: currentUser?.name,
      teacherNip: currentUser?.nip,
      orientation: 'landscape', // Landscape format to fit all columns
      columnStyles: {
        0: { halign: 'center' },
        1: { halign: 'center' },
        2: { halign: 'left' },
      },
      didParseCell: (data) => {
        // Highlight scores lower than KKTP with Rose Red text & light red background
        if (data.section === 'body') {
          const val = Number(data.cell.raw);
          if (!isNaN(val) && val < currentSubject.kktp && data.column.index >= 3) {
            data.cell.styles.textColor = [225, 29, 72]; // Rose-600
            data.cell.styles.fontStyle = 'bold';
            data.cell.styles.fillColor = [255, 241, 242]; // Rose-50
          }
        }
      },
    });
  };

  // Export Excel
  const handleExportExcel = () => {
    const flatHeaders = ['No', 'NISN', 'Nama Siswa'];

    for (let lm = 1; lm <= lmCount; lm++) {
      const count = getTpCount(lm);
      for (let tp = 1; tp <= count; tp++) {
        flatHeaders.push(`LM ${lm} TP ${tp}`);
      }
    }
    for (let ah = 1; ah <= lmCount; ah++) {
      flatHeaders.push(`AH ${ah}`);
    }
    flatHeaders.push('SAS');
    flatHeaders.push('Nilai Akhir (NA)');
    flatHeaders.push('Status KKTP');

    const rows = myStudents.map((st, idx) => {
      const row: (string | number)[] = [idx + 1, st.nisn, st.name];

      for (let lm = 1; lm <= lmCount; lm++) {
        const count = getTpCount(lm);
        for (let tp = 1; tp <= count; tp++) {
          row.push(scoreMatrix[`fmt_${st.id}_lm${lm}_tp${tp}`] ?? 85);
        }
      }
      for (let ah = 1; ah <= lmCount; ah++) {
        row.push(scoreMatrix[`smt_${st.id}_ah${ah}`] ?? 82);
      }
      row.push(scoreMatrix[`sas_${st.id}`] ?? 80);

      const calc = getStudentCalculations(st.id);
      row.push(calc.finalScore);
      row.push(calc.isLunas ? 'Tuntas' : 'Remedial');

      return row;
    });

    const headerLines = [
      'DAFTAR NILAI ASESMEN KURIKULUM MERDEKA',
      `Mata Pelajaran: ${currentSubject.name} (${currentSubject.code}) | KKTP: ${currentSubject.kktp}`,
      `Kelas: ${currentClass} | Semester: ${schoolProfile.semester} | Tahun Ajaran: ${schoolProfile.tahunAjaran}`,
    ];

    exportToExcel(
      `Daftar_Nilai_${currentSubject.code}_${currentClass.replace(' ', '_')}`,
      'Daftar Nilai',
      headerLines,
      flatHeaders,
      rows
    );
  };

  return (
    <div className="space-y-6">
      {/* Header Banner - Bento Theme */}
      <div className="bg-slate-900 border border-slate-800 rounded-3xl p-6 text-white shadow-xl relative overflow-hidden">
        <div className="absolute top-0 right-0 w-80 h-80 bg-indigo-500/15 rounded-full blur-3xl pointer-events-none -mr-16 -mt-16"></div>

        <div className="space-y-2 relative z-10">
          <div className="flex items-center gap-2 text-[11px] font-semibold uppercase tracking-wider text-indigo-300">
            <span>Kurikulum Merdeka {schoolProfile.tahunAjaran}</span>
            <span className="text-slate-600">·</span>
            <span className="text-slate-300">{currentClass}</span>
          </div>
          <h2 className="text-2xl font-black text-white tracking-tight flex items-center gap-2.5">
            <Calculator className="w-6 h-6 text-indigo-400" />
            Input Nilai
          </h2>
          <p className="text-xs text-slate-300 max-w-2xl">
            Matriks penilaian terpadu: Asesmen Formatif (LM & TP), Asesmen Sumatif (AH), Sumatif Akhir Semester (SAS), dan Nilai Akhir (NA) dengan indikator KKTP otomatis.
          </p>
        </div>
      </div>

      {/* Action Buttons Below Black Header Card */}
      <div className="flex flex-wrap items-center justify-end gap-2">
        <button
          onClick={handleExportExcel}
          className="flex items-center gap-2 px-4 py-2.5 bg-sky-600 hover:bg-sky-700 text-white font-bold text-xs rounded-2xl shadow-xs transition-all cursor-pointer"
        >
          <FileSpreadsheet className="w-4 h-4" />
          Excel
        </button>

        <button
          onClick={handleExportPdf}
          className="flex items-center gap-2 px-4 py-2.5 bg-indigo-600 hover:bg-indigo-700 text-white font-bold text-xs rounded-2xl shadow-xs transition-all cursor-pointer"
        >
          <FileText className="w-4 h-4" />
          Cetak PDF Laporan
        </button>
      </div>

      {/* Control Panel Bento Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4 items-stretch">
        {/* Card 1: Subject & Locked Structure Summary */}
        <div className="bg-white rounded-2xl border border-slate-200/80 p-5 shadow-xs space-y-4 flex flex-col justify-between">
          <div className="space-y-3">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-slate-800 font-extrabold text-xs uppercase tracking-wider">
                <Sliders className="w-4 h-4 text-indigo-600" />
                Pengaturan Mapel & Struktur
              </div>
              <span className="inline-flex items-center gap-1 text-[10px] font-bold text-slate-500 bg-slate-100 border border-slate-200 rounded-md px-2 py-0.5">
                <Lock className="w-3 h-3 text-slate-500" />
                Terkunci
              </span>
            </div>

            <div>
              <label className="block text-[11px] font-bold text-slate-700 mb-1">Mata Pelajaran</label>
              <select
                value={selectedSubjectCode}
                onChange={(e) => setSelectedSubjectCode(e.target.value)}
                className="w-full px-3 py-2 border border-slate-200 rounded-xl bg-slate-50 font-bold text-xs text-slate-800 focus:ring-2 focus:ring-indigo-600 cursor-pointer"
              >
                {subjects.map((s) => (
                  <option key={s.id} value={s.code}>
                    [{s.code}] {s.name} (KKTP: {s.kktp})
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="p-3 bg-slate-50 border border-slate-200/80 rounded-xl flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="space-y-1.5">
              <div className="text-[10px] font-bold text-slate-500 uppercase tracking-wide">
                Struktur Aktif ({lmCount} LM · {totalFormatifCols} TP)
              </div>
              <div className="flex flex-wrap items-center gap-1.5">
                {Array.from({ length: lmCount }).map((_, idx) => {
                  const lm = idx + 1;
                  return (
                    <span
                      key={lm}
                      className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-white border border-slate-200 text-[11px] font-bold text-slate-700 tabular-nums"
                    >
                      LM {lm}: <span className="text-indigo-700">{getTpCount(lm)} TP</span>
                    </span>
                  );
                })}
              </div>
            </div>

            <button
              type="button"
              onClick={handleOpenStructureModal}
              className="inline-flex items-center justify-center gap-1.5 px-3 py-2 bg-white hover:bg-indigo-50 text-indigo-700 border border-indigo-200 hover:border-indigo-300 font-bold text-xs rounded-xl transition-all cursor-pointer shrink-0 shadow-2xs"
            >
              <Sliders className="w-3.5 h-3.5" />
              Atur Struktur TP
            </button>
          </div>
        </div>

        {/* Card 2: Quick Information & Formula Summary */}
        <div className="bg-white rounded-2xl border border-slate-200/80 p-5 shadow-xs space-y-4 flex flex-col justify-between">
          <div className="space-y-3">
            <div className="flex items-center gap-2 text-slate-800 font-extrabold text-xs uppercase tracking-wider">
              <Layers className="w-4 h-4 text-indigo-600" />
              Bobot Nilai dan KKTP
            </div>

            <div className="grid grid-cols-3 gap-3 text-xs">
              <div className="p-3 bg-indigo-50/70 rounded-xl border border-indigo-100">
                <span className="text-[10px] font-bold text-indigo-600 uppercase block">Bobot Sumatif (AH)</span>
                <p className="font-extrabold text-indigo-950 text-base mt-0.5 tabular-nums">{(currentSubject as any).sumatifWeight ?? 60}%</p>
              </div>
              <div className="p-3 bg-sky-50/70 rounded-xl border border-sky-100">
                <span className="text-[10px] font-bold text-sky-600 uppercase block">Bobot SAS</span>
                <p className="font-extrabold text-sky-950 text-base mt-0.5 tabular-nums">{(currentSubject as any).sasWeight ?? 40}%</p>
              </div>
              <div className="p-3 bg-emerald-50/60 rounded-xl border border-emerald-100">
                <span className="text-[10px] font-bold text-emerald-600 uppercase block">KKTP</span>
                <p className="font-extrabold text-emerald-900 text-base mt-0.5 tabular-nums">{currentSubject.kktp}</p>
              </div>
            </div>
          </div>

          <p className="text-[11px] text-slate-500 bg-slate-50 border border-slate-200/70 rounded-xl px-3 py-2">
            Nilai Akhir (NA) dihitung otomatis dari{' '}
            <span className="font-bold text-slate-700">
              {(currentSubject as any).sumatifWeight ?? 60}% Rata-rata AH + {(currentSubject as any).sasWeight ?? 40}% SAS
            </span>
            . Formatif (TP) menjadi pemantau proses belajar.
          </p>
        </div>
      </div>

      {message && (
        <div className="p-4 bg-emerald-500/10 border border-emerald-500/30 text-emerald-800 rounded-2xl text-xs flex items-center justify-between font-bold shadow-xs">
          <div className="flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 text-emerald-600" />
            <span>{message}</span>
          </div>
          <button onClick={() => setMessage('')} className="text-emerald-800 hover:text-emerald-950">
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Main Grade Matrix Table */}
      <div className="bg-white rounded-3xl border border-slate-200/80 p-5 sm:p-6 shadow-xs space-y-4">
        <div className="flex flex-col lg:flex-row items-start lg:items-center justify-between gap-3 pb-3 border-b border-slate-100">
          <div>
            <h3 className="font-extrabold text-slate-800 text-sm flex items-center gap-2">
              <span>Preview Matriks Nilai [{currentSubject.name}]</span>
            </h3>
            <p className="text-[11px] text-slate-400">
              Nilai &lt; {currentSubject.kktp} secara otomatis disorot dengan warna <span className="text-rose-600 font-bold">merah (remedial)</span>. Kolom Nama Siswa dikunci agar tetap terlihat saat menggeser tabel.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <span className="text-xs text-slate-500 font-medium">Tgl Cetak:</span>
            <input
              type="date"
              value={printDate}
              onChange={(e) => setPrintDate(e.target.value)}
              className="px-2.5 py-1.5 border border-slate-200 rounded-lg text-xs font-bold text-slate-700 bg-slate-50"
            />

            <button
              onClick={handleSaveGrades}
              className="flex items-center gap-2 px-5 py-2.5 bg-indigo-600 hover:bg-indigo-700 text-white font-extrabold text-xs rounded-xl shadow-xs transition-all cursor-pointer"
            >
              <Save className="w-4 h-4 text-white" />
              Simpan Permanen
            </button>
          </div>
        </div>

        {/* Filter Fokus Kolom untuk Input Nilai Lebih Nyaman */}
        <div className="flex flex-wrap items-center justify-between gap-2 bg-slate-50 border border-slate-200/80 rounded-2xl p-2">
          <div className="flex items-center gap-1 overflow-x-auto">
            {(
              [
                { id: 'semua', label: 'Semua Kolom' },
                { id: 'formatif', label: `Formatif (TP: ${totalFormatifCols})` },
                { id: 'sumatif', label: `Sumatif (AH: ${lmCount})` },
                { id: 'sas', label: 'SAS' },
              ] as const
            ).map((tab) => {
              const isActive = selectedJenisPenilaian === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setSelectedJenisPenilaian(tab.id)}
                  className={`px-3 py-1.5 rounded-xl text-xs font-bold whitespace-nowrap shrink-0 transition-all cursor-pointer ${
                    isActive
                      ? 'bg-indigo-600 text-white shadow-xs'
                      : 'text-slate-600 hover:bg-white hover:text-slate-900'
                  }`}
                >
                  {tab.label}
                </button>
              );
            })}
          </div>
          <span className="text-[11px] font-medium text-slate-500 px-2 hidden sm:inline">
            Gunakan <kbd className="px-1.5 py-0.5 bg-white border border-slate-200 rounded text-[10px] font-bold text-slate-700">Enter</kbd> / panah untuk pindah siswa cepat
          </span>
        </div>

        {/* Scrollable Responsive Table with Sticky Header & Frozen Left Name Column */}
        {(() => {
          const hasRow2 = (showFormatif && totalFormatifCols > 0) || showSumatif;
          const hasRow3 = showFormatif && totalFormatifCols > 0;
          const fixedRowSpan = 1 + (hasRow2 ? 1 : 0) + (hasRow3 ? 1 : 0);

          return (
        <div className="overflow-auto max-h-[70vh] border border-slate-200 rounded-2xl shadow-inner bg-white relative">
          <table className="w-full text-center text-xs border-collapse">
            <thead className="sticky top-0 z-20">
              {/* Row 1 Header */}
              <tr className="bg-slate-900 text-white font-bold border-b border-slate-800">
                <th
                  rowSpan={fixedRowSpan}
                  className="sticky left-0 z-30 bg-slate-900 p-2.5 border-r border-slate-800 w-[44px] min-w-[44px] max-w-[44px] text-center"
                >
                  No.
                </th>
                <th
                  rowSpan={fixedRowSpan}
                  className="sticky left-[44px] z-30 bg-slate-900 p-2.5 border-r border-slate-700 min-w-[175px] max-w-[210px] text-left pl-3 shadow-[4px_0_8px_-2px_rgba(15,23,42,0.35)]"
                >
                  Nama Siswa
                </th>
                <th rowSpan={fixedRowSpan} className="p-2.5 border-r border-slate-800 bg-slate-900 w-24 min-w-[96px] text-center">
                  NISN
                </th>
                {showFormatif && totalFormatifCols > 0 && (
                  <th
                    colSpan={totalFormatifCols}
                    className="p-2.5 border-r border-slate-800 bg-indigo-700 text-indigo-100 uppercase tracking-wider text-[11px]"
                  >
                    Asesmen Formatif (Proses)
                  </th>
                )}
                {showSumatif && (
                  <th
                    colSpan={lmCount}
                    className="p-2.5 border-r border-slate-800 bg-sky-700 text-sky-100 uppercase tracking-wider text-[11px]"
                  >
                    Asesmen Sumatif (AH)
                  </th>
                )}
                {showSas && (
                  <th rowSpan={fixedRowSpan} className="p-2.5 border-r border-slate-800 w-20 bg-indigo-900 text-white">
                    SAS
                  </th>
                )}
                <th rowSpan={fixedRowSpan} className="p-2.5 border-r border-slate-800 w-24 bg-slate-950 text-sky-300">
                  Nilai Akhir
                </th>
                <th rowSpan={fixedRowSpan} className="p-2.5 w-20 bg-slate-900 text-center">
                  Aksi
                </th>
              </tr>

              {/* Row 2 Header: Lingkup Materi */}
              {hasRow2 && (
                <tr className="bg-slate-800 text-slate-200 font-bold border-b border-slate-700 text-[11px]">
                  {showFormatif &&
                    Array.from({ length: lmCount }).map((_, i) => {
                      const lmIndex = i + 1;
                      const count = getTpCount(lmIndex);
                      if (count === 0) return null;
                      return (
                        <th
                          key={`lm_head_${lmIndex}`}
                          colSpan={count}
                          className="p-2 border-r border-slate-700 bg-indigo-900 text-indigo-100"
                        >
                          LM {lmIndex}
                        </th>
                      );
                    })}
                  {showSumatif &&
                    Array.from({ length: lmCount }).map((_, i) => (
                      <th
                        key={`ah_head_${i + 1}`}
                        rowSpan={hasRow3 ? 2 : 1}
                        className="p-2 border-r border-slate-700 bg-sky-900 text-sky-100"
                      >
                        AH {i + 1}
                      </th>
                    ))}
                </tr>
              )}

              {/* Row 3 Header: Tujuan Pembelajaran (TP) */}
              {hasRow3 && (
                <tr className="bg-slate-100 text-slate-700 font-extrabold border-b border-slate-200 text-[10px]">
                  {Array.from({ length: lmCount }).map((_, i) => {
                    const lmIndex = i + 1;
                    const count = getTpCount(lmIndex);
                    return Array.from({ length: count }).map((__, j) => (
                      <th key={`tp_subhead_${lmIndex}_${j + 1}`} className="p-1.5 bg-slate-100 border-r border-slate-200">
                        TP {j + 1}
                      </th>
                    ));
                  })}
                </tr>
              )}

              {/* Row 4 Header: Form Input Nilai Masal langsung di bawah TP, AH, dan SAS */}
              <tr className="bg-indigo-50 border-b-2 border-indigo-200 text-[10px]">
                <th
                  colSpan={2}
                  className="sticky left-0 z-30 p-2 bg-indigo-50 border-r border-slate-300 text-indigo-950 font-black text-right pr-3 shadow-[4px_0_8px_-2px_rgba(15,23,42,0.12)]"
                >
                  <div className="flex items-center justify-end gap-1">
                    <Sparkles className="w-3.5 h-3.5 text-indigo-600 shrink-0" />
                    <span>Input Masal:</span>
                  </div>
                </th>
                <th className="p-2 bg-indigo-50 border-r border-slate-300 text-slate-400 font-semibold text-[10px]">
                  —
                </th>

                {/* Mass input for each TP */}
                {showFormatif &&
                  Array.from({ length: lmCount }).map((_, i) => {
                    const lmIndex = i + 1;
                    const count = getTpCount(lmIndex);
                    return Array.from({ length: count }).map((__, j) => {
                      const tpIndex = j + 1;
                      const key = `fmt_lm${lmIndex}_tp${tpIndex}`;
                      const val = colMassValues[key] ?? 85;

                      return (
                        <th key={`mass_${key}`} className="p-1 border-r border-slate-300 bg-indigo-50 text-center">
                          <div className="flex items-center justify-center gap-0.5 mx-auto">
                            <input
                              type="number"
                              min={0}
                              max={100}
                              value={val}
                              onChange={(e) => setColMassValues(prev => ({ ...prev, [key]: parseInt(e.target.value, 10) || 0 }))}
                              onKeyDown={(e) => {
                                if (e.key === 'Enter') handleApplyMassColumn(key);
                              }}
                              title={`Nilai masal LM ${lmIndex} TP ${tpIndex}`}
                              className="w-10 px-1 py-0.5 text-center font-black text-[11px] tabular-nums rounded bg-white border border-indigo-300 text-indigo-900 focus:outline-none focus:ring-1 focus:ring-indigo-500"
                            />
                            <button
                              onClick={() => handleApplyMassColumn(key)}
                              title={`Terapkan ${val} ke seluruh siswa di TP ${tpIndex}`}
                              className="p-1 bg-indigo-600 hover:bg-indigo-700 text-white rounded cursor-pointer transition-colors shadow-2xs"
                            >
                              <Check className="w-3 h-3" />
                            </button>
                          </div>
                        </th>
                      );
                    });
                  })}

                {/* Mass input for each AH */}
                {showSumatif &&
                  Array.from({ length: lmCount }).map((_, i) => {
                    const ahIndex = i + 1;
                    const key = `smt_ah${ahIndex}`;
                    const val = colMassValues[key] ?? 85;

                    return (
                      <th key={`mass_${key}`} className="p-1 border-r border-slate-300 bg-sky-50 text-center">
                        <div className="flex items-center justify-center gap-0.5 mx-auto">
                          <input
                            type="number"
                            min={0}
                            max={100}
                            value={val}
                            onChange={(e) => setColMassValues(prev => ({ ...prev, [key]: parseInt(e.target.value, 10) || 0 }))}
                            onKeyDown={(e) => {
                              if (e.key === 'Enter') handleApplyMassColumn(key);
                            }}
                            title={`Nilai masal AH ${ahIndex}`}
                            className="w-10 px-1 py-0.5 text-center font-black text-[11px] tabular-nums rounded bg-white border border-sky-300 text-sky-900 focus:outline-none focus:ring-1 focus:ring-sky-500"
                          />
                          <button
                            onClick={() => handleApplyMassColumn(key)}
                            title={`Terapkan ${val} ke seluruh siswa di AH ${ahIndex}`}
                            className="p-1 bg-sky-600 hover:bg-sky-700 text-white rounded cursor-pointer transition-colors shadow-2xs"
                          >
                            <Check className="w-3 h-3" />
                          </button>
                        </div>
                      </th>
                    );
                  })}

                {/* Mass input for SAS */}
                {showSas &&
                  (() => {
                    const key = 'sas';
                    const val = colMassValues[key] ?? 80;

                    return (
                      <th className="p-1 border-r border-slate-300 bg-slate-100 text-center">
                        <div className="flex items-center justify-center gap-0.5 mx-auto">
                          <input
                            type="number"
                            min={0}
                            max={100}
                            value={val}
                            onChange={(e) => setColMassValues(prev => ({ ...prev, [key]: parseInt(e.target.value, 10) || 0 }))}
                            onKeyDown={(e) => {
                              if (e.key === 'Enter') handleApplyMassColumn(key);
                            }}
                            title="Nilai masal SAS"
                            className="w-10 px-1 py-0.5 text-center font-black text-[11px] tabular-nums rounded bg-white border border-slate-300 text-slate-900 focus:outline-none focus:ring-1 focus:ring-indigo-500"
                          />
                          <button
                            onClick={() => handleApplyMassColumn(key)}
                            title={`Terapkan ${val} ke seluruh siswa di SAS`}
                            className="p-1 bg-slate-800 hover:bg-slate-900 text-white rounded cursor-pointer transition-colors shadow-2xs"
                          >
                            <Check className="w-3 h-3" />
                          </button>
                        </div>
                      </th>
                    );
                  })()}

                {/* NA & Action column empty header cells */}
                <th colSpan={2} className="p-1 bg-slate-100 border-slate-300"></th>
              </tr>
            </thead>

            <tbody className="divide-y divide-slate-200 bg-white">
              {myStudents.map((st, idx) => {
                const calc = getStudentCalculations(st.id);
                let colTracker = 0;

                return (
                  <tr key={st.id} className="group hover:bg-slate-50 transition-colors">
                    <td className="sticky left-0 z-10 bg-white group-hover:bg-slate-50 p-2.5 font-bold text-slate-500 border-r border-slate-200 tabular-nums w-[44px] min-w-[44px] max-w-[44px]">
                      {idx + 1}
                    </td>
                    <td className="sticky left-[44px] z-10 bg-white group-hover:bg-slate-50 p-2.5 text-left font-bold text-slate-800 border-r border-slate-200 pl-3 min-w-[175px] max-w-[210px] shadow-[4px_0_8px_-2px_rgba(15,23,42,0.08)]">
                      <span className="block truncate" title={st.name}>
                        {st.name}
                      </span>
                    </td>
                    <td className="p-2.5 font-mono tabular-nums text-slate-600 font-bold border-r border-slate-200 text-[11px]">
                      {st.nisn}
                    </td>

                    {/* Formatif TP Score Cells */}
                    {showFormatif &&
                      Array.from({ length: lmCount }).map((_, i) => {
                        const lm = i + 1;
                        const count = getTpCount(lm);
                        return Array.from({ length: count }).map((__, j) => {
                          const tp = j + 1;
                          const cellKey = `fmt_${st.id}_lm${lm}_tp${tp}`;
                          const val = scoreMatrix[cellKey] ?? 85;
                          const isUnderKktp = val < currentSubject.kktp;
                          const colIdx = colTracker++;

                          return (
                            <td key={cellKey} className="p-1 border-r border-slate-200">
                              <input
                                type="number"
                                min={0}
                                max={100}
                                onWheel={(e) => e.currentTarget.blur()}
                                value={val}
                                data-student-idx={idx}
                                data-col-idx={colIdx}
                                onKeyDown={(e) => handleTableKeyDown(e, idx, colIdx)}
                                onChange={(e) => handleScoreChange(cellKey, parseInt(e.target.value, 10))}
                                className={`w-14 px-1 py-1 text-center font-extrabold text-xs tabular-nums rounded-lg transition-all focus:outline-none focus:ring-2 ${
                                  isUnderKktp
                                    ? 'bg-rose-100 border-2 border-rose-400 text-rose-700 shadow-xs'
                                    : 'bg-white border border-slate-200 text-slate-800 focus:border-indigo-500'
                                }`}
                              />
                            </td>
                          );
                        });
                      })}

                    {/* Sumatif AH Score Cells */}
                    {showSumatif &&
                      Array.from({ length: lmCount }).map((_, i) => {
                        const ah = i + 1;
                        const cellKey = `smt_${st.id}_ah${ah}`;
                        const val = scoreMatrix[cellKey] ?? 82;
                        const isUnderKktp = val < currentSubject.kktp;
                        const colIdx = (showFormatif ? totalFormatifCols : 0) + i;

                        return (
                          <td key={cellKey} className="p-1 border-r border-slate-200 bg-sky-50/20">
                            <input
                              type="number"
                              min={0}
                              max={100}
                              onWheel={(e) => e.currentTarget.blur()}
                              value={val}
                              data-student-idx={idx}
                              data-col-idx={colIdx}
                              onKeyDown={(e) => handleTableKeyDown(e, idx, colIdx)}
                              onChange={(e) => handleScoreChange(cellKey, parseInt(e.target.value, 10))}
                              className={`w-14 px-1 py-1 text-center font-extrabold text-xs tabular-nums rounded-lg transition-all focus:outline-none focus:ring-2 ${
                                isUnderKktp
                                  ? 'bg-rose-100 border-2 border-rose-400 text-rose-700 shadow-xs'
                                  : 'bg-white border border-slate-200 text-sky-950 focus:border-sky-500'
                              }`}
                            />
                          </td>
                        );
                      })}

                    {/* SAS Score Cell */}
                    {showSas && (
                      <td className="p-1 border-r border-slate-200 bg-slate-50/60">
                        {(() => {
                          const cellKey = `sas_${st.id}`;
                          const val = scoreMatrix[cellKey] ?? 80;
                          const isUnderKktp = val < currentSubject.kktp;
                          const colIdx = (showFormatif ? totalFormatifCols : 0) + (showSumatif ? lmCount : 0);

                          return (
                            <input
                              type="number"
                              min={0}
                              max={100}
                              onWheel={(e) => e.currentTarget.blur()}
                              value={val}
                              data-student-idx={idx}
                              data-col-idx={colIdx}
                              onKeyDown={(e) => handleTableKeyDown(e, idx, colIdx)}
                              onChange={(e) => handleScoreChange(cellKey, parseInt(e.target.value, 10))}
                              className={`w-14 px-1 py-1 text-center font-extrabold text-xs tabular-nums rounded-lg transition-all focus:outline-none focus:ring-2 ${
                                isUnderKktp
                                  ? 'bg-rose-100 border-2 border-rose-400 text-rose-700 shadow-xs'
                                  : 'bg-white border border-slate-200 text-slate-900 focus:border-indigo-500'
                              }`}
                            />
                          );
                        })()}
                      </td>
                    )}

                    {/* Calculated NA (Nilai Akhir) */}
                    <td className="p-2 border-r border-slate-200 bg-slate-50 font-black text-sm tabular-nums">
                      <span
                        className={`inline-block px-2.5 py-1 rounded-xl text-xs font-black shadow-2xs ${
                          calc.isLunas
                            ? 'bg-emerald-100 text-emerald-800 border border-emerald-300'
                            : 'bg-rose-100 text-rose-800 border border-rose-300'
                        }`}
                      >
                        {calc.finalScore}
                      </span>
                    </td>

                    {/* Action Column */}
                    <td className="p-2 text-center">
                      <div className="flex items-center justify-center gap-1">
                        <button
                          onClick={() => handleResetStudentScores(st.id)}
                          title="Hapus / Reset Nilai Siswa Ini"
                          className="p-1.5 bg-rose-50 hover:bg-rose-100 text-rose-700 rounded-lg border border-rose-200 transition-colors cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
          );
        })()}
      </div>

      {/* Modal Atur Struktur LM & TP */}
      {showStructureModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl border border-slate-200 shadow-2xl w-full max-w-lg overflow-hidden">
            <div className="p-5 border-b border-slate-100 flex items-center justify-between bg-slate-50">
              <div>
                <h4 className="font-extrabold text-slate-900 text-sm flex items-center gap-2">
                  <Sliders className="w-4 h-4 text-indigo-600" />
                  Atur Struktur TP — {currentSubject.name}
                </h4>
                <p className="text-[11px] text-slate-500 mt-0.5">
                  Tentukan jumlah Tujuan Pembelajaran (TP) per Lingkup Materi ({lmCount} LM).
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowStructureModal(false)}
                className="p-1.5 text-slate-400 hover:text-slate-700 hover:bg-slate-200/70 rounded-xl transition-colors cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-5 space-y-3 max-h-[60vh] overflow-y-auto">
              {Array.from({ length: lmCount }).map((_, idx) => {
                const lm = idx + 1;
                const val = draftTpCounts[lm] ?? 0;
                const prevVal = getTpCount(lm);
                const hasHiddenScores =
                  val < prevVal &&
                  myStudents.some((st) => {
                    for (let tp = val + 1; tp <= prevVal; tp++) {
                      if ((scoreMatrix[`fmt_${st.id}_lm${lm}_tp${tp}`] ?? 0) > 0) return true;
                    }
                    return false;
                  });

                return (
                  <div
                    key={lm}
                    className="p-3.5 rounded-2xl border border-slate-200 bg-slate-50/70 flex flex-col gap-1.5"
                  >
                    <div className="flex items-center justify-between gap-3">
                      <div>
                        <span className="font-extrabold text-xs text-slate-800">Lingkup Materi {lm} (LM {lm})</span>
                        <span className="block text-[11px] text-slate-500">
                          Saat ini: {prevVal} TP
                        </span>
                      </div>

                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() =>
                            setDraftTpCounts((prev) => ({
                              ...prev,
                              [lm]: Math.max(0, (prev[lm] ?? 0) - 1),
                            }))
                          }
                          disabled={val <= 0}
                          className="w-8 h-8 rounded-xl bg-white border border-slate-200 hover:bg-slate-100 disabled:opacity-40 disabled:cursor-not-allowed flex items-center justify-center text-slate-700 cursor-pointer transition-colors"
                          title={`Kurangi TP LM ${lm}`}
                        >
                          <Minus className="w-3.5 h-3.5" />
                        </button>
                        <span className="w-14 text-center font-black text-sm text-indigo-700 tabular-nums bg-white border border-indigo-200 rounded-xl py-1">
                          {val} TP
                        </span>
                        <button
                          type="button"
                          onClick={() =>
                            setDraftTpCounts((prev) => ({
                              ...prev,
                              [lm]: Math.min(10, (prev[lm] ?? 0) + 1),
                            }))
                          }
                          disabled={val >= 10}
                          className="w-8 h-8 rounded-xl bg-indigo-600 hover:bg-indigo-700 disabled:opacity-40 disabled:cursor-not-allowed flex items-center justify-center text-white cursor-pointer transition-colors"
                          title={`Tambah TP LM ${lm}`}
                        >
                          <Plus className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>

                    {hasHiddenScores && (
                      <div className="flex items-center gap-1.5 text-[11px] font-semibold text-amber-700 bg-amber-50 border border-amber-200 rounded-lg px-2.5 py-1">
                        <AlertTriangle className="w-3.5 h-3.5 shrink-0 text-amber-600" />
                        <span>Nilai TP yang sudah terisi di atas TP {val} akan disembunyikan.</span>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>

            <div className="p-4 border-t border-slate-100 bg-slate-50 flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => setShowStructureModal(false)}
                className="px-4 py-2 rounded-xl border border-slate-200 bg-white hover:bg-slate-100 text-slate-700 font-bold text-xs transition-colors cursor-pointer"
              >
                Batal
              </button>
              <button
                type="button"
                onClick={handleSaveStructureModal}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-extrabold text-xs shadow-xs transition-colors cursor-pointer"
              >
                <Lock className="w-3.5 h-3.5" />
                Simpan & Kunci Struktur
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
