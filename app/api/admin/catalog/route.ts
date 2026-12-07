import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { ensureBootstrap, getCurrentUser } from "@/lib/session";

export async function POST(request: Request) {
  await ensureBootstrap();
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Необходим вход" }, { status: 401 });

  const body = await request.json().catch(() => null) as any;
  if (!body || typeof body.action !== "string") return NextResponse.json({ error: "Некорректный запрос" }, { status: 400 });

  const school = await prisma.school.findFirst();
  if (!school) return NextResponse.json({ error: "Школа не настроена" }, { status: 500 });

  try {
    switch (body.action) {
      case "addSubject": {
        const grade = Number(body.grade);
        const name = String(body.name || "").trim();
        if (!grade || grade < 1 || grade > 11 || !name) return NextResponse.json({ error: "Укажите параллель и название предмета" }, { status: 400 });
        const existing = await prisma.subject.findFirst({ where: { schoolId: school.id, grade, name } });
        if (existing) return NextResponse.json({ ok: true, item: { id: existing.id, name: existing.name } });
        const item = await prisma.subject.create({ data: { schoolId: school.id, grade, name, sortOrder: 0 } });
        return NextResponse.json({ ok: true, item: { id: item.id, name: item.name } });
      }
      case "deleteSubject": {
        const id = String(body.id || "");
        const item = await prisma.subject.findUnique({ where: { id } });
        if (!item || item.schoolId !== school.id) return NextResponse.json({ error: "Предмет не найден" }, { status: 404 });
        await prisma.subject.delete({ where: { id } });
        return NextResponse.json({ ok: true });
      }
      case "addTeacher": {
        const fullName = String(body.fullName || "").trim();
        if (!fullName) return NextResponse.json({ error: "Укажите ФИО учителя" }, { status: 400 });
        const existing = await prisma.teacher.findFirst({ where: { schoolId: school.id, fullName } });
        if (existing) {
          if (!existing.active) await prisma.teacher.update({ where: { id: existing.id }, data: { active: true } });
          return NextResponse.json({ ok: true, item: { id: existing.id, fullName: existing.fullName } });
        }
        const item = await prisma.teacher.create({ data: { schoolId: school.id, fullName, active: true } });
        return NextResponse.json({ ok: true, item: { id: item.id, fullName: item.fullName } });
      }
      case "deleteTeacher": {
        const id = String(body.id || "");
        const item = await prisma.teacher.findUnique({ where: { id } });
        if (!item || item.schoolId !== school.id) return NextResponse.json({ error: "Учитель не найден" }, { status: 404 });
        await prisma.teacher.delete({ where: { id } });
        return NextResponse.json({ ok: true });
      }
      case "addRoom": {
        const name = String(body.name || "").trim();
        if (!name) return NextResponse.json({ error: "Укажите кабинет" }, { status: 400 });
        const existing = await prisma.room.findFirst({ where: { schoolId: school.id, name } });
        if (existing) {
          if (!existing.active) await prisma.room.update({ where: { id: existing.id }, data: { active: true } });
          return NextResponse.json({ ok: true, item: { id: existing.id, name: existing.name } });
        }
        const item = await prisma.room.create({ data: { schoolId: school.id, name, active: true } });
        return NextResponse.json({ ok: true, item: { id: item.id, name: item.name } });
      }
      case "deleteRoom": {
        const id = String(body.id || "");
        const item = await prisma.room.findUnique({ where: { id } });
        if (!item || item.schoolId !== school.id) return NextResponse.json({ error: "Кабинет не найден" }, { status: 404 });
        await prisma.room.delete({ where: { id } });
        return NextResponse.json({ ok: true });
      }
      case "addProfile": {
        const classId = String(body.classId || "");
        const name = String(body.name || "").trim();
        if (!classId || !name) return NextResponse.json({ error: "Укажите класс и название профиля" }, { status: 400 });
        const cls = await prisma.schoolClass.findUnique({ where: { id: classId } });
        if (!cls || cls.schoolId !== school.id) return NextResponse.json({ error: "Класс не найден" }, { status: 404 });
        const existing = await prisma.profile.findFirst({ where: { classId, name } });
        if (existing) return NextResponse.json({ ok: true, item: { id: existing.id, name: existing.name, classId } });
        const item = await prisma.profile.create({ data: { classId, name } });
        await prisma.schoolClass.update({ where: { id: classId }, data: { hasProfiles: true } });
        return NextResponse.json({ ok: true, item: { id: item.id, name: item.name, classId } });
      }
      case "deleteProfile": {
        const id = String(body.id || "");
        const item = await prisma.profile.findUnique({ where: { id }, include: { class: true } });
        if (!item || item.class.schoolId !== school.id) return NextResponse.json({ error: "Профиль не найден" }, { status: 404 });
        const classId = item.classId;
        await prisma.profile.delete({ where: { id } });
        const remaining = await prisma.profile.count({ where: { classId } });
        if (remaining === 0) await prisma.schoolClass.update({ where: { id: classId }, data: { hasProfiles: false } });
        return NextResponse.json({ ok: true });
      }
      default:
        return NextResponse.json({ error: "Неизвестное действие" }, { status: 400 });
    }
  } catch (e: any) {
    return NextResponse.json({ error: "Ошибка сервера" }, { status: 500 });
  }
}