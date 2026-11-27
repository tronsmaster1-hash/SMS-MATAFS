import { useMemo, useState } from 'react';
import { SafeImage } from '../components/SafeImage';
import { ASSETS, TODAY_DATE } from '../data/seedData';
import {
  AdmissionClassLevel,
  AdmissionFormRecord,
  SchoolContext,
  SpecialSubjectGroup,
  Student,
  TeacherProfile,
} from '../types';

interface AdmissionFormScreenProps {
  school: SchoolContext;
  headmaster: TeacherProfile;
  students: Student[];
  savedAdmissions: AdmissionFormRecord[];
  onSaveAdmission: (
    record: Omit<AdmissionFormRecord, 'id' | 'savedAt'>,
    alsoEnrollStudent: boolean
  ) => void;
  onShowToast: (msg: string) => void;
}

const ALL_CLASS_LEVELS: AdmissionClassLevel[] = [
  '1st',
  '2nd',
  '3rd',
  '4th',
  '5th',
  '6th',
  '7th',
  '8th',
  '9th',
  '10th',
  '11th',
  '12th',
];

const SENIOR_CLASSES = new Set<AdmissionClassLevel>(['9th', '10th', '11th', '12th']);

export function isClassNinthOrAbove(level: AdmissionClassLevel): boolean {
  return SENIOR_CLASSES.has(level);
}

const COMPULSORY_BY_LEVEL: Record<'primary' | 'middle' | 'matric' | 'inter', string[]> = {
  primary: ['English', 'Urdu', 'Mathematics', 'General Knowledge', 'Islamiyat', 'Nazra Quran'],
  middle: [
    'English',
    'Urdu',
    'Mathematics',
    'General Science',
    'History & Geography',
    'Computer Science',
    'Islamiyat',
  ],
  matric: [
    'English',
    'Urdu',
    'Mathematics (Comp.)',
    'Islamiyat',
    'Pakistan Studies',
    'Tarjuma-tul-Quran',
  ],
  inter: ['English', 'Urdu', 'Islamiyat / Ethics', 'Pakistan Studies', 'Tarjuma-tul-Quran'],
};

const SPECIAL_GROUP_DEFAULTS: Record<SpecialSubjectGroup, string[]> = {
  'Science - Bio': ['Biology', 'Physics', 'Chemistry'],
  'Science - CS': ['Computer Science', 'Physics', 'Chemistry'],
  Humanities: ['General Mathematics', 'General Science', 'Education', 'Civics'],
  'Pre-Medical': ['Biology', 'Physics', 'Chemistry'],
  'Pre-Engineering': ['Mathematics (Elective)', 'Physics', 'Chemistry'],
  ICS: ['Computer Science', 'Mathematics (Elective)', 'Statistics'],
};

const ALL_ELECTIVE_OPTIONS = [
  'Biology',
  'Physics',
  'Chemistry',
  'Computer Science',
  'Mathematics (Elective)',
  'Statistics',
  'Economics',
  'General Mathematics',
  'General Science',
  'Education',
  'Civics',
  'Islamic Studies (Elective)',
  'Home Economics',
  'Geography',
];

function getTierForClass(level: AdmissionClassLevel): 'primary' | 'middle' | 'matric' | 'inter' {
  if (['1st', '2nd', '3rd', '4th', '5th'].includes(level)) return 'primary';
  if (['6th', '7th', '8th'].includes(level)) return 'middle';
  if (['9th', '10th'].includes(level)) return 'matric';
  return 'inter';
}

function formatCnicInput(raw: string): string {
  const digits = raw.replace(/\D/g, '').slice(0, 13);
  if (digits.length <= 5) return digits;
  if (digits.length <= 12) return `${digits.slice(0, 5)}-${digits.slice(5)}`;
  return `${digits.slice(0, 5)}-${digits.slice(5, 12)}-${digits.slice(12)}`;
}

function formatWhatsappInput(raw: string): string {
  const digits = raw.replace(/\D/g, '');
  if (digits.startsWith('92')) {
    const local = digits.slice(2, 12);
    if (local.length <= 3) return `+92 ${local}`;
    return `+92 ${local.slice(0, 3)}-${local.slice(3)}`;
  }
  const local = digits.slice(0, 11);
  if (local.length <= 4) return local;
  return `${local.slice(0, 4)}-${local.slice(4)}`;
}

function isValidCnic(val: string): boolean {
  return /^\d{5}-\d{7}-\d$/.test(val.trim());
}

function isValidWhatsapp(val: string): boolean {
  const trimmed = val.trim();
  return /^03\d{2}-\d{7}$/.test(trimmed) || /^\+92\s?3\d{2}-\d{7}$/.test(trimmed);
}

