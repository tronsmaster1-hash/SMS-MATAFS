import { SafeImage } from '../components/SafeImage';
import { SchoolContext, Student } from '../types';

interface SchoolComplianceScreenProps {
  school: SchoolContext;
  students: Student[];
  onVerifyStudentPhoto: (studentId: string) => void;
}

export function SchoolComplianceScreen({
  school,
  students,
  onVerifyStudentPhoto,
}: SchoolComplianceScreenProps) {
  const pendingStudents = students.filter((s) => !s.photoCompliant);
  const verifiedStudentsCount = 1412 - (3 - pendingStudents.length); // Anchored around canonical 1,412 / 1,420
  const adjustedVerified = Math.min(1420, 1412 + (4 - pendingStudents.length));
  const compliancePct = ((adjustedVerified / 1420) * 100).toFixed(1);

  return (
    <div className="space-y-5">
      <section className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
        <div>
          <p className="text-[12px] font-medium text-on-surface-variant">
            {school.name} · EMIS {school.emisCode} · Code {school.schoolCode}
          </p>
          <h1 className="font-display text-[24px] font-bold text-on-surface tracking-tight mt-0.5">
            School Profile, Crest &amp; Photo Compliance
          </h1>
        </div>
        <span className="text-[12px] font-semibold text-primary">
          SIS Biometric Sync Active · {school.academicYear}
        </span>
      </section>

      {/* Hero: Crest + Campus */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
        <div className="lg:col-span-5 bg-surface-container-lowest rounded-2xl border border-outline-variant/40 p-5 flex flex-col justify-between gap-4">
          <div className="flex items-center gap-4">
            <div className="w-20 h-20 rounded-2xl border border-outline-variant/50 bg-surface-container-low overflow-hidden shrink-0">
              <SafeImage
                src={school.crestImageUrl}
                alt="School Crest"
                fallbackText="GHS"
                className="w-full h-full object-contain p-1.5"
              />
            </div>
            <div className="min-w-0">
              <p className="text-[11px] font-bold uppercase tracking-wider text-primary">
                Verified Institutional Crest
              </p>
              <h2 className="font-display text-[19px] font-bold text-on-surface mt-0.5">
                {school.name}
              </h2>
              <p className="text-[12px] text-on-surface-variant">
                Est. {school.established} · BISE Lahore Code {school.boardCode}
              </p>
            </div>
          </div>

          <dl className="divide-y divide-outline-variant/30 text-[13px] border border-outline-variant/35 rounded-xl">
            <div className="px-4 py-2.5 flex justify-between gap-2">
              <dt className="text-on-surface-variant">District / Tehsil</dt>
              <dd className="font-semibold text-on-surface">
                {school.district} · {school.tehsil}
              </dd>
            </div>
            <div className="px-4 py-2.5 flex justify-between gap-2">
              <dt className="text-on-surface-variant">Union Council</dt>
              <dd className="font-medium text-on-surface">{school.unionCouncil}</dd>
            </div>
            <div className="px-4 py-2.5 flex justify-between gap-2">
              <dt className="text-on-surface-variant">Shift Schedule</dt>
              <dd className="font-medium text-on-surface">{school.shift}</dd>
            </div>
          </dl>
        </div>

        <div className="lg:col-span-7 bg-surface-container-lowest rounded-2xl border border-outline-variant/40 overflow-hidden flex flex-col">
          <div className="h-44 sm:h-52 w-full bg-surface-container-low overflow-hidden">
            <SafeImage
              src={school.campusImageUrl}
              alt={`${school.name} Campus`}
              fallbackText="GHS CAMPUS"
              className="w-full h-full object-cover"
            />
          </div>
          <div className="p-5 grid grid-cols-3 gap-3 tabular-nums">
            <div>
              <p className="text-[11px] text-on-surface-variant">Student Photos</p>
              <p className="font-display text-[20px] font-bold text-primary">
                {compliancePct}%
              </p>
              <p className="text-[11px] text-on-surface-variant">
                {verifiedStudentsCount.toLocaleString()} / 1,420
              </p>
            </div>
            <div>
              <p className="text-[11px] text-on-surface-variant">Teaching Faculty</p>
              <p className="font-display text-[20px] font-bold text-primary">100%</p>
              <p className="text-[11px] text-on-surface-variant">48 / 48 Verified</p>
            </div>
            <div>
              <p className="text-[11px] text-on-surface-variant">Support Staff</p>
              <p className="font-display text-[20px] font-bold text-primary">100%</p>
              <p className="text-[11px] text-on-surface-variant">14 / 14 Verified</p>
            </div>
          </div>
        </div>
      </section>

      {/* Pending Biometric / Photo Capture Queue */}
      <section className="bg-surface-container-lowest rounded-2xl border border-outline-variant/40 overflow-hidden">
        <div className="px-5 py-4 border-b border-outline-variant/35 flex items-center justify-between gap-3">
          <div>
            <h2 className="font-display text-[17px] font-bold text-on-surface">
              Pending Student Portrait Compliance ({pendingStudents.length})
            </h2>
            <p className="text-[12px] text-on-surface-variant">
              Students requiring white-background portrait upload for CR-80 ID card &amp; BISE registration
            </p>
          </div>
          <span className="text-[12px] font-semibold text-primary">
            {pendingStudents.length === 0 ? 'All Sampled Students Compliant' : 'Action Required'}
          </span>
        </div>

        {pendingStudents.length === 0 ? (
          <div className="px-6 py-10 text-center">
            <span className="material-symbols-outlined text-[32px] text-primary">verified</span>
            <p className="text-[14px] font-semibold text-on-surface mt-2">
              100% Portrait Compliance Achieved
            </p>
          </div>
        ) : (
          <div className="divide-y divide-outline-variant/30">
            {pendingStudents.map((s) => (
              <div
                key={s.id}
                className="px-5 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
              >
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-xl bg-surface-container text-primary font-mono text-[12px] font-bold flex items-center justify-center">
                    #{s.rollNo}
                  </div>
                  <div>
                    <p className="text-[14px] font-bold text-on-surface">{s.name}</p>
                    <p className="text-[12px] text-on-surface-variant tabular-nums">
                      s/o {s.fatherName} · Class {s.classId} · B-Form {s.bForm}
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => onVerifyStudentPhoto(s.id)}
                  className="px-4 py-2 rounded-xl bg-primary-container text-on-primary text-[12px] font-semibold hover:bg-primary min-h-[40px] inline-flex items-center gap-1.5 self-start sm:self-center"
                >
                  <span className="material-symbols-outlined text-[17px]">photo_camera</span>
                  <span>Capture &amp; Verify Portrait</span>
                </button>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
