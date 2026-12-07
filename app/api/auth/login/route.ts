import { NextResponse } from "next/server";
import { authenticate, createSession, deleteCurrentSession } from "@/lib/session";

export async function POST(request: Request) {
  const form = await request.formData().catch(() => null);
  const login = String(form?.get("login") || "");
  const password = String(form?.get("password") || "");
  const user = await authenticate(login, password);
  if (!user) return NextResponse.json({ error: "Неверный логин или пароль" }, { status: 401 });
  await createSession(user.id);
  return NextResponse.json({ ok: true });
}

export async function DELETE() {
  await deleteCurrentSession();
  return NextResponse.json({ ok: true });
}