function formatReadableDate(isoDate: string): string {
  if (!isoDate) return '—';
  const parsed = new Date(`${isoDate}T00:00:00`);
  if (Number.isNaN(parsed.getTime())) return isoDate;
  return parsed.toLocaleDateString('en-GB', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
}

function nextRegistrationCode(existingCount: number): string {
  const seq = String(existingCount + 1).padStart(4, '0');
  return `REG-2026-${seq}`;
}

function nextEnrolmentCode(schoolCode: string, existingCount: number): string {
  const seq = String(existingCount + 1).padStart(3, '0');
  return `${schoolCode}/2026/${seq}`;
}

export function AdmissionFormScreen({
  school,
  headmaster,
  students,
  savedAdmissions,
  onSaveAdmission,
  onShowToast,
}: AdmissionFormScreenProps) {
  const [registrationNo, setRegistrationNo] = useState<string>(() =>
    nextRegistrationCode(savedAdmissions.length)
  );
  const [schoolEnrolmentNo, setSchoolEnrolmentNo] = useState<string>(() =>
    nextEnrolmentCode(school.schoolCode, savedAdmissions.length)
  );
  const [admissionDate, setAdmissionDate] = useState<string>(TODAY_DATE);

  const [studentName, setStudentName] = useState<string>('Ahmed Raza');
  const [fatherName, setFatherName] = useState<string>('Muhammad Yousaf');
  const [dob, setDob] = useState<string>('2012-03-14');
  const [bForm, setBForm] = useState<string>('35202-4418291-5');
  const [fatherCnic, setFatherCnic] = useState<string>('35202-4418290-3');
  const [caste, setCaste] = useState<string>('Arain');
  const [homeAddress, setHomeAddress] = useState<string>(
    'House 14, Street 3, Mozang Chungi, Lahore'
  );
  const [whatsappNumber, setWhatsappNumber] = useState<string>('0300-4418291');
  const [previousSchool, setPreviousSchool] = useState<string>(
    'Govt Primary School No. 2, Mozang'
  );
  const [photoUrl, setPhotoUrl] = useState<string>(ASSETS.ahmedRaza);

  const [classLevel, setClassLevel] = useState<AdmissionClassLevel>('8th');
  const [section, setSection] = useState<string>('A');
  const [subjects, setSubjects] = useState<string[]>(COMPULSORY_BY_LEVEL.middle);
  const [specialGroup, setSpecialGroup] = useState<SpecialSubjectGroup>('Science - Bio');
  const [electiveSubjects, setElectiveSubjects] = useState<string[]>(
    SPECIAL_GROUP_DEFAULTS['Science - Bio']
  );
  const [alsoEnrollStudent, setAlsoEnrollStudent] = useState<boolean>(true);
  const [validationError, setValidationError] = useState<string | null>(null);

  const showSpecialColumn = isClassNinthOrAbove(classLevel);
  const bFormValid = isValidCnic(bForm);
  const fatherCnicValid = isValidCnic(fatherCnic);
  const whatsappValid = isValidWhatsapp(whatsappNumber);

  const availableSubjectsForTier = useMemo(() => {
    const tier = getTierForClass(classLevel);
    return COMPULSORY_BY_LEVEL[tier];
  }, [classLevel]);

  const handleClassChange = (nextClass: AdmissionClassLevel) => {
    setClassLevel(nextClass);
    const tier = getTierForClass(nextClass);
    setSubjects(COMPULSORY_BY_LEVEL[tier]);
    if (isClassNinthOrAbove(nextClass)) {
      const nextGroup: SpecialSubjectGroup =
        nextClass === '11th' || nextClass === '12th'
          ? specialGroup === 'Science - Bio'
            ? 'Pre-Medical'
            : specialGroup === 'Science - CS'
              ? 'ICS'
              : specialGroup
          : specialGroup === 'Pre-Medical'
            ? 'Science - Bio'
            : specialGroup === 'Pre-Engineering' || specialGroup === 'ICS'
              ? 'Science - CS'
              : specialGroup;
      setSpecialGroup(nextGroup);
      setElectiveSubjects(SPECIAL_GROUP_DEFAULTS[nextGroup]);
    }
  };

  const handleSpecialGroupChange = (nextGroup: SpecialSubjectGroup) => {
    setSpecialGroup(nextGroup);
    setElectiveSubjects(SPECIAL_GROUP_DEFAULTS[nextGroup]);
  };

  const handleToggleSubject = (subj: string) => {
    setSubjects((prev) =>
      prev.includes(subj) ? prev.filter((s) => s !== subj) : [...prev, subj]
    );
  };

  const handleToggleElective = (subj: string) => {
    setElectiveSubjects((prev) =>
      prev.includes(subj) ? prev.filter((s) => s !== subj) : [...prev, subj]
    );
  };

  const handlePhotoUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 3 * 1024 * 1024) {
      onShowToast('Please choose a portrait image smaller than 3 MB');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setPhotoUrl(reader.result);
        onShowToast('Student passport photograph attached to form');
      }
    };
    reader.readAsDataURL(file);
  };

  const handleStartNewForm = () => {
    const nextReg = nextRegistrationCode(savedAdmissions.length);
    const nextEnr = nextEnrolmentCode(school.schoolCode, savedAdmissions.length);
    setRegistrationNo(nextReg);
    setSchoolEnrolmentNo(nextEnr);
    setAdmissionDate(TODAY_DATE);
    setStudentName('');
    setFatherName('');
    setDob('2012-01-15');
    setBForm('');
    setFatherCnic('');
    setCaste('');
    setHomeAddress('');
    setWhatsappNumber('');
    setPreviousSchool('');
    setPhotoUrl('');
    setClassLevel('8th');
    setSection('A');
    setSubjects(COMPULSORY_BY_LEVEL.middle);
    setValidationError(null);
    onShowToast(`Initialized blank Admission Form (${nextReg})`);
  };

  const handleLoadSaved = (rec: AdmissionFormRecord) => {
    setRegistrationNo(rec.registrationNo);
    setSchoolEnrolmentNo(rec.schoolEnrolmentNo);
    setAdmissionDate(rec.admissionDate);
    setStudentName(rec.studentName);
    setFatherName(rec.fatherName);
    setDob(rec.dob);
    setBForm(rec.bForm);
    setFatherCnic(rec.fatherCnic);
    setCaste(rec.caste);
    setHomeAddress(rec.homeAddress);
    setWhatsappNumber(rec.whatsappNumber);
    setPreviousSchool(rec.previousSchool ?? '');
    setPhotoUrl(rec.photoUrl ?? '');
    setClassLevel(rec.classLevel);
    setSection(rec.section);
    setSubjects(rec.subjects);
    if (rec.specialGroup) setSpecialGroup(rec.specialGroup);
    setElectiveSubjects(rec.electiveSubjects);
    setValidationError(null);
    onShowToast(`Loaded Admission Form ${rec.registrationNo} (${rec.studentName})`);
  };

  const handleLoadExistingStudent = (studentId: string) => {
    const st = students.find((s) => s.id === studentId);
    if (!st) return;
    const gradeMatch = st.classId.match(/^(\d+)/);
    const num = gradeMatch ? Number(gradeMatch[1]) : 8;
    const mappedLevel: AdmissionClassLevel =
      num === 8 ? '8th' : num === 9 ? '9th' : num === 10 ? '10th' : '8th';
    const secPart = st.classId.split('-')[1] ?? 'A';

    setRegistrationNo(nextRegistrationCode(savedAdmissions.length));
    setSchoolEnrolmentNo(st.admissionNo);
    setAdmissionDate(TODAY_DATE);
    setStudentName(st.name);
    setFatherName(st.fatherName);
    setDob('2012-03-14');
    setBForm(st.bForm);
    setFatherCnic(st.fatherCnic);
    setCaste('Arain');
    setHomeAddress(st.address);
    setWhatsappNumber(st.guardianPhone);
    setPreviousSchool(st.previousSchool);
    setPhotoUrl(st.photoUrl ?? '');
    handleClassChange(mappedLevel);
    setSection(secPart);
    setValidationError(null);
    onShowToast(`Pre-filled Admission Form for ${st.name}`);
  };

  const handleSaveSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!studentName.trim() || !fatherName.trim()) {
      setValidationError('Student Name and Father Name are required.');
      return;
    }
    if (!isValidCnic(bForm)) {
      setValidationError('B-Form Number must follow standard 13-digit format: 35202-1234567-1.');
      return;
    }
    if (!isValidCnic(fatherCnic)) {
      setValidationError('Father CNIC must follow standard 13-digit format: 35202-1234567-1.');
      return;
    }
    if (!isValidWhatsapp(whatsappNumber)) {
      setValidationError('WhatsApp Number must follow Pakistani mobile format: 0300-1234567.');
      return;
    }
    if (!caste.trim() || !homeAddress.trim()) {
      setValidationError('Caste and Home Address are required.');
      return;
    }

    setValidationError(null);
    onSaveAdmission(
      {
        registrationNo,
        schoolEnrolmentNo: schoolEnrolmentNo.trim() || nextEnrolmentCode(school.schoolCode, savedAdmissions.length),
        admissionDate,
        studentName: studentName.trim(),
        fatherName: fatherName.trim(),
        dob,
        bForm: bForm.trim(),
        fatherCnic: fatherCnic.trim(),
        caste: caste.trim(),
        homeAddress: homeAddress.trim(),
        whatsappNumber: whatsappNumber.trim(),
        classLevel,
        section,
        subjects: subjects.length > 0 ? subjects : availableSubjectsForTier,
        specialGroup: showSpecialColumn ? specialGroup : undefined,
        electiveSubjects: showSpecialColumn ? electiveSubjects : [],
        photoUrl: photoUrl || undefined,
        previousSchool: previousSchool.trim() || undefined,
        schoolEmisCode: school.emisCode,
      },
      alsoEnrollStudent
    );

    const nextCount = savedAdmissions.length + 1;
    setRegistrationNo(nextRegistrationCode(nextCount));
    setSchoolEnrolmentNo(nextEnrolmentCode(school.schoolCode, nextCount));
  };

  return (
    <div className="space-y-5">
      {/* Top Action Bar (Hidden in Print) */}
      <section className="no-print flex flex-col lg:flex-row lg:items-end justify-between gap-3">
        <div>
          <p className="text-[12px] font-medium text-primary">
            {school.name} · EMIS {school.emisCode} · Code {school.schoolCode} · {school.academicYear}
          </p>
          <h1 className="font-display text-[24px] font-bold text-on-surface tracking-tight mt-0.5">
            Print-Ready A4 Student Admission Form
          </h1>
          <p className="text-[12px] text-on-surface-variant mt-0.5">
            Auto-generated Registration No., Pakistani B-Form/CNIC/WhatsApp validation, conditional
            Class 9th+ electives &amp; single-page A4 print layout
          </p>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          <select
            aria-label="Pre-fill from existing student"
            defaultValue=""
            onChange={(e) => {
              if (e.target.value) handleLoadExistingStudent(e.target.value);
            }}
            className="px-3 py-2 rounded-xl bg-surface-container-lowest border border-outline-variant/60 text-[12px] font-semibold text-on-surface min-h-[42px]"
          >
            <option value="">Load Existing Student...</option>
            {students.slice(0, 12).map((s) => (
              <option key={s.id} value={s.id}>
                {s.name} (Roll #{s.rollNo} · {s.classId})
              </option>
            ))}
          </select>

          <button
            type="button"
            onClick={handleStartNewForm}
            className="px-3.5 py-2 rounded-xl bg-surface-container-lowest border border-outline-variant/60 text-on-surface text-[12px] font-semibold hover:bg-surface-container-low min-h-[42px] inline-flex items-center gap-1.5"
          >
            <span className="material-symbols-outlined text-[17px]">add_circle</span>
            <span>New Auto Reg #</span>
          </button>

          <button
            type="button"
            onClick={() => window.print()}
            className="px-4 py-2 rounded-xl bg-primary-container text-on-primary text-[12px] font-semibold hover:bg-primary min-h-[42px] inline-flex items-center gap-1.5 shadow-[0_2px_6px_rgba(6,95,70,0.2)]"
          >
            <span className="material-symbols-outlined text-[17px]">print</span>
            <span>Print A4 Admission Form</span>
          </button>
        </div>
      </section>

      {/* Main Workspace: Interactive Editor (No-Print) + Live Print-Ready A4 Sheet */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-start">
        {/* LEFT: Interactive Admission Form Controls (Hidden when printing) */}
        <form
          onSubmit={handleSaveSubmit}
          className="no-print xl:col-span-5 bg-surface-container-lowest rounded-2xl border border-outline-variant/45 p-5 space-y-4 shadow-[0_1px_4px_rgba(19,27,46,0.04)]"
        >
          <div className="flex items-center justify-between border-b border-outline-variant/35 pb-3">
            <div>
              <h2 className="font-display text-[16px] font-bold text-on-surface">
                Admission Form Entry
              </h2>
              <p className="text-[11px] text-on-surface-variant">
                Live syncs to A4 print sheet on the right
              </p>
            </div>
            <span className="font-mono text-[12px] font-bold text-primary bg-primary-fixed/45 px-2.5 py-1 rounded-lg">
              {registrationNo}
            </span>
          </div>

          {/* Auto Registration, Enrolment & Date */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
            <label className="block">
              <span className="text-[11px] font-semibold text-on-surface-variant">
                Auto Registration No.
              </span>
              <input
                type="text"
                value={registrationNo}
                readOnly
                className="mt-1 w-full px-3 py-2 rounded-xl bg-surface-container border border-outline-variant/50 font-mono text-[12px] font-bold text-primary min-h-[42px]"
              />
            </label>
            <label className="block">
              <span className="text-[11px] font-semibold text-on-surface-variant">
                School Enrolment No.
              </span>
              <input
                type="text"
                value={schoolEnrolmentNo}
                onChange={(e) => setSchoolEnrolmentNo(e.target.value)}
                placeholder={`${school.schoolCode}/2026/001`}
                className="mt-1 w-full px-3 py-2 rounded-xl bg-surface-container-low border border-outline-variant/50 font-mono text-[12px] min-h-[42px]"
              />
            </label>
            <label className="block">
              <span className="text-[11px] font-semibold text-on-surface-variant">
                Admission Date
              </span>
              <input
                type="date"
                value={admissionDate}
                onChange={(e) => setAdmissionDate(e.target.value)}
                className="mt-1 w-full px-3 py-2 rounded-xl bg-surface-container-low border border-outline-variant/50 text-[12px] min-h-[42px]"
              />
            </label>
          </div>

          {/* Student Photo Upload & Preview Controls */}
          <div className="p-3 rounded-xl bg-surface-container-low/75 border border-outline-variant/40 flex items-center justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              <div className="w-12 h-14 rounded-lg border border-outline-variant bg-white overflow-hidden shrink-0 flex items-center justify-center">
                {photoUrl ? (
                  <SafeImage
                    src={photoUrl}
                    alt={studentName || 'Student Passport Photo'}
                    fallbackText="PHOTO"
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <span className="material-symbols-outlined text-[20px] text-outline">
                    person
                  </span>
                )}
              </div>
              <div className="min-w-0">
                <p className="text-[12px] font-bold text-on-surface">
                  Student Passport Photo
                </p>
                <p className="text-[11px] text-on-surface-variant">
                  35×45 mm print frame · Blue/White background
                </p>
              </div>
            </div>
            <div className="flex items-center gap-1.5 shrink-0">
              <label className="cursor-pointer px-3 py-2 rounded-lg bg-primary-container text-on-primary text-[11px] font-semibold hover:bg-primary min-h-[36px] inline-flex items-center gap-1">
                <span className="material-symbols-outlined text-[15px]">upload</span>
                <span>Upload</span>
                <input
                  type="file"
                  accept="image/*"
                  onChange={handlePhotoUpload}
                  className="sr-only"
                />
              </label>
              {photoUrl && (
                <button
                  type="button"
                  onClick={() => setPhotoUrl('')}
                  className="px-2.5 py-2 rounded-lg bg-surface-container text-on-surface-variant text-[11px] font-semibold hover:text-error min-h-[36px]"
                >
                  Clear
                </button>
              )}
            </div>
          </div>

          {/* Student & Parent Particulars */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <label className="block">
              <span className="text-[12px] font-semibold text-on-surface-variant">
                Student Name *
              </span>
              <input
                type="text"
                required
                value={studentName}
                onChange={(e) => setStudentName(e.target.value)}
                placeholder="Full name as per B-Form"
                className="mt-1 w-full px-3 py-2 rounded-xl bg-surface-container-low border border-outline-variant/50 text-[13px] min-h-[42px]"
              />
            </label>
            <label className="block">
              <span className="text-[12px] font-semibold text-on-surface-variant">
                Father Name *
              </span>
              <input
                type="text"
                required
                value={fatherName}
                onChange={(e) => setFatherName(e.target.value)}
                placeholder="Father's full name"
                className="mt-1 w-full px-3 py-2 rounded-xl bg-surface-container-low border border-outline-variant/50 text-[13px] min-h-[42px]"
              />
            </label>

            <label className="block">
              <span className="text-[12px] font-semibold text-on-surface-variant">
                Date of Birth *
              </span>
              <input
                type="date"
                required
                value={dob}
                onChange={(e) => setDob(e.target.value)}
                className="mt-1 w-full px-3 py-2 rounded-xl bg-surface-container-low border border-outline-variant/50 text-[13px] min-h-[42px]"
              />
            </label>

            <label className="block">
              <span className="text-[12px] font-semibold text-on-surface-variant">Caste *</span>
              <input
                type="text"
                required
                value={caste}
                onChange={(e) => setCaste(e.target.value)}
                placeholder="e.g., Arain, Rajput, Malik"
                className="mt-1 w-full px-3 py-2 rounded-xl bg-surface-container-low border border-outline-variant/50 text-[13px] min-h-[42px]"
              />
            </label>

            <label className="block">
              <span className="text-[12px] font-semibold text-on-surface-variant flex items-center justify-between">
                <span>B-Form Number *</span>
                <span
                  className={`text-[10px] font-mono ${
                    bForm.length === 0
                      ? 'text-on-surface-variant'
                      : bFormValid
                        ? 'text-primary'
                        : 'text-error'
                  }`}
                >
                  {bForm.length === 0 ? 'XXXXX-XXXXXXX-X' : bFormValid ? 'Valid' : '13 digits'}
                </span>
              </span>
              <input
                type="text"
                required
                value={bForm}
                onChange={(e) => setBForm(formatCnicInput(e.target.value))}
                placeholder="35202-4418291-5"
                className="mt-1 w-full px-3 py-2 rounded-xl bg-surface-container-low border border-outline-variant/50 font-mono text-[13px] min-h-[42px]"
              />
            </label>

            <label className="block">
              <span className="text-[12px] font-semibold text-on-surface-variant flex items-center justify-between">
                <span>Father CNIC *</span>
                <span
                  className={`text-[10px] font-mono ${
                    fatherCnic.length === 0
                      ? 'text-on-surface-variant'
                      : fatherCnicValid
                        ? 'text-primary'
                        : 'text-error'
                  }`}
                >
                  {fatherCnic.length === 0
                    ? 'XXXXX-XXXXXXX-X'
                    : fatherCnicValid
                      ? 'Valid'
                      : '13 digits'}
                </span>
              </span>
              <input
                type="text"
                required
                value={fatherCnic}
                onChange={(e) => setFatherCnic(formatCnicInput(e.target.value))}
                placeholder="35202-4418290-3"
                className="mt-1 w-full px-3 py-2 rounded-xl bg-surface-container-low border border-outline-variant/50 font-mono text-[13px] min-h-[42px]"
              />
            </label>

            <label className="block">
              <span className="text-[12px] font-semibold text-on-surface-variant flex items-center justify-between">
                <span>WhatsApp Number *</span>
                <span
                  className={`text-[10px] font-mono ${
                    whatsappNumber.length === 0
                      ? 'text-on-surface-variant'
                      : whatsappValid
                        ? 'text-primary'
                        : 'text-error'
                  }`}
                >
                  {whatsappNumber.length === 0
                    ? '03XX-XXXXXXX'
                    : whatsappValid
                      ? 'Valid'
                      : '03XX-XXXXXXX'}
                </span>
              </span>
              <input
                type="tel"
                required
                value={whatsappNumber}
                onChange={(e) => setWhatsappNumber(formatWhatsappInput(e.target.value))}
                placeholder="0300-4418291"
                className="mt-1 w-full px-3 py-2 rounded-xl bg-surface-container-low border border-outline-variant/50 font-mono text-[13px] min-h-[42px]"
              />
            </label>

            <label className="block">
              <span className="text-[12px] font-semibold text-on-surface-variant">
                Previous School (Optional)
              </span>
              <input
                type="text"
                value={previousSchool}
                onChange={(e) => setPreviousSchool(e.target.value)}
                placeholder="Previous school / SLC ref"
                className="mt-1 w-full px-3 py-2 rounded-xl bg-surface-container-low border border-outline-variant/50 text-[13px] min-h-[42px]"
              />
            </label>
          </div>

          <label className="block">
            <span className="text-[12px] font-semibold text-on-surface-variant">
              Home Address *
            </span>
            <input
              type="text"
              required
              value={homeAddress}
              onChange={(e) => setHomeAddress(e.target.value)}
              placeholder="House, Street, Mohalla / Town, Tehsil"
              className="mt-1 w-full px-3 py-2 rounded-xl bg-surface-container-low border border-outline-variant/50 text-[13px] min-h-[42px]"
            />
          </label>

          {/* Class & Compulsory Subjects */}
          <div className="pt-2 border-t border-outline-variant/35 space-y-3">
            <div className="grid grid-cols-3 gap-2.5">
              <label className="block col-span-2">
                <span className="text-[12px] font-semibold text-on-surface-variant">
                  Class Applied (1st – 12th) *
                </span>
                <select
                  value={classLevel}
                  onChange={(e) => handleClassChange(e.target.value as AdmissionClassLevel)}
                  className="mt-1 w-full px-3 py-2 rounded-xl bg-surface-container-low border border-outline-variant/50 text-[13px] font-semibold min-h-[42px]"
                >
                  {ALL_CLASS_LEVELS.map((lvl) => (
                    <option key={lvl} value={lvl}>
                      Class {lvl} {isClassNinthOrAbove(lvl) ? '(Senior · Special Group)' : ''}
                    </option>
                  ))}
                </select>
              </label>
              <label className="block">
                <span className="text-[12px] font-semibold text-on-surface-variant">Section</span>
                <select
                  value={section}
                  onChange={(e) => setSection(e.target.value)}
                  className="mt-1 w-full px-3 py-2 rounded-xl bg-surface-container-low border border-outline-variant/50 text-[13px] font-semibold min-h-[42px]"
                >
                  <option value="A">Section A</option>
                  <option value="B">Section B</option>
                  <option value="C">Section C</option>
                </select>
              </label>
            </div>

            <div>
              <p className="text-[12px] font-semibold text-on-surface-variant mb-1.5">
                Class {classLevel} Compulsory Subjects
              </p>
              <div className="flex flex-wrap gap-1.5">
                {availableSubjectsForTier.map((subj) => {
                  const checked = subjects.includes(subj);
                  return (
                    <button
                      key={subj}
                      type="button"
                      onClick={() => handleToggleSubject(subj)}
                      className={`px-2.5 py-1.5 rounded-lg text-[11px] font-semibold border transition-colors ${
                        checked
                          ? 'bg-primary-fixed/60 border-primary text-on-primary-fixed'
                          : 'bg-surface-container-low border-outline-variant/45 text-on-surface-variant'
                      }`}
                    >
                      {checked ? '✓ ' : '+ '}
                      {subj}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* CONDITIONAL: Class 9th & Above Special Subject Group & Electives */}
            {showSpecialColumn && (
              <div className="p-3.5 rounded-xl bg-primary-fixed/25 border border-primary/40 space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <p className="text-[12px] font-bold text-primary">
                    Class 9th &amp; Above — Special Subject Group &amp; Electives
                  </p>
                  <span className="text-[10px] font-mono font-bold text-primary">
                    Active for Class {classLevel}
                  </span>
                </div>

                <label className="block">
                  <span className="text-[11px] font-semibold text-on-surface-variant">
                    Stream / Academic Group
                  </span>
                  <select
                    value={specialGroup}
                    onChange={(e) =>
                      handleSpecialGroupChange(e.target.value as SpecialSubjectGroup)
                    }
                    className="mt-1 w-full px-3 py-2 rounded-xl bg-white border border-outline-variant/60 text-[13px] font-semibold min-h-[42px]"
                  >
                    <option value="Science - Bio">Science - Bio (Biology Group)</option>
                    <option value="Science - CS">Science - CS (Computer Science Group)</option>
                    <option value="Humanities">Humanities / Arts Group</option>
                    <option value="Pre-Medical">Pre-Medical (HSSC)</option>
                    <option value="Pre-Engineering">Pre-Engineering (HSSC)</option>
                    <option value="ICS">ICS (Intermediate in Computer Science)</option>
                  </select>
                </label>

                <div>
                  <p className="text-[11px] font-semibold text-on-surface-variant mb-1.5">
                    Specific Elective Subjects ({electiveSubjects.length} selected)
                  </p>
                  <div className="flex flex-wrap gap-1.5">
                    {ALL_ELECTIVE_OPTIONS.map((el) => {
                      const active = electiveSubjects.includes(el);
                      return (
                        <button
                          key={el}
                          type="button"
                          onClick={() => handleToggleElective(el)}
                          className={`px-2.5 py-1.5 rounded-lg text-[11px] font-semibold border transition-colors ${
                            active
                              ? 'bg-primary-container border-primary text-on-primary'
                              : 'bg-white border-outline-variant/50 text-on-surface-variant hover:bg-surface-container-low'
                          }`}
                        >
                          {active ? '✓ ' : ''}
                          {el}
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>
            )}
          </div>

          <label className="flex items-center gap-2.5 text-[12px] text-on-surface cursor-pointer pt-1">
            <input
              type="checkbox"
              checked={alsoEnrollStudent}
              onChange={(e) => setAlsoEnrollStudent(e.target.checked)}
              className="w-4 h-4 accent-primary rounded"
            />
            <span>Also add/sync student into active Class Roster upon saving</span>
          </label>

          {validationError && (
            <div
              role="alert"
              className="p-3 rounded-xl bg-error-container/60 border border-error/30 text-on-error-container text-[12px] font-medium"
            >
              {validationError}
            </div>
          )}

          <div className="flex items-center gap-2 pt-1">
            <button
              type="submit"
              className="flex-1 py-2.5 px-4 rounded-xl bg-primary-container text-on-primary text-[13px] font-semibold hover:bg-primary min-h-[44px] inline-flex items-center justify-center gap-1.5"
            >
              <span className="material-symbols-outlined text-[18px]">save</span>
              <span>Save Admission Record</span>
            </button>
            <button
              type="button"
              onClick={() => window.print()}
              className="py-2.5 px-4 rounded-xl bg-surface-container-low text-on-surface text-[13px] font-semibold hover:bg-surface-container min-h-[44px] inline-flex items-center justify-center gap-1.5"
            >
              <span className="material-symbols-outlined text-[18px]">print</span>
              <span>Print</span>
            </button>
          </div>
        </form>

        {/* RIGHT: Official Print-Ready Single-Page A4 Admission Form */}
        <section
          aria-label="Printable A4 Student Admission Form"
          className="xl:col-span-7"
        >
          <div className="print-sheet bg-white text-slate-900 border-2 border-slate-900 rounded-xl print:rounded-none p-5 sm:p-7 print:p-5 shadow-[0_4px_20px_rgba(19,27,46,0.08)] max-w-[210mm] mx-auto space-y-3.5 text-[12px] leading-snug">
            {/* 1. FORMAL 3-PART HEADER: Govt of Punjab (Top-Left), School Crest & Details (Center), Passport Photo (Top-Right) */}
            <header className="grid grid-cols-12 gap-3 items-center border-b-2 border-slate-900 pb-3">
              {/* Top-Left: Government of the Punjab Emblem & Department */}
              <div className="col-span-4 flex items-center gap-2.5">
                <div className="w-12 h-12 shrink-0 flex items-center justify-center border border-emerald-900/30 rounded-lg bg-emerald-50/50 p-1">
                  <PunjabEmblemSvg />
                </div>
                <div className="min-w-0">
                  <p className="text-[10px] font-extrabold uppercase tracking-wider text-emerald-900 leading-tight">
                    Government of the Punjab
                  </p>
                  <p className="text-[9.5px] font-semibold text-slate-700 leading-tight mt-0.5">
                    School Education Department
                  </p>
                  <p className="text-[9px] font-mono text-slate-600 mt-0.5">
                    Form SED-ADM-01
                  </p>
                </div>
              </div>

              {/* Top-Center: School Crest & Institutional Details */}
              <div className="col-span-5 text-center space-y-0.5 px-1">
                <div className="w-11 h-11 mx-auto rounded-lg border border-slate-300 overflow-hidden bg-white p-0.5">
                  <SafeImage
                    src={school.crestImageUrl}
                    alt={`${school.name} Logo`}
                    fallbackText="GHS"
                    className="w-full h-full object-contain"
                  />
                </div>
                <h2 className="font-display text-[14px] font-extrabold text-slate-950 uppercase tracking-tight leading-tight">
                  {school.name}
                </h2>
                <p className="text-[10px] font-semibold text-slate-700 tabular-nums">
                  EMIS: {school.emisCode} · Code: {school.schoolCode} · {school.academicYear}
                </p>
                <p className="text-[9.5px] text-slate-600">
                  Tehsil {school.tehsil}, District {school.district}
                </p>
                <div className="inline-block mt-1 px-3 py-0.5 bg-slate-900 text-white text-[10.5px] font-bold uppercase tracking-widest rounded-xs">
                  Student Admission Form
                </div>
              </div>

              {/* Top-Right: Crisp Passport-Size Student Photo Frame */}
              <div className="col-span-3 flex justify-end">
                <div className="w-[86px] h-[106px] border-2 border-slate-900 bg-slate-50 flex flex-col items-center justify-center overflow-hidden relative">
                  {photoUrl ? (
                    <SafeImage
                      src={photoUrl}
                      alt={studentName || 'Student Passport Photo'}
                      fallbackText="PHOTO"
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <div className="text-center px-1.5">
                      <span className="material-symbols-outlined text-[24px] text-slate-400">
                        portrait
                      </span>
                      <p className="text-[8px] font-bold uppercase tracking-wider text-slate-500 leading-tight mt-0.5">
                        Affix Passport Photo
                      </p>
                    </div>
                  )}
                </div>
              </div>
            </header>

            {/* 2. REGISTRATION, SCHOOL ENROLMENT & ADMISSION DATE STRIP */}
            <div className="grid grid-cols-3 border border-slate-800 bg-slate-50 divide-x divide-slate-800 text-[11px] tabular-nums">
              <div className="px-2.5 py-1.5">
                <span className="block text-[9px] font-bold uppercase tracking-wider text-slate-600">
                  Unique Registration No.
                </span>
                <span className="font-mono text-[12px] font-extrabold text-emerald-900">
                  {registrationNo}
                </span>
              </div>
              <div className="px-2.5 py-1.5">
                <span className="block text-[9px] font-bold uppercase tracking-wider text-slate-600">
                  School Enrolment No.
                </span>
                <span className="font-mono text-[12px] font-bold text-slate-900">
                  {schoolEnrolmentNo || '____________________'}
                </span>
              </div>
              <div className="px-2.5 py-1.5">
                <span className="block text-[9px] font-bold uppercase tracking-wider text-slate-600">
                  Admission Date
                </span>
                <span className="font-semibold text-[12px] text-slate-900">
                  {formatReadableDate(admissionDate)}
                </span>
              </div>
            </div>

            {/* 3. SECTION A: STUDENT & PARENT PARTICULARS */}
            <section className="space-y-1.5">
              <h3 className="text-[10.5px] font-extrabold uppercase tracking-wider text-slate-900 bg-slate-100 border border-slate-800 px-2.5 py-1">
                Section A · Student &amp; Parent / Guardian Particulars
              </h3>
              <div className="border border-slate-800 divide-y divide-slate-300 text-[11.5px]">
                <div className="grid grid-cols-2 divide-x divide-slate-300">
                  <SheetField label="1. Student Name" value={studentName} bold />
                  <SheetField label="2. Father Name" value={fatherName} bold />
                </div>
                <div className="grid grid-cols-2 divide-x divide-slate-300">
                  <SheetField label="3. Date of Birth" value={formatReadableDate(dob)} />
                  <SheetField label="4. B-Form Number" value={bForm} mono />
                </div>
                <div className="grid grid-cols-2 divide-x divide-slate-300">
                  <SheetField label="5. Father CNIC" value={fatherCnic} mono />
                  <SheetField label="6. Caste" value={caste} />
                </div>
                <div className="grid grid-cols-2 divide-x divide-slate-300">
                  <SheetField label="7. WhatsApp Number" value={whatsappNumber} mono />
                  <SheetField
                    label="8. Previous School"
                    value={previousSchool || 'Fresh / First Admission'}
                  />
                </div>
                <div className="px-2.5 py-1.5">
                  <span className="text-[9.5px] font-bold uppercase tracking-wider text-slate-600 block">
                    9. Home Address
                  </span>
                  <span className="font-semibold text-slate-900">
                    {homeAddress || '______________________________________________________________'}
                  </span>
                </div>
              </div>
            </section>

            {/* 4. SECTION B: CLASS, SUBJECTS & CONDITIONAL CLASS 9TH+ SPECIAL COLUMN */}
            <section className="space-y-1.5">
              <h3 className="text-[10.5px] font-extrabold uppercase tracking-wider text-slate-900 bg-slate-100 border border-slate-800 px-2.5 py-1">
                Section B · Class Applied &amp; Subject Allocation
              </h3>

              <div
                className={`border border-slate-800 grid ${
                  showSpecialColumn ? 'grid-cols-12 divide-x divide-slate-800' : 'grid-cols-12'
                }`}
              >
                {/* Standard Class & Compulsory Subjects Column */}
                <div className={`${showSpecialColumn ? 'col-span-6' : 'col-span-12'} p-2.5 space-y-2`}>
                  <div className="flex items-center justify-between border-b border-slate-200 pb-1.5">
                    <div>
                      <span className="text-[9.5px] font-bold uppercase tracking-wider text-slate-600 block">
                        Class &amp; Section
                      </span>
                      <span className="text-[13px] font-extrabold text-slate-950">
                        Class {classLevel} · Section {section}
                      </span>
                    </div>
                    <span className="text-[10px] font-mono font-semibold text-slate-600">
                      {school.academicYear}
                    </span>
                  </div>

                  <div>
                    <span className="text-[9.5px] font-bold uppercase tracking-wider text-slate-600 block mb-1">
                      Compulsory Subjects Enrolled
                    </span>
                    <div className="flex flex-wrap gap-1.5">
                      {(subjects.length > 0 ? subjects : availableSubjectsForTier).map((subj) => (
                        <span
                          key={subj}
                          className="px-2 py-0.5 border border-slate-400 rounded-xs text-[10.5px] font-medium text-slate-900 bg-slate-50"
                        >
                          {subj}
                        </span>
                      ))}
                    </div>
                  </div>
                </div>

                {/* CONDITIONAL SPECIAL COLUMN: ONLY SHOWN WHEN CLASS IS 9TH OR ABOVE */}
                {showSpecialColumn && (
                  <div className="col-span-6 p-2.5 bg-emerald-50/40 space-y-2">
                    <div className="border-b border-emerald-900/25 pb-1.5">
                      <span className="text-[9px] font-extrabold uppercase tracking-wider text-emerald-900 block">
                        Class 9th &amp; Above · Special Column
                      </span>
                      <span className="text-[12.5px] font-extrabold text-slate-950">
                        Group: {specialGroup}
                      </span>
                    </div>

                    <div>
                      <span className="text-[9.5px] font-bold uppercase tracking-wider text-slate-700 block mb-1">
                        Selected Elective Subjects
                      </span>
                      {electiveSubjects.length === 0 ? (
                        <p className="text-[10.5px] text-slate-500 italic">
                          No electives selected
                        </p>
                      ) : (
                        <ul className="space-y-0.5 text-[10.5px] font-semibold text-slate-900 list-disc list-inside">
                          {electiveSubjects.map((el) => (
                            <li key={el}>{el}</li>
                          ))}
                        </ul>
                      )}
                    </div>
                  </div>
                )}
              </div>
            </section>

            {/* 5. GUARDIAN UNDERTAKING & THREE OFFICIAL SIGNATURE COLUMNS */}
            <section className="space-y-3 pt-1">
              <div className="border border-slate-300 bg-slate-50/70 px-2.5 py-2 text-[10px] text-slate-700 flex flex-col sm:flex-row sm:items-end justify-between gap-2">
                <p className="leading-relaxed max-w-md">
                  <strong>Undertaking:</strong> I verify that all particulars including B-Form, CNIC,
                  and Date of Birth are authentic, and my ward will abide by the discipline of{' '}
                  {school.name}.
                </p>
                <div className="text-right shrink-0 pt-2">
                  <div className="w-36 border-b border-slate-800 ml-auto" />
                  <span className="text-[9.5px] font-bold text-slate-700">
                    Parent / Guardian Signature
                  </span>
                </div>
              </div>

              {/* Three Official Signature Columns */}
              <div className="grid grid-cols-3 gap-4 pt-6 border-t border-slate-300 text-center">
                <div className="space-y-1">
                  <div className="h-8 border-b border-slate-900 mx-2" />
                  <p className="text-[11px] font-extrabold uppercase tracking-wide text-slate-950">
                    Class Incharge
                  </p>
                  <p className="text-[9.5px] text-slate-600">Signature &amp; Date</p>
                </div>

                <div className="space-y-1">
                  <div className="h-8 border-b border-slate-900 mx-2" />
                  <p className="text-[11px] font-extrabold uppercase tracking-wide text-slate-950">
                    Admission Incharge
                  </p>
                  <p className="text-[9.5px] text-slate-600">Verification &amp; Reg Stamp</p>
                </div>

                <div className="space-y-1">
                  <div className="h-8 border-b border-slate-900 mx-2" />
                  <p className="text-[11px] font-extrabold uppercase tracking-wide text-slate-950">
                    Principal
                  </p>
                  <p className="text-[9.5px] text-slate-600">
                    {headmaster.name} ({headmaster.bps}) · Seal
                  </p>
                </div>
              </div>
            </section>

            {/* Footer */}
            <footer className="pt-2 border-t border-slate-200 flex items-center justify-between text-[9px] text-slate-500 font-mono">
              <span>
                {school.name} · EMIS {school.emisCode} · {school.schoolCode}
              </span>
              <span>Reg: {registrationNo} · Single-Page A4 Statutory Record</span>
            </footer>
          </div>
        </section>
      </div>

      {/* Saved Admission Forms Ledger (Hidden when printing) */}
      <section className="no-print bg-surface-container-lowest rounded-2xl border border-outline-variant/40 overflow-hidden">
        <div className="px-5 py-4 border-b border-outline-variant/35 flex items-center justify-between gap-2">
          <div>
            <h2 className="font-display text-[17px] font-bold text-on-surface">
              Saved Admission Forms Register ({savedAdmissions.length})
            </h2>
            <p className="text-[12px] text-on-surface-variant">
              Click any record to reload it onto the A4 sheet for editing or printing
            </p>
          </div>
        </div>

        {savedAdmissions.length === 0 ? (
          <p className="px-5 py-8 text-center text-[13px] text-on-surface-variant">
            No saved admission forms yet. Fill out the form above and click Save Admission Record.
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-[13px] tabular-nums">
              <thead>
                <tr className="bg-surface-container-low/70 border-b border-outline-variant/35 text-[11px] font-semibold text-on-surface-variant">
                  <th className="py-3 pl-5 pr-3">Registration No.</th>
                  <th className="py-3 px-3">Student &amp; Father</th>
                  <th className="py-3 px-3">B-Form / WhatsApp</th>
                  <th className="py-3 px-3">Class &amp; Group</th>
                  <th className="py-3 pl-3 pr-5 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-outline-variant/25">
                {savedAdmissions.map((rec) => (
                  <tr key={rec.id} className="hover:bg-surface-container-low/40">
                    <td className="py-3 pl-5 pr-3">
                      <p className="font-mono text-[12px] font-bold text-primary">
                        {rec.registrationNo}
                      </p>
                      <p className="font-mono text-[11px] text-on-surface-variant">
                        {rec.schoolEnrolmentNo}
                      </p>
                    </td>
                    <td className="py-3 px-3">
                      <p className="font-semibold text-on-surface">
                        {rec.studentName} <span className="text-[11px] text-on-surface-variant">({rec.caste})</span>
                      </p>
                      <p className="text-[11px] text-on-surface-variant">S/O {rec.fatherName}</p>
                    </td>
                    <td className="py-3 px-3 font-mono text-[12px]">
                      <p>{rec.bForm}</p>
                      <p className="text-[11px] text-on-surface-variant">{rec.whatsappNumber}</p>
                    </td>
                    <td className="py-3 px-3">
                      <p className="font-semibold">
                        Class {rec.classLevel} ({rec.section})
                      </p>
                      <p className="text-[11px] text-primary">
                        {rec.specialGroup
                          ? `${rec.specialGroup} · ${rec.electiveSubjects.join(', ')}`
                          : `${rec.subjects.length} compulsory subjects`}
                      </p>
                    </td>
                    <td className="py-3 pl-3 pr-5 text-right">
                      <button
                        type="button"
                        onClick={() => handleLoadSaved(rec)}
                        className="px-3 py-1.5 rounded-lg bg-surface-container-low hover:bg-surface-container text-on-surface text-[12px] font-semibold"
                      >
                        Load &amp; Print
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}

function SheetField({
  label,
  value,
  mono = false,
  bold = false,
}: {
  label: string;
  value: string;
  mono?: boolean;
  bold?: boolean;
}) {
  return (
    <div className="px-2.5 py-1.5">
      <span className="text-[9.5px] font-bold uppercase tracking-wider text-slate-600 block">
        {label}
      </span>
      <span
        className={`text-slate-950 ${mono ? 'font-mono' : ''} ${
          bold ? 'font-extrabold' : 'font-semibold'
        }`}
      >
        {value || '______________________'}
      </span>
    </div>
  );
}

function PunjabEmblemSvg() {
  return (
    <svg
      viewBox="0 0 64 64"
      className="w-full h-full text-emerald-900"
      aria-label="Government of the Punjab Emblem"
    >
      <circle cx="32" cy="32" r="29" fill="none" stroke="currentColor" strokeWidth="2.5" />
      <path
        d="M18 44 C13 34, 14 21, 22 14 M46 44 C51 34, 50 21, 42 14"
        fill="none"
        stroke="currentColor"
        strokeWidth="2.2"
        strokeLinecap="round"
      />
      <path
        d="M23 48 Q32 52 41 48"
        fill="none"
        stroke="currentColor"
        strokeWidth="2.2"
        strokeLinecap="round"
      />
      <path
        d="M36 20 A10 10 0 1 0 36 38 A8 8 0 1 1 36 20 Z"
        fill="currentColor"
      />
      <polygon
        points="38,24 39.4,27.2 42.8,27.5 40.2,29.8 41,33.2 38,31.3 35,33.2 35.8,29.8 33.2,27.5 36.6,27.2"
        fill="currentColor"
      />
      <path
        d="M21 41 L43 41 M24 44 L40 44"
        stroke="currentColor"
        strokeWidth="1.6"
        strokeLinecap="round"
      />
    </svg>
  );
}
