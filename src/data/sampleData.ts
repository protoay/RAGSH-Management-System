import { db } from './db';
import { MarkRecord, Student, Subject } from '../domain/types';
import { generateId, nowIso } from '../domain/utils';
import { schoolRepo } from './repositories/SchoolRepository';

/**
 * Explicitly invoked demo fixture loader ONLY behind user "Load sample data" action.
 * Never loaded automatically into production state.
 */
export async function loadSampleData(): Promise<{ students: number; subjects: number; marks: number }> {
  const settings = await schoolRepo.getSettings();
  const year = settings.academicYear || '2026';
  const examId = settings.exams.find((e) => e.isFinal)?.id ?? settings.exams[0]?.id ?? 'annual';
  const ts = nowIso();

  const updatedSettings = {
    ...settings,
    schoolName: settings.schoolName || 'Shapla Model High School',
    schoolNameBn: settings.schoolNameBn || 'শাপলা মডেল উচ্চ বিদ্যালয়',
    eiin: settings.eiin || '108452',
    address: settings.address || 'Station Road, Bogura Sadar, Bogura',
    email: settings.email || 'office@shaplamodel.edu.bd',
    phone: settings.phone || '01711000000',
    headTeacherName: settings.headTeacherName || 'Md. Rafiqul Islam',
    motto: settings.motto || 'Knowledge, Discipline & Integrity',
    setupCompleted: true,
  };
  await schoolRepo.saveSettings(updatedSettings, 'sample-loader');

  const sampleSubjects: Array<Omit<Subject, 'id' | 'createdAt' | 'updatedAt' | 'updatedBy' | 'revision'>> = [
    // Class 6 subjects (Standard 100; ICT = CQ 10 + MCQ 15 + Practical 25 = 50; NO CA)
    { className: '6', sectionScope: 'ALL', name: 'Bangla 1st Paper', nameBn: 'বাংলা ১ম পত্র', code: '101', isFourthSubject: false, isCompulsory: true, pairedSubjectGroup: 'BANGLA', writtenMax: 70, mcqMax: 30, practicalMax: 0, caMax: 0, writtenPass: 23, mcqPass: 10, practicalPass: 0, caPass: 0, sortOrder: 1 },
    { className: '6', sectionScope: 'ALL', name: 'Bangla 2nd Paper', nameBn: 'বাংলা ২য় পত্র', code: '102', isFourthSubject: false, isCompulsory: true, pairedSubjectGroup: 'BANGLA', writtenMax: 70, mcqMax: 30, practicalMax: 0, caMax: 0, writtenPass: 23, mcqPass: 10, practicalPass: 0, caPass: 0, sortOrder: 2 },
    { className: '6', sectionScope: 'ALL', name: 'English 1st Paper', nameBn: 'ইংরেজি ১ম পত্র', code: '107', isFourthSubject: false, isCompulsory: true, pairedSubjectGroup: 'ENGLISH', writtenMax: 100, mcqMax: 0, practicalMax: 0, caMax: 0, writtenPass: 33, mcqPass: 0, practicalPass: 0, caPass: 0, sortOrder: 3 },
    { className: '6', sectionScope: 'ALL', name: 'English 2nd Paper', nameBn: 'ইংরেজি ২য় পত্র', code: '108', isFourthSubject: false, isCompulsory: true, pairedSubjectGroup: 'ENGLISH', writtenMax: 100, mcqMax: 0, practicalMax: 0, caMax: 0, writtenPass: 33, mcqPass: 0, practicalPass: 0, caPass: 0, sortOrder: 4 },
    { className: '6', sectionScope: 'ALL', name: 'Mathematics', nameBn: 'গণিত', code: '109', isFourthSubject: false, isCompulsory: true, pairedSubjectGroup: '', writtenMax: 70, mcqMax: 30, practicalMax: 0, caMax: 0, writtenPass: 23, mcqPass: 10, practicalPass: 0, caPass: 0, sortOrder: 5 },
    { className: '6', sectionScope: 'ALL', name: 'Bangladesh & Global Studies', nameBn: 'বাউবি (বাংলাদেশ ও বিশ্বপরিচয়)', code: '150', isFourthSubject: false, isCompulsory: true, pairedSubjectGroup: '', writtenMax: 70, mcqMax: 30, practicalMax: 0, caMax: 0, writtenPass: 23, mcqPass: 10, practicalPass: 0, caPass: 0, sortOrder: 6 },
    { className: '6', sectionScope: 'ALL', name: 'Religion & Moral Education', nameBn: 'ধর্ম ও নৈতিক শিক্ষা', code: '111', isFourthSubject: false, isCompulsory: true, pairedSubjectGroup: '', writtenMax: 70, mcqMax: 30, practicalMax: 0, caMax: 0, writtenPass: 23, mcqPass: 10, practicalPass: 0, caPass: 0, sortOrder: 7 },
    { className: '6', sectionScope: 'ALL', name: 'Science', nameBn: 'বিজ্ঞান', code: '127', isFourthSubject: false, isCompulsory: true, pairedSubjectGroup: '', writtenMax: 70, mcqMax: 30, practicalMax: 0, caMax: 0, writtenPass: 23, mcqPass: 10, practicalPass: 0, caPass: 0, sortOrder: 8 },
    { className: '6', sectionScope: 'ALL', name: 'ICT', nameBn: 'তথ্য ও যোগাযোগ প্রযুক্তি', code: '154', isFourthSubject: false, isCompulsory: true, pairedSubjectGroup: '', writtenMax: 10, mcqMax: 15, practicalMax: 25, caMax: 0, writtenPass: 3, mcqPass: 5, practicalPass: 8, caPass: 0, sortOrder: 9 },
    { className: '6', sectionScope: 'ALL', name: 'Agriculture Studies', nameBn: 'কৃষিশিক্ষা', code: '134', isFourthSubject: false, isCompulsory: true, pairedSubjectGroup: '', writtenMax: 70, mcqMax: 30, practicalMax: 0, caMax: 0, writtenPass: 23, mcqPass: 10, practicalPass: 0, caPass: 0, sortOrder: 10 },
    // Class 9 subjects (ICT & Science: NO Written/CQ; MCQ 25 + Practical 25 = 50; Standard = 100; NO CA)
    { className: '9', sectionScope: 'ALL', name: 'Bangla 1st Paper', nameBn: 'বাংলা ১ম পত্র', code: '101', isFourthSubject: false, isCompulsory: true, pairedSubjectGroup: 'BANGLA', writtenMax: 70, mcqMax: 30, practicalMax: 0, caMax: 0, writtenPass: 23, mcqPass: 10, practicalPass: 0, caPass: 0, sortOrder: 1 },
    { className: '9', sectionScope: 'ALL', name: 'Bangla 2nd Paper', nameBn: 'বাংলা ২য় পত্র', code: '102', isFourthSubject: false, isCompulsory: true, pairedSubjectGroup: 'BANGLA', writtenMax: 70, mcqMax: 30, practicalMax: 0, caMax: 0, writtenPass: 23, mcqPass: 10, practicalPass: 0, caPass: 0, sortOrder: 2 },
    { className: '9', sectionScope: 'ALL', name: 'English 1st Paper', nameBn: 'ইংরেজি ১ম পত্র', code: '107', isFourthSubject: false, isCompulsory: true, pairedSubjectGroup: 'ENGLISH', writtenMax: 100, mcqMax: 0, practicalMax: 0, caMax: 0, writtenPass: 33, mcqPass: 0, practicalPass: 0, caPass: 0, sortOrder: 3 },
    { className: '9', sectionScope: 'ALL', name: 'English 2nd Paper', nameBn: 'ইংরেজি ২য় পত্র', code: '108', isFourthSubject: false, isCompulsory: true, pairedSubjectGroup: 'ENGLISH', writtenMax: 100, mcqMax: 0, practicalMax: 0, caMax: 0, writtenPass: 33, mcqPass: 0, practicalPass: 0, caPass: 0, sortOrder: 4 },
    { className: '9', sectionScope: 'ALL', name: 'Mathematics', nameBn: 'গণিত', code: '109', isFourthSubject: false, isCompulsory: true, pairedSubjectGroup: '', writtenMax: 70, mcqMax: 30, practicalMax: 0, caMax: 0, writtenPass: 23, mcqPass: 10, practicalPass: 0, caPass: 0, sortOrder: 5 },
    { className: '9', sectionScope: 'ALL', name: 'Bangladesh & Global Studies', nameBn: 'বাউবি (বাংলাদেশ ও বিশ্বপরিচয়)', code: '150', isFourthSubject: false, isCompulsory: true, pairedSubjectGroup: '', writtenMax: 70, mcqMax: 30, practicalMax: 0, caMax: 0, writtenPass: 23, mcqPass: 10, practicalPass: 0, caPass: 0, sortOrder: 6 },
    { className: '9', sectionScope: 'ALL', name: 'Religion & Moral Education', nameBn: 'ধর্ম ও নৈতিক শিক্ষা', code: '111', isFourthSubject: false, isCompulsory: true, pairedSubjectGroup: '', writtenMax: 70, mcqMax: 30, practicalMax: 0, caMax: 0, writtenPass: 23, mcqPass: 10, practicalPass: 0, caPass: 0, sortOrder: 7 },
    { className: '9', sectionScope: 'ALL', name: 'ICT', nameBn: 'তথ্য ও যোগাযোগ প্রযুক্তি', code: '154', isFourthSubject: false, isCompulsory: true, pairedSubjectGroup: '', writtenMax: 0, mcqMax: 25, practicalMax: 25, caMax: 0, writtenPass: 0, mcqPass: 8, practicalPass: 8, caPass: 0, sortOrder: 8 },
    { className: '9', sectionScope: 'ALL', name: 'Physics', nameBn: 'পদার্থবিজ্ঞান', code: '136', isFourthSubject: false, isCompulsory: true, pairedSubjectGroup: '', writtenMax: 0, mcqMax: 25, practicalMax: 25, caMax: 0, writtenPass: 0, mcqPass: 8, practicalPass: 8, caPass: 0, sortOrder: 9 },
    { className: '9', sectionScope: 'ALL', name: 'Chemistry', nameBn: 'রসায়ন', code: '137', isFourthSubject: false, isCompulsory: true, pairedSubjectGroup: '', writtenMax: 0, mcqMax: 25, practicalMax: 25, caMax: 0, writtenPass: 0, mcqPass: 8, practicalPass: 8, caPass: 0, sortOrder: 10 },
    { className: '9', sectionScope: 'ALL', name: 'Higher Mathematics', nameBn: 'উচ্চতর গণিত', code: '126', isFourthSubject: true, isCompulsory: false, pairedSubjectGroup: '', writtenMax: 70, mcqMax: 30, practicalMax: 0, caMax: 0, writtenPass: 23, mcqPass: 10, practicalPass: 0, caPass: 0, sortOrder: 11 },
  ];

  const createdSubjects: Subject[] = [];
  for (const sub of sampleSubjects) {
    const saved = await schoolRepo.saveSubject(
      { ...sub, id: generateId(), createdAt: ts, updatedAt: ts, updatedBy: 'sample-loader', revision: 1 },
      'sample-loader'
    ).catch(async () => {
      const existing = (await db.subjects.where('className').equals(sub.className).toArray()).find((x) => x.name === sub.name);
      return existing ?? null;
    });
    if (saved) createdSubjects.push(saved);
  }

  const sampleStudents: Array<{ className: string; section: string; roll: string; name: string; fatherName: string; motherName: string; mobile: string }> = [
    { className: '6', section: 'A', roll: '1', name: 'তাসনিম জাহান / Tasnim Jahan', fatherName: 'আব্দুল করিম', motherName: 'ফাতেমা বেগম', mobile: '01711223344' },
    { className: '6', section: 'A', roll: '2', name: 'মেহেদী হাসান / Mehedi Hasan', fatherName: 'মোঃ সাইফুল ইসলাম', motherName: 'নাজমা আক্তার', mobile: '01811223355' },
    { className: '6', section: 'A', roll: '3', name: 'সুমাইয়া আক্তার / Sumaiya Akter', fatherName: 'মাহমুদ হোসেন', motherName: 'রাহেলা খাতুন', mobile: '01911223366' },
    { className: '6', section: 'B', roll: '1', name: 'রাফি আহমেদ / Rafi Ahmed', fatherName: 'কামাল উদ্দিন', motherName: 'শিরিন সুলতানা', mobile: '01722334455' },
    { className: '9', section: 'A', roll: '1', name: 'নুসরাত ফাতেমা / Nusrat Fatema', fatherName: 'জহিরুল ইসলাম', motherName: 'রোকেয়া বেগম', mobile: '01611223377' },
    { className: '9', section: 'A', roll: '2', name: 'তানভীর রহমান / Tanvir Rahman', fatherName: 'হাবিবুর রহমান', motherName: 'সালমা খাতুন', mobile: '01511223388' },
  ];

  const createdStudents: Student[] = [];
  for (const st of sampleStudents) {
    const saved = await schoolRepo.saveStudent(
      {
        id: generateId(),
        academicYear: year,
        className: st.className,
        section: st.section,
        roll: st.roll,
        name: st.name,
        fatherName: st.fatherName,
        motherName: st.motherName,
        dateOfBirth: '2012-04-15',
        village: 'Shapla Nagar',
        postOffice: 'Bogura Sadar',
        upazila: 'Bogura Sadar',
        district: 'Bogura',
        mobile: st.mobile,
        status: 'active',
        history: [{ id: generateId(), academicYear: year, className: st.className, section: st.section, roll: st.roll, action: 'enrolled', timestamp: ts }],
        createdAt: ts,
        updatedAt: ts,
        updatedBy: 'sample-loader',
        revision: 1,
      },
      'sample-loader'
    ).catch(async () => {
      const existing = (await db.students.where('[academicYear+className+section]').equals([year, st.className, st.section]).toArray()).find((x) => x.roll === st.roll);
      return existing ?? null;
    });
    if (saved) createdStudents.push(saved);
  }

  // Deterministic realistic marks
  const marksToSave: MarkRecord[] = [];
  for (const student of createdStudents) {
    const subs = createdSubjects.filter((s) => s.className === student.className);
    const factor =
      student.roll === '1' && student.className === '6' && student.section === 'A' ? 0.88
      : student.roll === '2' && student.className === '6' ? 0.72
      : student.roll === '3' && student.className === '6' ? 0.28 // triggers fail case
      : student.roll === '1' && student.className === '6' && student.section === 'B' ? 0.88 // tie test
      : student.roll === '1' && student.className === '9' ? 0.86
      : 0.65;

    for (const sub of subs) {
      const isSeniorFailDemo = student.className === '9' && student.roll === '2' && sub.code === '136';
      marksToSave.push({
        id: generateId(),
        academicYear: year,
        examId,
        studentId: student.id,
        subjectId: sub.id,
        written: sub.writtenMax > 0 ? Math.round(sub.writtenMax * factor) : null,
        mcq: sub.mcqMax > 0 ? (isSeniorFailDemo ? 5 : Math.round(sub.mcqMax * factor)) : null,
        practical: sub.practicalMax > 0 ? Math.round(sub.practicalMax * Math.min(0.95, factor + 0.08)) : null,
        ca: null,
        absent: false,
        enteredBy: 'sample-loader',
        enteredAt: ts,
        updatedAt: ts,
        revision: 1,
      });
    }
  }

  const res = await schoolRepo.saveMarks(marksToSave, 'sample-loader', true);
  return { students: createdStudents.length, subjects: createdSubjects.length, marks: res.saved };
}

export async function clearSampleData(): Promise<void> {
  await schoolRepo.resetAllData('sample-cleaner');
}
