import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { ensureBootstrap, getCurrentUser } from "@/lib/session";

export async function POST(request: Request) {
  await ensureBootstrap();
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Необходим вход" }, { status: 401 });

  const body = await request.json().catch(() => null) as {
    className?: string;
    weekStart?: string | null;
    weekday?: number;
    lessonNumber?: number;
    subjectId?: string | null;
    teacherId?: string | null;
    roomId?: string | null;
    profileId?: string | null;
    keepEmptyOverride?: boolean;
  } | null;
  if (!body) return NextResponse.json({ error: "Некорректный запрос" }, { status: 400 });

  const { className, weekStart, weekday, lessonNumber, subjectId, teacherId, roomId, profileId, keepEmptyOverride } = body;
  const normalizedWeekStart = typeof weekStart === "string" && /^\d{4}-\d{2}-\d{2}$/.test(weekStart) ? weekStart : "";
  if (!className || typeof weekday !== "number" || typeof lessonNumber !== "number") {
    return NextResponse.json({ error: "Не хватает данных" }, { status: 400 });
  }
  if (weekday < 0 || weekday > 4 || lessonNumber < 1 || lessonNumber > 12) {
    return NextResponse.json({ error: "Некорректный день или номер урока" }, { status: 400 });
  }

  const school = await prisma.school.findFirst();
  if (!school) return NextResponse.json({ error: "Школа не настроена" }, { status: 500 });

  const m = className.match(/^(\d{1,2})([А-ЯA-ZЁ])$/i);
  if (!m) return NextResponse.json({ error: "Некорректный класс" }, { status: 400 });
  const grade = Number(m[1]);
  const letter = m[2].toUpperCase();

  const cls = await prisma.schoolClass.findFirst({ where: { schoolId: school.id, grade, letter } });
  if (!cls) return NextResponse.json({ error: "Класс не найден" }, { status: 404 });

  let resolvedProfileId: string | null = null;
  if (profileId) {
    const profile = await prisma.profile.findUnique({ where: { id: profileId } });
    if (!profile || profile.classId !== cls.id) return NextResponse.json({ error: "Профиль не найден для этого класса" }, { status: 400 });
    resolvedProfileId = profile.id;
  }

  if (subjectId) {
    const subject = await prisma.subject.findUnique({ where: { id: subjectId } });
    if (!subject || subject.schoolId !== school.id || subject.grade !== grade) {
      return NextResponse.json({ error: "Предмет не найден для этого класса" }, { status: 400 });
    }
  }
  if (teacherId) {
    const teacher = await prisma.teacher.findUnique({ where: { id: teacherId } });
    if (!teacher || teacher.schoolId !== school.id) return NextResponse.json({ error: "Учитель не найден" }, { status: 400 });
  }
  if (roomId) {
    const room = await prisma.room.findUnique({ where: { id: roomId } });
    if (!room || room.schoolId !== school.id) return NextResponse.json({ error: "Кабинет не найден" }, { status: 400 });
  }

  const isEmpty = !subjectId && !teacherId && !roomId;
  const existing = await prisma.lesson.findFirst({
    where: { classId: cls.id, profileId: resolvedProfileId, weekStart: normalizedWeekStart, weekday, lessonNumber },
  });

  if (isEmpty) {
    if (normalizedWeekStart && keepEmptyOverride) {
      const marker = existing
        ? await prisma.lesson.update({
            where: { id: existing.id },
            data: { subjectId: null, teacherId: null, roomId: null, note: "__EMPTY__" },
          })
        : await prisma.lesson.create({
            data: {
              classId: cls.id,
              profileId: resolvedProfileId,
              weekStart: normalizedWeekStart,
              weekday,
              lessonNumber,
              subjectId: null,
              teacherId: null,
              roomId: null,
              note: "__EMPTY__",
            },
          });
      return NextResponse.json({ ok: true, deleted: true, emptyMarker: true, lesson: { id: marker.id } });
    }
    if (existing) await prisma.lesson.delete({ where: { id: existing.id } });
    return NextResponse.json({ ok: true, deleted: true });
  }

  const lesson = existing
    ? await prisma.lesson.update({ where: { id: existing.id }, data: { subjectId: subjectId || null, teacherId: teacherId || null, roomId: roomId || null, note: null } })
    : await prisma.lesson.create({
        data: {
          classId: cls.id,
          profileId: resolvedProfileId,
          weekStart: normalizedWeekStart,
          weekday,
          lessonNumber,
          subjectId: subjectId || null,
          teacherId: teacherId || null,
          roomId: roomId || null,
          note: null,
        },
      });

  return NextResponse.json({ ok: true, lesson: { id: lesson.id } });
}