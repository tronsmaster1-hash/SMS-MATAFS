import { AttendanceDayRecord, AttendanceStatus, ExamLedger, Student } from '../types';

export interface GradeInfo {
  grade: string;
  passed: boolean;
  tone: 'emerald' | 'amber' | 'red' | 'muted';
}

export function calculateGrade(
  obtained: number | null,
  isAbsent: boolean,
  maxMarks: number,
  passMarks: number
): GradeInfo {
  if (isAbsent) {
    return { grade: 'AB', passed: false, tone: 'red' };
  }
  if (obtained === null || Number.isNaN(obtained)) {
    return { grade: '—', passed: false, tone: 'muted' };
  }
  const pct = (obtained / maxMarks) * 100;
  if (obtained < passMarks) {
    return { grade: 'F', passed: false, tone: 'red' };
  }
  if (pct >= 85) return { grade: 'A+', passed: true, tone: 'emerald' };
  if (pct >= 75) return { grade: 'A', passed: true, tone: 'emerald' };
  if (pct >= 65) return { grade: 'B', passed: true, tone: 'emerald' };
  if (pct >= 50) return { grade: 'C', passed: true, tone: 'amber' };
  return { grade: 'D', passed: true, tone: 'amber' };
}

export function summarizeAttendance(
  students: Student[],
  record: AttendanceDayRecord | undefined
): {
  total: number;
  present: number;
  absent: number;
  late: number;
  ratePct: number;
  submittedAt: string | null;
} {
  const total = students.length;
  if (total === 0) {
    return { total: 0, present: 0, absent: 0, late: 0, ratePct: 0, submittedAt: null };
  }

  let present = 0;
  let absent = 0;
  let late = 0;

  for (const s of students) {
    const status: AttendanceStatus = record?.statuses[s.id] ?? 'present';
    if (status === 'present') present += 1;
    else if (status === 'absent') absent += 1;
    else late += 1;
  }

  const ratePct = Math.round(((present + late) / total) * 100);
  return {
    total,
    present,
    absent,
    late,
    ratePct,
    submittedAt: record?.submittedAt ?? null,
  };
}

export function safePct(numerator: number, denominator: number): number {
  if (!Number.isFinite(denominator) || denominator <= 0) return 0;
  if (!Number.isFinite(numerator) || numerator <= 0) return 0;
  return Number(((numerator / denominator) * 100).toFixed(2));
}

export interface GenderAttendanceSummary {
  maleEnrolled: number;
  malePresent: number;
  malePct: number;
  femaleEnrolled: number;
  femalePresent: number;
  femalePct: number;
  totalEnrolled: number;
  totalPresent: number;
  totalPct: number;
  gpi: number;
}

export function computeGenderAttendanceSummary(
  students: Student[],
  record: AttendanceDayRecord | undefined
): GenderAttendanceSummary {
  let maleEnrolled = 0;
  let malePresent = 0;
  let femaleEnrolled = 0;
  let femalePresent = 0;

  for (const s of students) {
    const status: AttendanceStatus = record?.statuses[s.id] ?? 'present';
    const countedPresent = status === 'present' || status === 'late';
    if (s.gender === 'F') {
      femaleEnrolled += 1;
      if (countedPresent) femalePresent += 1;
    } else {
      maleEnrolled += 1;
      if (countedPresent) malePresent += 1;
    }
  }

  const totalEnrolled = maleEnrolled + femaleEnrolled;
  const totalPresent = malePresent + femalePresent;
  const malePct = safePct(malePresent, maleEnrolled);
  const femalePct = safePct(femalePresent, femaleEnrolled);
  const totalPct = safePct(totalPresent, totalEnrolled);
  const gpi = malePct > 0 ? Number((femalePct / malePct).toFixed(2)) : 0;

  return {
    maleEnrolled,
    malePresent,
    malePct,
    femaleEnrolled,
    femalePresent,
    femalePct,
    totalEnrolled,
    totalPresent,
    totalPct,
    gpi,
  };
}

export function summarizeExamLedger(
  students: Student[],
  ledger: ExamLedger | undefined,
  maxMarks: number,
  passMarks: number
) {
  const total = students.length;
  let enteredCount = 0;
  let absentCount = 0;
  let passCount = 0;
  let sumMarks = 0;
  let scoredCount = 0;
  let highest = 0;

  for (const s of students) {
    const entry = ledger?.marks[s.id];
    if (!entry) continue;
    if (entry.isAbsent) {
      enteredCount += 1;
      absentCount += 1;
      continue;
    }
    if (entry.obtained !== null && !Number.isNaN(entry.obtained)) {
      enteredCount += 1;
      scoredCount += 1;
      sumMarks += entry.obtained;
      if (entry.obtained > highest) highest = entry.obtained;
      if (entry.obtained >= passMarks) passCount += 1;
    }
  }

  const averageMarks = scoredCount > 0 ? Math.round((sumMarks / scoredCount) * 10) / 10 : 0;
  const averagePct = scoredCount > 0 ? Math.round((averageMarks / maxMarks) * 100) : 0;
  const passRatePct = enteredCount > 0 ? Math.round((passCount / enteredCount) * 100) : 0;

  return {
    total,
    enteredCount,
    pendingCount: total - enteredCount,
    absentCount,
    passCount,
    averageMarks,
    averagePct,
    highest,
    passRatePct,
    submittedAt: ledger?.submittedAt ?? null,
  };
}

export function downloadCsv(filename: string, rows: string[][]) {
  const csvContent = rows
    .map((row) =>
      row
        .map((cell) => {
          const safe = String(cell ?? '').replace(/"/g, '""');
          return `"${safe}"`;
        })
        .join(',')
    )
    .join('\n');

  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.setAttribute('download', filename);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}
