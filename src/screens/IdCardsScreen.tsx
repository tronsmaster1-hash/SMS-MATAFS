import { useState } from 'react';
import { SafeImage } from '../components/SafeImage';
import { SchoolContext, Student, TeacherProfile } from '../types';

interface IdCardsScreenProps {
  school: SchoolContext;
  students: Student[];
  teacher: TeacherProfile;
  headmaster: TeacherProfile;
}

export function IdCardsScreen({
  school,
  students,
  teacher,
  headmaster,
}: IdCardsScreenProps) {
  const [cardType, setCardType] = useState<'student' | 'staff'>('student');
  const [cardSide, setCardSide] = useState<'front' | 'back'>('front');
  const [selectedStudentId, setSelectedStudentId] = useState<string>(students[0]?.id ?? '8A-801');
  const [selectedStaffId, setSelectedStaffId] = useState<'teacher' | 'headmaster'>('teacher');
  const [sheetView, setSheetView] = useState<'single' | 'a4-grid'>('single');

  const activeStudent = students.find((s) => s.id === selectedStudentId) ?? students[0];
  const activeStaff = selectedStaffId === 'headmaster' ? headmaster : teacher;

  const a4BatchStudents = students.slice(0, 8);

  return (
    <div className="space-y-5">
      <section className="no-print flex flex-col lg:flex-row lg:items-end justify-between gap-3">
        <div>
          <p className="text-[12px] font-medium text-on-surface-variant">
            {school.name} · EMIS {school.emisCode} · CR-80 Standard (85.6 × 54mm)
          </p>
          <h1 className="font-display text-[24px] font-bold text-on-surface tracking-tight mt-0.5">
            Printable Student &amp; Staff ID Cards
          </h1>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          <div className="inline-flex p-1 rounded-xl bg-surface-container-low border border-outline-variant/40">
            <button
              type="button"
              onClick={() => setSheetView('single')}
              className={`px-3 py-1.5 rounded-lg text-[12px] font-semibold min-h-[38px] ${
                sheetView === 'single'
                  ? 'bg-primary-container text-on-primary'
                  : 'text-on-surface-variant'
              }`}
            >
              Single Card Preview
            </button>
            <button
              type="button"
              onClick={() => setSheetView('a4-grid')}
              className={`px-3 py-1.5 rounded-lg text-[12px] font-semibold min-h-[38px] ${
                sheetView === 'a4-grid'
                  ? 'bg-primary-container text-on-primary'
                  : 'text-on-surface-variant'
              }`}
            >
              A4 Sheet (2×4 Batch)
            </button>
          </div>
          <button
            type="button"
            onClick={() => window.print()}
            className="px-4 py-2 rounded-xl bg-primary-container text-on-primary text-[12px] font-semibold min-h-[44px] inline-flex items-center gap-1.5"
          >
            <span className="material-symbols-outlined text-[17px]">print</span>
            <span>Print {sheetView === 'a4-grid' ? 'A4 8-Card Sheet' : 'ID Card'}</span>
          </button>
        </div>
      </section>

      {sheetView === 'single' ? (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
          {/* Controls */}
          <section className="no-print lg:col-span-5 bg-surface-container-lowest rounded-2xl border border-outline-variant/40 p-5 space-y-4">
            <h2 className="font-display text-[16px] font-bold text-on-surface">
              Card Configuration
            </h2>

            <div className="grid grid-cols-2 gap-1 p-1 rounded-xl bg-surface-container-low border border-outline-variant/40">
              <button
                type="button"
                onClick={() => setCardType('student')}
                className={`py-2 rounded-lg text-[12px] font-semibold min-h-[40px] ${
                  cardType === 'student'
                    ? 'bg-primary-container text-on-primary'
                    : 'text-on-surface-variant'
                }`}
              >
                Student Card
              </button>
              <button
                type="button"
                onClick={() => setCardType('staff')}
                className={`py-2 rounded-lg text-[12px] font-semibold min-h-[40px] ${
                  cardType === 'staff'
                    ? 'bg-primary-container text-on-primary'
                    : 'text-on-surface-variant'
                }`}
              >
                Faculty / Staff Card
              </button>
            </div>

            {cardType === 'student' ? (
              <label className="block">
                <span className="text-[12px] font-semibold text-on-surface-variant">
                  Select Student
                </span>
                <select
                  value={activeStudent.id}
                  onChange={(e) => setSelectedStudentId(e.target.value)}
                  className="mt-1 w-full px-3 py-2.5 rounded-xl bg-surface-container-low border border-outline-variant/50 text-[13px] min-h-[44px]"
                >
                  {students.map((s) => (
                    <option key={s.id} value={s.id}>
                      Roll #{s.rollNo} · {s.name} ({s.classId})
                    </option>
                  ))}
                </select>
              </label>
            ) : (
              <label className="block">
                <span className="text-[12px] font-semibold text-on-surface-variant">
                  Select Staff Member
                </span>
                <select
                  value={selectedStaffId}
                  onChange={(e) => setSelectedStaffId(e.target.value as 'teacher' | 'headmaster')}
                  className="mt-1 w-full px-3 py-2.5 rounded-xl bg-surface-container-low border border-outline-variant/50 text-[13px] min-h-[44px]"
                >
                  <option value="teacher">
                    {teacher.name} ({teacher.employeeId} · {teacher.bps})
                  </option>
                  <option value="headmaster">
                    {headmaster.name} ({headmaster.employeeId} · {headmaster.bps})
                  </option>
                </select>
              </label>
            )}

            <div className="grid grid-cols-2 gap-1 p-1 rounded-xl bg-surface-container-low border border-outline-variant/40">
              <button
                type="button"
                onClick={() => setCardSide('front')}
                className={`py-2 rounded-lg text-[12px] font-semibold min-h-[40px] ${
                  cardSide === 'front'
                    ? 'bg-surface-container-lowest text-on-surface shadow-xs'
                    : 'text-on-surface-variant'
                }`}
              >
                Front Face
              </button>
              <button
                type="button"
                onClick={() => setCardSide('back')}
                className={`py-2 rounded-lg text-[12px] font-semibold min-h-[40px] ${
                  cardSide === 'back'
                    ? 'bg-surface-container-lowest text-on-surface shadow-xs'
                    : 'text-on-surface-variant'
                }`}
              >
                Back Face (QR / Emergency)
              </button>
            </div>
          </section>

          {/* CR-80 Card Live Preview */}
          <div className="lg:col-span-7 flex justify-center">
            <div className="print-sheet w-full max-w-[420px] aspect-[1.586/1] rounded-2xl overflow-hidden border border-outline-variant/60 bg-white shadow-md flex flex-col justify-between">
              {cardSide === 'front' ? (
                <>
                  <div className="bg-primary-container text-on-primary px-4 py-3 flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <div className="w-8 h-8 rounded-lg bg-white overflow-hidden shrink-0">
                        <SafeImage
                          src={school.crestImageUrl}
                          alt="Crest"
                          fallbackText="GHS"
                          className="w-full h-full object-contain p-0.5"
                        />
                      </div>
                      <div className="min-w-0">
                        <p className="font-display text-[12px] font-bold truncate">
                          {school.name}
                        </p>
                        <p className="text-[10px] text-primary-fixed">
                          EMIS {school.emisCode} · {school.academicYear}
                        </p>
                      </div>
                    </div>
                    <span className="font-mono text-[10px] font-bold uppercase tracking-wider shrink-0">
                      {cardType === 'student' ? 'STUDENT ID' : 'STAFF ID'}
                    </span>
                  </div>

                  <div className="p-4 flex items-center gap-4 flex-1">
                    <div className="w-20 h-24 rounded-xl overflow-hidden border border-outline-variant/60 shrink-0 bg-surface-container-low">
                      <SafeImage
                        src={cardType === 'student' ? activeStudent.photoUrl : activeStaff.photoUrl}
                        alt={cardType === 'student' ? activeStudent.name : activeStaff.name}
                        fallbackText={cardType === 'student' ? activeStudent.name : activeStaff.name}
                      />
                    </div>
                    <div className="min-w-0 flex-1 space-y-1 text-[11px]">
                      <p className="font-display text-[16px] font-bold text-on-surface truncate">
                        {cardType === 'student' ? activeStudent.name : activeStaff.name}
                      </p>
                      <p className="text-on-surface-variant truncate">
                        {cardType === 'student'
                          ? `s/o ${activeStudent.fatherName}`
                          : `${activeStaff.designation} · ${activeStaff.bps}`}
                      </p>
                      <dl className="pt-1.5 space-y-0.5 tabular-nums">
                        <div className="flex justify-between gap-2">
                          <dt className="text-on-surface-variant">
                            {cardType === 'student' ? 'Roll / Class' : 'Employee ID'}
                          </dt>
                          <dd className="font-mono font-bold text-primary">
                            {cardType === 'student'
                              ? `#${activeStudent.rollNo} · ${activeStudent.classId}`
                              : activeStaff.employeeId}
                          </dd>
                        </div>
                        <div className="flex justify-between gap-2">
                          <dt className="text-on-surface-variant">
                            {cardType === 'student' ? 'B-Form' : 'CNIC'}
                          </dt>
                          <dd className="font-mono font-medium">
                            {cardType === 'student' ? activeStudent.bForm : activeStaff.cnic}
                          </dd>
                        </div>
                        <div className="flex justify-between gap-2">
                          <dt className="text-on-surface-variant">Blood Group</dt>
                          <dd className="font-bold text-error">
                            {cardType === 'student'
                              ? activeStudent.bloodGroup
                              : activeStaff.bloodGroup}
                          </dd>
                        </div>
                      </dl>
                    </div>
                  </div>

                  <div className="px-4 py-2 bg-surface-container-low border-t border-outline-variant/40 flex items-center justify-between text-[10px]">
                    <span className="font-mono text-on-surface-variant">
                      {cardType === 'student'
                        ? activeStudent.admissionNo
                        : `Pers #${activeStaff.personnelNumber}`}
                    </span>
                    <span className="font-semibold text-primary">M. Tariq Mahmood · HM</span>
                  </div>
                </>
              ) : (
                <div className="p-5 flex flex-col justify-between h-full text-[11px]">
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <p className="font-display text-[13px] font-bold text-primary">
                        Emergency &amp; Institutional Verification
                      </p>
                      <p className="text-on-surface-variant mt-1">
                        Guardian / Emergency Contact:{' '}
                        <span className="font-mono font-semibold text-on-surface">
                          {cardType === 'student' ? activeStudent.guardianPhone : activeStaff.phone}
                        </span>
                      </p>
                      <p className="text-on-surface-variant mt-0.5">
                        Address:{' '}
                        <span className="text-on-surface">
                          {cardType === 'student'
                            ? activeStudent.address
                            : `${school.name}, ${school.district}`}
                        </span>
                      </p>
                    </div>
                    <div className="w-16 h-16 rounded-lg border border-outline-variant flex items-center justify-center font-mono text-[9px] text-center bg-surface-container-low shrink-0">
                      QR
                      <br />
                      {school.emisCode}
                    </div>
                  </div>

                  {/* 1D Barcode Strip */}
                  <div className="space-y-1.5">
                    <div
                      className="h-8 w-full rounded bg-repeating-linear-gradient"
                      style={{
                        backgroundImage:
                          'repeating-linear-gradient(90deg, #131b2e 0px, #131b2e 2px, transparent 2px, transparent 5px, #131b2e 5px, #131b2e 6px, transparent 6px, transparent 9px)',
                      }}
                    />
                    <div className="flex items-center justify-between font-mono text-[10px] text-on-surface-variant">
                      <span>
                        {cardType === 'student'
                          ? `${school.schoolCode}-${activeStudent.rollNo}`
                          : `${school.schoolCode}-${activeStaff.employeeId}`}
                      </span>
                      <span>Valid: {school.academicYear}</span>
                    </div>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      ) : (
        /* A4 2x4 Grid Print Sheet */
        <section className="print-sheet bg-white rounded-2xl border border-outline-variant/50 p-4 sm:p-6">
          <div className="mb-4 flex items-center justify-between border-b border-outline-variant/40 pb-2 text-[12px]">
            <span className="font-bold text-primary">
              A4 Batch Print Sheet (2×4 · 8 CR-80 Student ID Cards)
            </span>
            <span className="font-mono text-on-surface-variant">
              {school.name} · EMIS {school.emisCode}
            </span>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {a4BatchStudents.map((st) => (
              <div
                key={st.id}
                className="rounded-xl border border-outline-variant/60 overflow-hidden bg-white flex flex-col justify-between"
              >
                <div className="bg-primary-container text-on-primary px-3 py-2 flex items-center justify-between text-[11px]">
                  <span className="font-bold truncate">{school.name}</span>
                  <span className="font-mono shrink-0">#{st.rollNo}</span>
                </div>
                <div className="p-3 flex items-center gap-3 text-[11px]">
                  <div className="w-12 h-14 rounded-lg overflow-hidden border border-outline-variant/50 shrink-0">
                    <SafeImage src={st.photoUrl} alt={st.name} fallbackText={st.name} />
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="font-bold text-[13px] text-on-surface truncate">{st.name}</p>
                    <p className="text-on-surface-variant truncate">s/o {st.fatherName}</p>
                    <p className="font-mono text-[10px] text-primary mt-0.5">
                      Class {st.classId} · {st.bForm}
                    </p>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
