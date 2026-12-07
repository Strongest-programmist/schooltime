import { prisma } from "./db";
import { ensureBootstrap } from "./session";

export const WEEKDAYS = ["Понедельник", "Вторник", "Среда", "Четверг", "Пятница"] as const;

export type ProfileInfo = { id: string; name: string };
export type ClassInfo = { id: string; name: string; grade: number; letter: string; hasProfiles: boolean; profiles: ProfileInfo[] };

export type ScheduleData = {
  schoolName: string;
  classes: ClassInfo[];
  teachers: { id: string; fullName: string }[];
  rooms: { id: string; name: string }[];
  subjectsByGrade: Record<string, { id: string; name: string }[]>;
  lessons: Record<string, { subjectId: string; teacherId: string; roomId: string; subject: string; teacher: string; room: string; profileId: string }>;
  settings: { lessonsPerDay: number; lessonDurationMinutes: number; startTime: string };
};

export async function getScheduleData(): Promise<ScheduleData> {
  const school = await ensureBootstrap();
  const [classes, teachers, rooms, subjects, lessons, settings] = await Promise.all([
    prisma.schoolClass.findMany({ where: { schoolId: school.id }, orderBy: [{ grade: "asc" }, { letter: "asc" }], include: { profiles: { orderBy: { name: "asc" } } } }),
    prisma.teacher.findMany({ where: { schoolId: school.id, active: true }, orderBy: { fullName: "asc" } }),
    prisma.room.findMany({ where: { schoolId: school.id, active: true }, orderBy: { name: "asc" } }),
    prisma.subject.findMany({ where: { schoolId: school.id }, orderBy: [{ grade: "asc" }, { sortOrder: "asc" }, { name: "asc" }] }),
    prisma.lesson.findMany({
      where: { class: { schoolId: school.id } },
      include: { subject: true, teacher: true, room: true, class: true },
    }),
    prisma.scheduleSettings.findUnique({ where: { schoolId: school.id } }),
  ]);

  const subjectsByGrade: Record<string, { id: string; name: string }[]> = {};
  for (const s of subjects) {
    const k = String(s.grade);
    (subjectsByGrade[k] ||= []).push({ id: s.id, name: s.name });
  }

  const lessonMap: ScheduleData["lessons"] = {};
  for (const l of lessons) {
    const cls = `${l.class.grade}${l.class.letter}`;
    const wk = (l as { weekStart?: string }).weekStart || "";
    const key = `${wk}|${l.weekday}|${l.lessonNumber}|${cls}|${l.profileId || ""}`;
    if (l.note === "__EMPTY__" && !l.subjectId && !l.teacherId && !l.roomId) {
      lessonMap[key] = {
        subjectId: "__EMPTY__",
        teacherId: "",
        roomId: "",
        subject: "",
        teacher: "",
        room: "",
        profileId: l.profileId || "",
      };
      continue;
    }
    lessonMap[key] = {
      subjectId: l.subjectId || "",
      teacherId: l.teacherId || "",
      roomId: l.roomId || "",
      subject: l.subject?.name || "",
      teacher: l.teacher?.fullName || "",
      room: l.room?.name || "",
      profileId: l.profileId || "",
    };
  }

  return {
    schoolName: school.name,
    classes: classes.map((c) => ({ id: c.id, name: `${c.grade}${c.letter}`, grade: c.grade, letter: c.letter, hasProfiles: c.hasProfiles, profiles: c.profiles.map((p) => ({ id: p.id, name: p.name })) })),
    teachers: teachers.map((t) => ({ id: t.id, fullName: t.fullName })),
    rooms: rooms.map((r) => ({ id: r.id, name: r.name })),
    subjectsByGrade,
    lessons: lessonMap,
    settings: {
      lessonsPerDay: Math.max(settings?.lessonsPerDay ?? 12, 12),
      lessonDurationMinutes: settings?.lessonDurationMinutes ?? 40,
      startTime: settings?.startTime ?? "08:30",
    },
  };
}