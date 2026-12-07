import { requireSuperAdmin, ensureBootstrap } from "@/lib/session";
import { prisma } from "@/lib/db";
import { logoutAction } from "../../login/actions";
import Link from "next/link";
import { SiteCredit } from "../../site-credit";
import { createUserAction, deleteUserAction, toggleUserAction } from "./actions";

export const dynamic = "force-dynamic";

export default async function UsersPage({ searchParams }: { searchParams: Promise<{ error?: string; ok?: string }> }) {
  const me = await requireSuperAdmin();
  await ensureBootstrap();
  const params = await searchParams;
  const users = await prisma.user.findMany({ orderBy: [{ role: "desc" }, { createdAt: "asc" }] });

  return (
    <main className="shell">
      <header className="top">
        <div className="brand">
          <div className="mark">ST</div>
          <div>
            <div className="eyebrow">АДМИН-ПАНЕЛЬ</div>
            <h1>Пользователи</h1>
            <p>Управление доступом к редактированию расписания</p>
          </div>
        </div>
        <div className="top-actions">
          <span className="user-badge">{me.displayName} (супер-админ)</span>
          <Link className="btn secondary" href="/">На сайт</Link>
          <form action={logoutAction}><button className="btn ghost" type="submit">Выйти</button></form>
        </div>
      </header>

      <nav className="tabs">
        <Link href="/admin">Расписание</Link>
        <Link className="active" href="/admin/users">Пользователи</Link>
      </nav>

      <section className="catalogPanel">
        <h2>Добавить пользователя</h2>
        <p>Супер-админ может добавлять редакторов. Редакторы могут менять расписание и справочники, но не могут управлять пользователями.</p>
        {params.error && <div className="error">{params.error}</div>}
        {params.ok && <div className="success">{params.ok}</div>}

        <div className="catalogCard">
          <form action={createUserAction} className="stack">
            <div className="inline-form">
              <div style={{ flex: 1, minWidth: 180 }}>
                <label>Логин</label>
                <input name="login" placeholder="например: ivanova" required />
              </div>
              <div style={{ flex: 1, minWidth: 180 }}>
                <label>Имя</label>
                <input name="displayName" placeholder="Например: Иванова М.А." required />
              </div>
              <div style={{ flex: 1, minWidth: 180 }}>
                <label>Пароль</label>
                <input name="password" type="text" placeholder="Пароль" required />
              </div>
              <div style={{ minWidth: 180 }}>
                <label>Роль</label>
                <select name="role" defaultValue="EDITOR">
                  <option value="EDITOR">Редактор (может менять расписание)</option>
                  <option value="SUPER_ADMIN">Супер-админ</option>
                </select>
              </div>
              <div style={{ alignSelf: "end" }}>
                <button className="primary" type="submit">Добавить</button>
              </div>
            </div>
          </form>
        </div>

        <div className="catalogCard">
          <h3>Список пользователей</h3>
          <div className="tableWrap" style={{ maxHeight: "none" }}>
            <table className="user-table" style={{ minWidth: 700 }}>
              <thead>
                <tr>
                  <th>Логин</th>
                  <th>Имя</th>
                  <th>Роль</th>
                  <th>Статус</th>
                  <th>Действия</th>
                </tr>
              </thead>
              <tbody>
                {users.map((u) => (
                  <tr key={u.id}>
                    <td><b>{u.login}</b></td>
                    <td>{u.displayName}</td>
                    <td>{u.role === "SUPER_ADMIN" ? "Супер-админ" : "Редактор"}</td>
                    <td>{u.active ? "Активен" : "Отключён"}</td>
                    <td>
                      {u.id === me.id ? (
                        <span className="muted">Это вы</span>
                      ) : (
                        <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
                          <form action={toggleUserAction}>
                            <input type="hidden" name="id" value={u.id} />
                            <button className="btn secondary" type="submit">{u.active ? "Отключить" : "Включить"}</button>
                          </form>
                          <form action={deleteUserAction}>
                            <input type="hidden" name="id" value={u.id} />
                            <button className="btn ghost" type="submit">Удалить</button>
                          </form>
                        </div>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="hint">Нельзя удалить или отключить самого себя. Рекомендуется иметь как минимум одного активного супер-админа.</p>
        </div>
      </section>
      <SiteCredit />
    </main>
  );
}
