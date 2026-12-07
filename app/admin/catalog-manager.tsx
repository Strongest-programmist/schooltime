"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import type { ScheduleData } from "@/lib/schedule";

const GRADES = ["5", "6", "7", "8", "9", "10", "11"];

export function CatalogManagerClient({ data }: { data: ScheduleData }) {
  const router = useRouter();
  const [classes, setClasses] = useState(data.classes);
  const [teachers, setTeachers] = useState(data.teachers);
  const [rooms, setRooms] = useState(data.rooms);
  const [subjectsByGrade, setSubjectsByGrade] = useState(data.subjectsByGrade);
  const [grade, setGrade] = useState("5");
  const [subjectName, setSubjectName] = useState("");
  const [teacherName, setTeacherName] = useState("");
  const [roomName, setRoomName] = useState("");
  const [profileClassId, setProfileClassId] = useState(data.classes[0]?.id || "");
  const [profileName, setProfileName] = useState("");
  const [msg, setMsg] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const selectedProfileClass = useMemo(() => classes.find((c) => c.id === profileClassId) || classes[0] || null, [classes, profileClassId]);

  async function post(payload: any) {
    setBusy(true); setErr(null); setMsg(null);
    try {
      const res = await fetch("/api/admin/catalog", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(payload) });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(json.error || "Ошибка");
      router.refresh();
      return json;
    } finally { setBusy(false); }
  }

  const addSubject = async () => {
    const name = subjectName.trim();
    if (!name) return;
    try {
      const json = await post({ action: "addSubject", grade: Number(grade), name });
      setSubjectsByGrade((old) => {
        const list = [...(old[grade] || [])];
        if (!list.find((s) => s.id === json.item.id)) list.push(json.item);
        list.sort((a, b) => a.name.localeCompare(b.name, "ru"));
        return { ...old, [grade]: list };
      });
      setSubjectName(""); setMsg("Предмет добавлен.");
    } catch (e: any) { setErr(e.message); }
  };

  const removeSubject = async (id: string) => {
    if (!confirm("Удалить предмет?")) return;
    try {
      await post({ action: "deleteSubject", id });
      setSubjectsByGrade((old) => ({ ...old, [grade]: (old[grade] || []).filter((s) => s.id !== id) }));
      setMsg("Предмет удалён.");
    } catch (e: any) { setErr(e.message); }
  };

  const addTeacher = async () => {
    const fullName = teacherName.trim();
    if (!fullName) return;
    try {
      const json = await post({ action: "addTeacher", fullName });
      setTeachers((old) => [...old.filter(t => t.id !== json.item.id), json.item].sort((a,b)=>a.fullName.localeCompare(b.fullName,"ru")));
      setTeacherName(""); setMsg("Учитель добавлен.");
    } catch (e: any) { setErr(e.message); }
  };

  const removeTeacher = async (id: string) => {
    if (!confirm("Удалить учителя?")) return;
    try { await post({ action: "deleteTeacher", id }); setTeachers((old) => old.filter((t) => t.id !== id)); setMsg("Учитель удалён."); }
    catch (e: any) { setErr(e.message); }
  };

  const addRoom = async () => {
    const name = roomName.trim();
    if (!name) return;
    try {
      const json = await post({ action: "addRoom", name });
      setRooms((old) => [...old.filter(r => r.id !== json.item.id), json.item].sort((a,b)=>a.name.localeCompare(b.name,"ru")));
      setRoomName(""); setMsg("Кабинет добавлен.");
    } catch (e: any) { setErr(e.message); }
  };

  const removeRoom = async (id: string) => {
    if (!confirm("Удалить кабинет?")) return;
    try { await post({ action: "deleteRoom", id }); setRooms((old) => old.filter((r) => r.id !== id)); setMsg("Кабинет удалён."); }
    catch (e: any) { setErr(e.message); }
  };

  const addProfile = async () => {
    const name = profileName.trim();
    if (!name || !selectedProfileClass) return;
    try {
      const json = await post({ action: "addProfile", classId: selectedProfileClass.id, name });
      setClasses((old) => old.map((c) => {
        if (c.id !== selectedProfileClass.id) return c;
        const profiles = [...c.profiles.filter((p) => p.id !== json.item.id), { id: json.item.id, name: json.item.name }].sort((a,b)=>a.name.localeCompare(b.name,"ru"));
        return { ...c, hasProfiles: profiles.length > 0, profiles };
      }));
      setProfileName(""); setMsg("Профиль добавлен.");
    } catch (e: any) { setErr(e.message); }
  };

  const removeProfile = async (id: string) => {
    if (!confirm("Удалить профиль? Уроки этого профиля будут отвязаны/удалены из сетки профиля.")) return;
    try {
      await post({ action: "deleteProfile", id });
      setClasses((old) => old.map((c) => {
        if (c.id !== selectedProfileClass?.id) return c;
        const profiles = c.profiles.filter((p) => p.id !== id);
        return { ...c, hasProfiles: profiles.length > 0, profiles };
      }));
      setMsg("Профиль удалён.");
    } catch (e: any) { setErr(e.message); }
  };

  const list = subjectsByGrade[grade] || [];

  return (
    <section className="catalogPanel">
      <h2>Справочники</h2>
      <p>Сначала заполните предметы, учителей и кабинеты — потом их можно выбирать в расписании.</p>
      {err && <div className="error">{err}</div>}
      {msg && <div className="success">{msg}</div>}

      <div className="catalogCard">
        <h3>Предметы по параллелям</h3>
        <p>Выберите параллель и добавьте предметы, которые есть у этого класса.</p>
        <div className="toolbar">
          <div>
            <label>Параллель</label>
            <select value={grade} onChange={(e) => setGrade(e.target.value)}>
              {GRADES.map((g) => <option key={g} value={g}>{g} класс</option>)}
            </select>
          </div>
          <div>
            <label>Название предмета</label>
            <input placeholder="Например: Математика" value={subjectName} onChange={(e) => setSubjectName(e.target.value)} />
          </div>
          <div style={{ alignSelf: "end" }}>
            <button className="primary" onClick={addSubject} disabled={busy}>Добавить предмет</button>
          </div>
        </div>
        <div className="chips">
          {list.map((s) => (
            <span key={s.id}>{s.name} <button aria-label={`Удалить ${s.name}`} onClick={() => removeSubject(s.id)}>×</button></span>
          ))}
          {list.length === 0 && <span className="muted">Пока нет предметов для этой параллели.</span>}
        </div>
      </div>

      <div className="catalogCard">
        <h3>Профили / группы класса</h3>
        <p>Если у класса есть профили (например, «Физ-мат», «Гуманитарный») или группы, добавьте их здесь. Тогда при выборе класса появятся кнопки профилей, и расписание можно будет вести отдельно.</p>
        <div className="toolbar">
          <div>
            <label>Класс</label>
            <select value={selectedProfileClass?.id || ""} onChange={(e) => setProfileClassId(e.target.value)}>
              {classes.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
            </select>
          </div>
          <div>
            <label>Название профиля/группы</label>
            <input placeholder="Например: Физ-мат" value={profileName} onChange={(e) => setProfileName(e.target.value)} />
          </div>
          <div style={{ alignSelf: "end" }}>
            <button className="primary" onClick={addProfile} disabled={busy || !selectedProfileClass}>Добавить профиль</button>
          </div>
        </div>
        <div className="chips">
          {(selectedProfileClass?.profiles || []).map((p) => (
            <span key={p.id}>{p.name} <button aria-label={`Удалить ${p.name}`} onClick={() => removeProfile(p.id)}>×</button></span>
          ))}
          {(!selectedProfileClass || selectedProfileClass.profiles.length === 0) && <span className="muted">У этого класса пока нет профилей (используется общее расписание).</span>}
        </div>
      </div>

      <div className="catalogGrid">
        <div className="catalogCard">
          <h3>Учителя</h3>
          <div className="stack">
            <div className="inline-form">
              <div style={{ flex: 1 }}>
                <label>ФИО учителя</label>
                <input placeholder="Например: Иванова И.И." value={teacherName} onChange={(e) => setTeacherName(e.target.value)} />
              </div>
              <button className="primary" onClick={addTeacher} disabled={busy}>Добавить</button>
            </div>
            <div className="chips">
              {teachers.map((t) => (
                <span key={t.id}>{t.fullName} <button aria-label={`Удалить ${t.fullName}`} onClick={() => removeTeacher(t.id)}>×</button></span>
              ))}
              {teachers.length === 0 && <span className="muted">Пока нет учителей.</span>}
            </div>
          </div>
        </div>

        <div className="catalogCard">
          <h3>Кабинеты</h3>
          <div className="stack">
            <div className="inline-form">
              <div style={{ flex: 1 }}>
                <label>Номер/название кабинета</label>
                <input placeholder="Например: 204" value={roomName} onChange={(e) => setRoomName(e.target.value)} />
              </div>
              <button className="primary" onClick={addRoom} disabled={busy}>Добавить</button>
            </div>
            <div className="chips">
              {rooms.map((r) => (
                <span key={r.id}>{r.name} <button aria-label={`Удалить ${r.name}`} onClick={() => removeRoom(r.id)}>×</button></span>
              ))}
              {rooms.length === 0 && <span className="muted">Пока нет кабинетов.</span>}
            </div>
          </div>
        </div>
      </div>
      <p className="hint">Справочники общие для школы. Удаление предмета/учителя/кабинета уберёт его из ячеек расписания.</p>
    </section>
  );
}