import { getScheduleData, WEEKDAYS } from "@/lib/schedule";
import { ScheduleView } from "./schedule-view";
import { SiteCredit } from "./site-credit";
import Link from "next/link";
import { getCurrentUser, ensureBootstrap } from "@/lib/session";

export const dynamic = "force-dynamic";
export const revalidate = 0;

export default async function Home() {
  await ensureBootstrap();
  const [data, user] = await Promise.all([getScheduleData(), getCurrentUser()]);
  return (
    <main className="shell">
      <header className="top">
        <div className="brand">
          <div className="mark">ST</div>
          <div>
            <div className="eyebrow">SCHOOLTIME</div>
            <h1>Расписание — {data.schoolName}</h1>
            <p>Просмотр расписания уроков</p>
          </div>
        </div>
        <div className="top-actions">
          {user ? (
            <Link className="btn secondary" href="/admin">Админ-панель</Link>
          ) : (
            <Link className="btn secondary" href="/login">Вход для администратора</Link>
          )}
        </div>
      </header>

      <section className="intro">
        <div>
          <p className="eyebrow">ШКОЛЬНОЕ РАСПИСАНИЕ</p>
          <h2>Расписание занятий</h2>
          <p>Выберите параллель, чтобы быстро найти нужный класс. Для изменений расписания войдите как администратор.</p>
        </div>
      </section>

      <ScheduleView key="public-schedule" data={data} editable={false} />
      <footer>SchoolTime — {data.schoolName} <span>Публичный просмотр</span></footer>
      <SiteCredit />
    </main>
  );
}
