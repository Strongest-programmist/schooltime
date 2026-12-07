import { loginAction } from "./actions";
import { SiteCredit } from "../site-credit";
import { getCurrentUser, ensureBootstrap } from "@/lib/session";
import { redirect } from "next/navigation";

export const dynamic = "force-dynamic";

export default async function LoginPage({ searchParams }: { searchParams: Promise<{ error?: string }> }) {
  await ensureBootstrap();
  const user = await getCurrentUser();
  if (user) redirect("/admin");
  const params = await searchParams;
  const error = params.error;

  return (
    <main className="auth-wrap">
      <form className="auth-card" action={loginAction}>
        <div className="eyebrow">SCHOOLTIME</div>
        <h1>Вход для администратора</h1>
        <p>Введите логин и пароль, чтобы изменить расписание.</p>
        {error && <div className="error">{error}</div>}
        <label htmlFor="login">Логин</label>
        <input id="login" name="login" placeholder="Например: admin" required autoComplete="username" />
        <label htmlFor="password">Пароль</label>
        <input id="password" name="password" type="password" placeholder="Пароль" required autoComplete="current-password" />
        <button className="primary" type="submit">Войти</button>
        <p className="hint">Публичное расписание доступно без входа на главной странице.</p>
      </form>
      <SiteCredit />
    </main>
  );
}
