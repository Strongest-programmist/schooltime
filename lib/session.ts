import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { prisma } from "./db";
import { hashPassword, hashToken, makeToken, verifyPassword } from "./crypto";

export const SESSION_COOKIE = "schooltime_session";
const SESSION_DAYS = 14;

export type SafeUser = {
  id: string;
  login: string;
  displayName: string;
  role: "SUPER_ADMIN" | "EDITOR";
};

export function normalizeLogin(login: string): string {
  return login.trim().toLowerCase();
}

export async function ensureBootstrap() {
  const schoolName = process.env.SCHOOL_NAME || "Лицей №67";
  let school = await prisma.school.findFirst();
  if (!school) {
    school = await prisma.school.create({ data: { name: schoolName } });
  }
  const settings = await prisma.scheduleSettings.findUnique({ where: { schoolId: school.id } });
  if (!settings) {
    await prisma.scheduleSettings.create({ data: { schoolId: school.id, lessonsPerDay: 12 } });
  } else if (settings.lessonsPerDay < 12) {
    await prisma.scheduleSettings.update({ where: { schoolId: school.id }, data: { lessonsPerDay: 12 } });
  }

  // Seed default classes/subjects if empty (so the schedule grid works out of the box).
  const classCount = await prisma.schoolClass.count({ where: { schoolId: school.id } });
  if (classCount === 0) {
    const letters = ["А", "Б", "В"];
    const grades = [5, 6, 7, 8, 9, 10, 11];
    for (const grade of grades) {
      for (const letter of letters) {
        if ((grade === 10 || grade === 11) && letter === "В") continue;
        await prisma.schoolClass.create({ data: { schoolId: school.id, grade, letter } });
      }
    }
  }
  const subjectCount = await prisma.subject.count({ where: { schoolId: school.id } });
  if (subjectCount === 0) {
    const defaults: Record<number, string[]> = {
      5: ["Математика", "Русский язык", "Литература", "История", "Английский язык", "Биология", "География", "Информатика", "Технология"],
      6: ["Математика", "Русский язык", "Литература", "История", "Английский язык", "Биология", "География", "Информатика", "Технология"],
      7: ["Алгебра", "Геометрия", "Русский язык", "Литература", "История", "Английский язык", "Физика", "Биология", "Информатика"],
      8: ["Алгебра", "Геометрия", "Русский язык", "Литература", "История", "Английский язык", "Физика", "Химия", "Информатика"],
      9: ["Алгебра", "Геометрия", "Русский язык", "Литература", "История", "Английский язык", "Физика", "Химия", "Информатика"],
      10: ["Алгебра", "Геометрия", "Русский язык", "Литература", "История", "Английский язык", "Физика", "Химия", "Информатика"],
      11: ["Алгебра", "Геометрия", "Русский язык", "Литература", "История", "Английский язык", "Физика", "Химия", "Информатика"],
    };
    for (const [gradeStr, names] of Object.entries(defaults)) {
      const grade = Number(gradeStr);
      for (let i = 0; i < names.length; i++) {
        await prisma.subject.create({ data: { schoolId: school.id, grade, name: names[i], sortOrder: i } });
      }
    }
  }

  const adminLogin = normalizeLogin(process.env.SUPERADMIN_LOGIN || "admin");
  const adminPassword = process.env.SUPERADMIN_PASSWORD || "admin";
  const existing = await prisma.user.findUnique({ where: { login: adminLogin } });
  if (!existing) {
    const user = await prisma.user.create({
      data: {
        login: adminLogin,
        passwordHash: hashPassword(adminPassword),
        displayName: "Супер-админ",
        role: "SUPER_ADMIN",
        active: true,
      },
    });
    await prisma.schoolMember.create({ data: { schoolId: school.id, userId: user.id, role: "SUPER_ADMIN" } });
  }
  return school;
}

export async function getCurrentUser(): Promise<SafeUser | null> {
  const cookieStore = await cookies();
  const token = cookieStore.get(SESSION_COOKIE)?.value;
  if (!token) return null;
  const tokenHash = hashToken(token);
  const session = await prisma.session.findUnique({ where: { tokenHash }, include: { user: true } });
  if (!session) return null;
  if (session.expiresAt < new Date()) {
    await prisma.session.delete({ where: { id: session.id } }).catch(() => {});
    return null;
  }
  if (!session.user.active) return null;
  const role = session.user.role === "SUPER_ADMIN" ? "SUPER_ADMIN" : "EDITOR";
  return { id: session.user.id, login: session.user.login, displayName: session.user.displayName, role };
}

export async function requireUser(): Promise<SafeUser> {
  await ensureBootstrap();
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  return user;
}

export async function requireSuperAdmin(): Promise<SafeUser> {
  const user = await requireUser();
  if (user.role !== "SUPER_ADMIN") redirect("/admin");
  return user;
}

export async function createSession(userId: string) {
  const token = makeToken();
  const tokenHash = hashToken(token);
  const expiresAt = new Date(Date.now() + SESSION_DAYS * 24 * 60 * 60 * 1000);
  await prisma.session.create({ data: { userId, tokenHash, expiresAt } });
  const cookieStore = await cookies();
  cookieStore.set(SESSION_COOKIE, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    expires: expiresAt,
  });
}

export async function deleteCurrentSession() {
  const cookieStore = await cookies();
  const token = cookieStore.get(SESSION_COOKIE)?.value;
  if (token) {
    await prisma.session.deleteMany({ where: { tokenHash: hashToken(token) } }).catch(() => {});
  }
  cookieStore.set(SESSION_COOKIE, "", { httpOnly: true, sameSite: "lax", path: "/", expires: new Date(0) });
}

export async function authenticate(loginRaw: string, password: string): Promise<SafeUser | null> {
  await ensureBootstrap();
  const login = normalizeLogin(loginRaw);
  const user = await prisma.user.findUnique({ where: { login } });
  if (!user || !user.active) return null;
  if (!verifyPassword(password, user.passwordHash)) return null;
  const role = user.role === "SUPER_ADMIN" ? "SUPER_ADMIN" : "EDITOR";
  return { id: user.id, login: user.login, displayName: user.displayName, role };
}
