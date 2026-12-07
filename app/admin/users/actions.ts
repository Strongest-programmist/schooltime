"use server";

import { prisma } from "@/lib/db";
import { hashPassword } from "@/lib/crypto";
import { requireSuperAdmin, normalizeLogin } from "@/lib/session";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";

function back(params: { error?: string; ok?: string }): never {
  const sp = new URLSearchParams();
  if (params.error) sp.set("error", params.error);
  if (params.ok) sp.set("ok", params.ok);
  redirect("/admin/users" + (sp.toString() ? `?${sp.toString()}` : ""));
}

export async function createUserAction(formData: FormData) {
  await requireSuperAdmin();
  const login = normalizeLogin(String(formData.get("login") || ""));
  const displayName = String(formData.get("displayName") || "").trim();
  const password = String(formData.get("password") || "");
  const role = String(formData.get("role") || "EDITOR") === "SUPER_ADMIN" ? "SUPER_ADMIN" : "EDITOR";

  if (!login || login.length < 3) back({ error: "Логин должен быть не короче 3 символов" });
  if (!displayName) back({ error: "Укажите имя пользователя" });
  if (!password || password.length < 4) back({ error: "Пароль должен быть не короче 4 символов" });

  const existing = await prisma.user.findUnique({ where: { login } });
  if (existing) back({ error: "Пользователь с таким логином уже существует" });

  const school = await prisma.school.findFirst();
  if (!school) back({ error: "Школа не настроена" });

  const user = await prisma.user.create({
    data: { login, displayName, passwordHash: hashPassword(password), role, active: true },
  });
  await prisma.schoolMember.create({ data: { schoolId: school.id, userId: user.id, role } }).catch(() => {});

  revalidatePath("/admin/users");
  back({ ok: "Пользователь добавлен" });
}

export async function toggleUserAction(formData: FormData) {
  const me = await requireSuperAdmin();
  const id = String(formData.get("id") || "");
  if (!id) back({ error: "Некорректный запрос" });
  if (id === me.id) back({ error: "Нельзя отключить самого себя" });
  const user = await prisma.user.findUnique({ where: { id } });
  if (!user) back({ error: "Пользователь не найден" });

  if (user.role === "SUPER_ADMIN" && user.active) {
    const otherActiveAdmins = await prisma.user.count({ where: { role: "SUPER_ADMIN", active: true, id: { not: user.id } } });
    if (otherActiveAdmins === 0) back({ error: "Нельзя отключить последнего активного супер-админа" });
  }

  await prisma.user.update({ where: { id }, data: { active: !user.active } });
  if (user.active) {
    await prisma.session.deleteMany({ where: { userId: id } });
  }

  revalidatePath("/admin/users");
  back({ ok: user.active ? "Пользователь отключён" : "Пользователь включён" });
}

export async function deleteUserAction(formData: FormData) {
  const me = await requireSuperAdmin();
  const id = String(formData.get("id") || "");
  if (!id) back({ error: "Некорректный запрос" });
  if (id === me.id) back({ error: "Нельзя удалить самого себя" });
  const user = await prisma.user.findUnique({ where: { id } });
  if (!user) back({ error: "Пользователь не найден" });
  if (user.role === "SUPER_ADMIN") {
    const otherAdmins = await prisma.user.count({ where: { role: "SUPER_ADMIN", id: { not: user.id } } });
    if (otherAdmins === 0) back({ error: "Нельзя удалить последнего супер-админа" });
  }
  await prisma.user.delete({ where: { id } });
  revalidatePath("/admin/users");
  back({ ok: "Пользователь удалён" });
}