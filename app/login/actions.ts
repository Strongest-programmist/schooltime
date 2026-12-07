"use server";

import { authenticate, createSession, deleteCurrentSession } from "@/lib/session";
import { redirect } from "next/navigation";

export async function loginAction(formData: FormData) {
  const login = String(formData.get("login") || "");
  const password = String(formData.get("password") || "");
  const user = await authenticate(login, password);
  if (!user) {
    redirect("/login?error=" + encodeURIComponent("Неверный логин или пароль"));
  }
  await createSession(user.id);
  redirect("/admin");
}

export async function logoutAction() {
  await deleteCurrentSession();
  redirect("/login");
}
