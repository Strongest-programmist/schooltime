import { getScheduleData } from "@/lib/schedule";
import { requireUser } from "@/lib/session";
import { ScheduleView } from "../schedule-view";
import { SiteCredit } from "../site-credit";
import { logoutAction } from "../login/actions";
import Link from "next/link";
import { CatalogManagerClient } from "./catalog-manager";

export const dynamic = "force-dynamic";
export const revalidate = 0;

export default async function AdminPage() {
  const user = await requireUser();
  const data = await getScheduleData();

  return (
    <main className="shell">
      <header className="top">
        <div className="brand">
          <div className="mark">ST</div>
          <div>
            <div className="eyebrow">АДМИН-ПАНЕЛЬ</div>
            <h1>Расписание — {data.schoolName}</h1>
            <p>Редактирование расписания</p>
          </div>
        </div>
        <div className="top-actions">
          <span className="user-badge">{user.displayName} ({user.role === "SUPER_ADMIN" ? "супер-админ" : "редактор"})</span>
          <Link className="btn secondary" href="/">На сайт</Link>
          <form action={logoutAction}><button className="btn ghost" type="submit">Выйти</button></form>
        </div>
      </header>

      <nav className="tabs">
        <Link className="active" href="/admin">Расписание</Link>
        {user.role === "SUPER_ADMIN" && <Link href="/admin/users">Пользователи</Link>}
      </nav>

      <section className="intro" style={{ marginTop: 18 }}>
        <div>
          <p className="eyebrow">РЕДАКТИРОВАНИЕ</p>
          <h2>Управление расписанием</h2>

        </div>
      </section>

      <ScheduleView key="admin-schedule" data={data} editable={true} />

      <CatalogManagerClient data={data} />

      <footer>SchoolTime — {data.schoolName} <span>Администрирование</span></footer>
      <SiteCredit />
    </main>
  );
}
