"use client";

import { useEffect, useMemo, useState } from "react";
import type { ScheduleData } from "@/lib/schedule";

const WEEKDAYS = ["Понедельник", "Вторник", "Среда", "Четверг", "Пятница"] as const;

const BELL_SCHEDULE = [
  { n: 1, time: "08:30 – 09:10", breakMin: 10 },
  { n: 2, time: "09:20 – 10:00", breakMin: 10 },
  { n: 3, time: "10:10 – 10:50", breakMin: 20 },
  { n: 4, time: "11:10 – 11:50", breakMin: 20 },
  { n: 5, time: "12:10 – 12:50", breakMin: 15 },
  { n: 6, time: "13:05 – 13:45", breakMin: 15, shift2: 1 },
  { n: 7, time: "14:00 – 14:40", breakMin: 20, shift2: 2 },
  { n: 8, time: "15:00 – 15:40", breakMin: 10, shift2: 3 },
  { n: 9, time: "15:50 – 16:30", breakMin: 10, shift2: 4 },
  { n: 10, time: "16:40 – 17:20", breakMin: 10, shift2: 5 },
  { n: 11, time: "17:30 – 18:10", breakMin: 10, shift2: 6 },
  { n: 12, time: "18:20 – 19:00", breakMin: 0, shift2: 7 },
] as const;

const BELL_BY_LESSON: Record<number, { time: string; breakMin: number; shift2?: number }> = Object.fromEntries(
  BELL_SCHEDULE.map((b) => [b.n, b])
);

function getWeekDates(baseDate = new Date()): string[] {
  const day = baseDate.getDay(); // 0=Sun ... 6=Sat
  // On Saturday (6) and Sunday (0), show the upcoming school week's Monday–Friday
  const diffToMon = day === 6 ? 2 : day === 0 ? 1 : 1 - day;
  const monday = new Date(baseDate.getFullYear(), baseDate.getMonth(), baseDate.getDate() + diffToMon);
  return Array.from({ length: 5 }, (_, i) => {
    const d = new Date(monday.getFullYear(), monday.getMonth(), monday.getDate() + i);
    const dd = String(d.getDate()).padStart(2, "0");
    const mm = String(d.getMonth() + 1).padStart(2, "0");
    return `${dd}.${mm}`;
  });
}

type LessonCell = { subjectId: string; teacherId: string; roomId: string; subject: string; teacher: string; room: string; profileId: string };
const emptyCell: LessonCell = { subjectId: "", teacherId: "", roomId: "", subject: "", teacher: "", room: "", profileId: "" };

export function ScheduleView({ data, editable }: { data: ScheduleData; editable: boolean }) {
  const grades = useMemo(() => Array.from(new Set(data.classes.map((c) => String(c.grade)))).sort((a, b) => Number(a) - Number(b)), [data.classes]);
  const [grade, setGrade] = useState(grades[0] || "5");
  const letters = useMemo(() => data.classes.filter((c) => String(c.grade) === grade).map((c) => c.letter), [data.classes, grade]);
  const [letter, setLetter] = useState(letters[0] || "А");
  const selectedClass = useMemo(() => data.classes.find((c) => String(c.grade) === grade && c.letter === letter) || data.classes.find((c) => String(c.grade) === grade) || data.classes[0] || null, [data.classes, grade, letter]);
  const profiles = selectedClass?.profiles || [];
  const [profileId, setProfileId] = useState<string>("");

  useEffect(() => {
    if (!letters.includes(letter)) setLetter(letters[0] || "");
  }, [letters, letter]);
  useEffect(() => {
    if (profileId && !profiles.find((p) => p.id === profileId)) setProfileId("");
  }, [selectedClass?.id, profiles, profileId]);

  const [lessons, setLessons] = useState<Record<string, LessonCell>>(data.lessons as Record<string, LessonCell>);
  const [selected, setSelected] = useState<string | null>(null);
  const [draft, setDraft] = useState<LessonCell>(emptyCell);
  const [splitDrafts, setSplitDrafts] = useState<Record<string, LessonCell>>({});
  const [isSplitMode, setIsSplitMode] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => { setLessons(data.lessons as Record<string, LessonCell>); }, [data.lessons]);

  const className = selectedClass?.name || "";
  // Admin panel: no profile selector, one cell per lesson. Public: profile selector works.
  const activeProfileId = editable ? "" : profileId;
  const storageKey = `schooltime:collapsed:${editable ? "admin" : "public"}`;
  const [collapsed, setCollapsed] = useState<number[]>([]);

  useEffect(() => {
    try {
      const raw = localStorage.getItem(storageKey);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) setCollapsed(parsed.filter((n) => Number.isInteger(n) && n >= 0 && n < 7));
        else setCollapsed([]);
      } else {
        setCollapsed([]);
      }
    } catch {
      setCollapsed([]);
    }
  }, [storageKey]);

  const toggleDay = (dayIdx: number) => {
    setCollapsed((prev) => {
      const next = prev.includes(dayIdx) ? prev.filter((d) => d !== dayIdx) : [...prev, dayIdx];
      try { localStorage.setItem(storageKey, JSON.stringify(next)); } catch {}
      return next;
    });
  };

  const keyFor = (dayIdx: number, lesson: number, cls: string, profId: string) => `${dayIdx}|${lesson}|${cls}|${profId || ""}`;
  const getLesson = (dayIdx: number, lesson: number, cls: string, profId: string) => lessons[keyFor(dayIdx, lesson, cls, profId)];
  const hasProfileLessons = (dayIdx: number, lesson: number, cls: string) => profiles.some((p) => !!getLesson(dayIdx, lesson, cls, p.id));

  const openCell = (dayIdx: number, lessonNumber: number) => {
    if (!editable || !className) return;
    setError(null);
    const commonKey = keyFor(dayIdx, lessonNumber, className, "");
    setSelected(commonKey);
    const common = lessons[commonKey];
    const split = profiles.length > 0 && !common && hasProfileLessons(dayIdx, lessonNumber, className);
    if (split) {
      setIsSplitMode(true);
      const drafts: Record<string, LessonCell> = {};
      for (const p of profiles) {
        drafts[p.id] = lessons[keyFor(dayIdx, lessonNumber, className, p.id)] || { ...emptyCell, profileId: p.id };
      }
      setSplitDrafts(drafts);
      setDraft({ ...emptyCell });
    } else {
      setIsSplitMode(false);
      setSplitDrafts({});
      setDraft(common || { ...emptyCell });
    }
  };

  const startSplit = () => {
    if (!selected) return;
    const [d, n, cls] = selected.split("|");
    const dayIdx = Number(d);
    const lessonNumber = Number(n);
    const common = lessons[keyFor(dayIdx, lessonNumber, cls, "")] || draft;
    const drafts: Record<string, LessonCell> = {};
    for (const p of profiles) {
      const existing = lessons[keyFor(dayIdx, lessonNumber, cls, p.id)];
      drafts[p.id] = existing || { ...common, profileId: p.id };
    }
    setSplitDrafts(drafts);
    setIsSplitMode(true);
  };

  const makeCommon = () => {
    const first = profiles.map((p) => splitDrafts[p.id]).find((v) => v && (v.subjectId || v.teacherId || v.roomId)) || { ...emptyCell };
    setDraft({ ...first, profileId: "" });
    setIsSplitMode(false);
  };

  const postOne = async (clsName: string, dayIdx: number, lessonNumber: number, profId: string | null, payloadCell: LessonCell) => {
    const res = await fetch("/api/admin/lesson", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        className: clsName,
        weekday: dayIdx,
        lessonNumber,
        profileId: profId,
        subjectId: payloadCell.subjectId || null,
        teacherId: payloadCell.teacherId || null,
        roomId: payloadCell.roomId || null,
      }),
    });
    const payload = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(payload.error || "Не удалось сохранить");
  };

  const save = async () => {
    if (!selected) return;
    setSaving(true);
    setError(null);
    const [dayIdxStr, lessonStr, clsName] = selected.split("|");
    const dayIdx = Number(dayIdxStr);
    const lessonNumber = Number(lessonStr);

    try {
      if (isSplitMode) {
        await postOne(clsName, dayIdx, lessonNumber, null, { ...emptyCell });
        for (const p of profiles) {
          const cell = splitDrafts[p.id] || { ...emptyCell, profileId: p.id };
          await postOne(clsName, dayIdx, lessonNumber, p.id, cell);
        }
        setLessons((old) => {
          const copy = { ...old };
          delete copy[keyFor(dayIdx, lessonNumber, clsName, "")];
          for (const p of profiles) {
            const k = keyFor(dayIdx, lessonNumber, clsName, p.id);
            const cell = splitDrafts[p.id] || { ...emptyCell, profileId: p.id };
            const subject = data.subjectsByGrade[clsName.match(/^\d+/)?.[0] || ""]?.find((s) => s.id === cell.subjectId)?.name || "";
            const teacher = data.teachers.find((t) => t.id === cell.teacherId)?.fullName || "";
            const room = data.rooms.find((r) => r.id === cell.roomId)?.name || "";
            const next: LessonCell = { subjectId: cell.subjectId, teacherId: cell.teacherId, roomId: cell.roomId, subject, teacher, room, profileId: p.id };
            if (!next.subjectId && !next.teacherId && !next.roomId) delete copy[k];
            else copy[k] = next;
          }
          return copy;
        });
      } else {
        await postOne(clsName, dayIdx, lessonNumber, null, draft);
        for (const p of profiles) {
          await postOne(clsName, dayIdx, lessonNumber, p.id, { ...emptyCell, profileId: p.id });
        }
        setLessons((old) => {
          const copy = { ...old };
          for (const p of profiles) delete copy[keyFor(dayIdx, lessonNumber, clsName, p.id)];
          const k = keyFor(dayIdx, lessonNumber, clsName, "");
          const subject = data.subjectsByGrade[clsName.match(/^\d+/)?.[0] || ""]?.find((s) => s.id === draft.subjectId)?.name || "";
          const teacher = data.teachers.find((t) => t.id === draft.teacherId)?.fullName || "";
          const room = data.rooms.find((r) => r.id === draft.roomId)?.name || "";
          const next: LessonCell = { subjectId: draft.subjectId, teacherId: draft.teacherId, roomId: draft.roomId, subject, teacher, room, profileId: "" };
          if (!next.subjectId && !next.teacherId && !next.roomId) delete copy[k];
          else copy[k] = next;
          return copy;
        });
      }
      setSelected(null);
    } catch (e: any) {
      setError(e.message || "Ошибка сохранения");
    } finally {
      setSaving(false);
    }
  };

  const clearSlot = async (dayIdx: number, lessonNumber: number, profileIdToClear?: string) => {
    if (!editable || !className) return;
    setSaving(true);
    setError(null);
    try {
      if (profileIdToClear) {
        // clear only one profile part in a split lesson
        await postOne(className, dayIdx, lessonNumber, profileIdToClear, { ...emptyCell, profileId: profileIdToClear });
        setLessons((oldMap) => {
          const nmap = { ...oldMap };
          delete nmap[keyFor(dayIdx, lessonNumber, className, profileIdToClear)];
          return nmap;
        });
        // if editor is open for same slot, keep it in sync
        if (selected) {
          const [sd, sl, sc] = selected.split("|");
          if (Number(sd) === dayIdx && Number(sl) === lessonNumber && sc === className) {
            if (isSplitMode) {
              setSplitDrafts((old) => ({ ...old, [profileIdToClear]: { ...emptyCell, profileId: profileIdToClear } }));
            }
          }
        }
      } else {
        await postOne(className, dayIdx, lessonNumber, null, { ...emptyCell });
        for (const p of profiles) await postOne(className, dayIdx, lessonNumber, p.id, { ...emptyCell, profileId: p.id });
        setLessons((oldMap) => {
          const nmap = { ...oldMap };
          delete nmap[keyFor(dayIdx, lessonNumber, className, "")];
          for (const p of profiles) delete nmap[keyFor(dayIdx, lessonNumber, className, p.id)];
          return nmap;
        });
        if (selected) {
          const [sd, sl, sc] = selected.split("|");
          if (Number(sd) === dayIdx && Number(sl) === lessonNumber && sc === className) setSelected(null);
        }
      }
    } catch (e: any) {
      setError(e.message || "Ошибка удаления");
    } finally {
      setSaving(false);
    }
  };

  const remove = async () => {
    if (!selected) return;
    const [dayIdxStr, lessonStr] = selected.split("|");
    await clearSlot(Number(dayIdxStr), Number(lessonStr));
  };

  const selectedClassName = selected?.split("|")[2] || className;
  const parallel = selectedClassName.match(/^\d+/)?.[0] || grade || "5";
  const subjectOptions = data.subjectsByGrade[parallel] || [];
  const lessonNumbers = Array.from({ length: Math.max(data.settings.lessonsPerDay || 12, 12) }, (_, i) => i + 1);
  const [weekDates, setWeekDates] = useState<string[]>(() => getWeekDates());
  useEffect(() => {
    const updateDates = () => setWeekDates(getWeekDates());
    updateDates();
    const timer = setInterval(updateDates, 60_000);
    return () => clearInterval(timer);
  }, []);
  const activeProfileName = activeProfileId ? (profiles.find((p) => p.id === activeProfileId)?.name || "Профиль") : "Общий";
  const showSplitProfiles = !editable && activeProfileId === "" && profiles.length > 0;

  const renderLessonContent = (v: LessonCell | undefined, isCommonFallback = false) => {
    if (!v) return <span className="muted">—</span>;
    return (
      <>
        {isCommonFallback && <span className="common-badge">Общий</span>}
        <b>{v.subject || "—"}</b>
        <small>{v.teacher || (isCommonFallback ? "" : "Учитель не указан")}</small>
        <small>{v.room ? `Каб. ${v.room}` : (isCommonFallback ? "" : "Кабинет не указан")}</small>
      </>
    );
  };

  return (
    <>
      <div className="class-picker">
        <div className="picker-row">
          <span className="picker-label">Параллель</span>
          <div className="picker-buttons">
            {grades.map((g) => (
              <button key={g} type="button" className={`pick-btn ${g === grade ? "active" : ""}`} onClick={() => setGrade(g)}>{g}</button>
            ))}
          </div>
        </div>
        <div className="picker-row">
          <span className="picker-label">Класс</span>
          <div className="picker-buttons">
            {letters.map((l) => (
              <button key={l} type="button" className={`pick-btn ${l === letter ? "active" : ""}`} onClick={() => setLetter(l)}>{grade}{l}</button>
            ))}
            {letters.length === 0 && <span className="muted">Нет классов</span>}
          </div>
        </div>
        {!editable && (selectedClass?.hasProfiles || profiles.length > 0) && (
          <div className="picker-row">
            <span className="picker-label">Профиль</span>
            <div className="picker-buttons">
              <button type="button" className={`pick-btn ${profileId === "" ? "active" : ""}`} onClick={() => setProfileId("")}>Общий</button>
              {profiles.map((p) => (
                <button key={p.id} type="button" className={`pick-btn ${profileId === p.id ? "active" : ""}`} onClick={() => setProfileId(p.id)}>{p.name}</button>
              ))}
            </div>
          </div>
        )}
      </div>

      <div className="toolbar">
        <div className="selected-badge">
          Выбран: <b>{className || "—"}</b>{(!editable && (selectedClass?.hasProfiles || profiles.length > 0)) ? <span> · {activeProfileName}</span> : null}
        </div>
        <p>{editable
          ? "Одна ячейка = один урок. Нажмите на ячейку, чтобы заполнить урок. Если у класса есть профили, внутри можно разделить урок по профилям."
          : (showSplitProfiles ? "Общий вид: общие уроки занимают всю ячейку. Если общего урока нет, показаны части профилей." : "Нажмите на день, чтобы свернуть или развернуть его. Состояние сохраняется.")}</p>
      </div>

      <div className="tableWrap single">
        <table className="schedule-table">
          <thead>
            <tr>
              <th className="sticky corner">День</th>
              <th className="lesson-head">Урок</th>
              <th className="class-col">{className || "Класс"}</th>
            </tr>
            {showSplitProfiles && (
              <tr className="profile-head-row">
                <th className="sticky corner profile-head-corner"></th>
                <th className="lesson-head profile-head-lesson"></th>
                <th className="class-col profile-head-cell">
                  <div className={`split-cell split-${Math.min(profiles.length, 4)}`}>
                    {profiles.map((p) => <div key={p.id} className="profile-head-tag">{p.name}</div>)}
                  </div>
                </th>
              </tr>
            )}
          </thead>
          <tbody>
            {WEEKDAYS.map((day, dayIdx) => {
              const isCollapsed = collapsed.includes(dayIdx);
              const dateStr = weekDates[dayIdx] || "";
              if (isCollapsed) {
                return (
                  <tr key={`${day}-collapsed`} className="collapsed-day-row day-start">
                    <th className="day sticky collapsed">
                      <button type="button" className="day-toggle" onClick={() => toggleDay(dayIdx)} title="Развернуть день">
                        <span className="day-toggle-icon" aria-hidden="true">▶</span>
                        <span className="day-toggle-text">{day}{dateStr ? ` · ${dateStr}` : ""}</span>
                      </button>
                    </th>
                    <td colSpan={2} className="collapsed-cell">
                      <button type="button" className="collapsed-open" onClick={() => toggleDay(dayIdx)}>
                        {day}{dateStr ? ` (${dateStr})` : ""} — день свернут, нажмите чтобы показать
                      </button>
                    </td>
                  </tr>
                );
              }

              return lessonNumbers.map((n) => {
                const bell = BELL_BY_LESSON[n];
                return (
                <tr key={`${day}-${n}`} className={n === 1 ? "day-start" : undefined}>
                  {n === 1 && (
                    <th className="day sticky" rowSpan={lessonNumbers.length}>
                      <button type="button" className="day-toggle" onClick={() => toggleDay(dayIdx)} title="Свернуть день">
                        <span className="day-toggle-icon" aria-hidden="true">▼</span>
                        <span className="day-toggle-text">{day}{dateStr ? ` · ${dateStr}` : ""}</span>
                      </button>
                    </th>
                  )}
                  <th className="lessonNo">
                    <div className="lessonNo-wrap">
                      <div className="lessonNo-title">
                        <span>{n}</span>
                        {bell?.shift2 ? <span className="shift2-tag" title={`${bell.shift2}-й урок 2-й смены`}>/ {bell.shift2} (2 см.)</span> : null}
                      </div>
                      {bell ? (
                        <>
                          <div className="lessonNo-time">{bell.time}</div>
                          {bell.breakMin > 0 && <div className="lessonNo-break">перемена {bell.breakMin} мин</div>}
                        </>
                      ) : null}
                    </div>
                  </th>
                  <td>
                    {showSplitProfiles ? (() => {
                      const common = getLesson(dayIdx, n, className, "");
                      if (common) {
                        return (
                          <div className="cell view filled common-full">
                            <span className="common-badge">Общий для всех профилей</span>
                            <b>{common.subject || "—"}</b>
                            <small>{common.teacher || ""}</small>
                            <small>{common.room ? `Каб. ${common.room}` : ""}</small>
                          </div>
                        );
                      }
                      return (
                        <div className={`split-cell split-${Math.min(profiles.length, 4)}`}>
                          {profiles.map((p) => {
                            const v = getLesson(dayIdx, n, className, p.id);
                            return (
                              <div key={p.id} className={`cell view split-part ${v ? "filled" : "empty"}`}>
                                {v ? renderLessonContent(v, false) : <span className="muted">—</span>}
                              </div>
                            );
                          })}
                        </div>
                      );
                    })() : (() => {
                      if (editable) {
                        const common = getLesson(dayIdx, n, className, "");
                        const split = !common && hasProfileLessons(dayIdx, n, className);
                        if (split) {
                          return (
                            <div className="cell split-summary-cell filled">
                              <div className={`split-cell split-${Math.min(profiles.length, 4)} compact`}>
                                {profiles.map((p) => {
                                  const v = getLesson(dayIdx, n, className, p.id);
                                  return (
                                    <div key={p.id} className={`split-part-preview ${v ? "" : "empty"}`}>
                                      <button type="button" className="split-part-open" onClick={() => openCell(dayIdx, n)} disabled={!className || saving} title={`Редактировать: ${p.name}`}>
                                        <span className="profile-tag">{p.name}</span>
                                        <span className="split-subject">{v?.subject || "—"}</span>
                                      </button>
                                      {v && (
                                        <button type="button" className="part-delete" title="Удалить урок профиля" aria-label="Удалить урок профиля" disabled={saving} onClick={(e) => { e.stopPropagation(); clearSlot(dayIdx, n, p.id); }}>×</button>
                                      )}
                                    </div>
                                  );
                                })}
                              </div>
                            </div>
                          );
                        }
                        return (
                          <div className="cell-wrap">
                            <button className={`cell ${common ? "filled" : "empty"}`} onClick={() => openCell(dayIdx, n)} disabled={!className || saving}>
                              {common ? (
                                <>
                                  <b>{common.subject || "—"}</b>
                                  <small>{common.teacher || "Учитель не указан"}</small>
                                  <small>{common.room ? `Каб. ${common.room}` : "Кабинет не указан"}</small>
                                </>
                              ) : <span className="muted">+</span>}
                            </button>
                            {common && <button type="button" className="cell-delete" title="Удалить урок" aria-label="Удалить урок" disabled={saving} onClick={(e) => { e.stopPropagation(); clearSlot(dayIdx, n); }}>×</button>}
                          </div>
                        );
                      }

                      const own = getLesson(dayIdx, n, className, activeProfileId);
                      const common = activeProfileId ? getLesson(dayIdx, n, className, "") : undefined;
                      const v = own || common;
                      const isCommonFallback = !!activeProfileId && !own && !!common;
                      return (
                        <div className={`cell view ${v ? "filled" : "empty"} ${isCommonFallback ? "common-fallback" : ""}`}>
                          {v ? (
                            <>
                              {isCommonFallback && <span className="common-badge">Общий урок</span>}
                              <b>{v.subject || "—"}</b>
                              <small>{v.teacher || ""}</small>
                              <small>{v.room ? `Каб. ${v.room}` : ""}</small>
                            </>
                          ) : <span className="muted">—</span>}
                        </div>
                      );
                    })()}
                  </td>
                </tr>
              );
              });
            })}
          </tbody>
        </table>
      </div>

      {selected && editable && (
        <div className="overlay" onMouseDown={(e) => { if (e.target === e.currentTarget) setSelected(null); }}>
          <section className="dialog">
            <button className="close" onClick={() => setSelected(null)}>×</button>
            <p className="eyebrow">РЕДАКТИРОВАНИЕ УРОКА</p>
            <h2>{selectedClassName} — {WEEKDAYS[Number(selected.split("|")[0])]} — {selected.split("|")[1]} урок</h2>
            {error && <div className="error">{error}</div>}

            {!isSplitMode ? (
              <>
                <label>Предмет</label>
                <select value={draft.subjectId} onChange={(e) => setDraft((d) => ({ ...d, subjectId: e.target.value }))}>
                  <option value="">— Не выбран —</option>
                  {subjectOptions.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
                </select>
                <label>Учитель</label>
                <select value={draft.teacherId} onChange={(e) => setDraft((d) => ({ ...d, teacherId: e.target.value }))}>
                  <option value="">— Не выбран —</option>
                  {data.teachers.map((t) => <option key={t.id} value={t.id}>{t.fullName}</option>)}
                </select>
                <label>Кабинет</label>
                <select value={draft.roomId} onChange={(e) => setDraft((d) => ({ ...d, roomId: e.target.value }))}>
                  <option value="">— Не выбран —</option>
                  {data.rooms.map((r) => <option key={r.id} value={r.id}>{r.name}</option>)}
                </select>

                {profiles.length > 0 && (
                  <button type="button" className="btn secondary" onClick={startSplit}>Разделить по профилям</button>
                )}
              </>
            ) : (
              <>
                <p className="hint" style={{marginTop:0}}>Урок разделён по профилям. Для каждого профиля можно выбрать свой предмет, учителя и кабинет.</p>
                <div className="split-editor">
                  {profiles.map((p) => {
                    const cell = splitDrafts[p.id] || { ...emptyCell, profileId: p.id };
                    return (
                      <div key={p.id} className="split-editor-card">
                        <div className="split-editor-title">{p.name}</div>
                        <label>Предмет</label>
                        <select value={cell.subjectId} onChange={(e) => setSplitDrafts((old) => ({ ...old, [p.id]: { ...(old[p.id] || { ...emptyCell, profileId: p.id }), subjectId: e.target.value } }))}>
                          <option value="">— Не выбран —</option>
                          {subjectOptions.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
                        </select>
                        <label>Учитель</label>
                        <select value={cell.teacherId} onChange={(e) => setSplitDrafts((old) => ({ ...old, [p.id]: { ...(old[p.id] || { ...emptyCell, profileId: p.id }), teacherId: e.target.value } }))}>
                          <option value="">— Не выбран —</option>
                          {data.teachers.map((t) => <option key={t.id} value={t.id}>{t.fullName}</option>)}
                        </select>
                        <label>Кабинет</label>
                        <select value={cell.roomId} onChange={(e) => setSplitDrafts((old) => ({ ...old, [p.id]: { ...(old[p.id] || { ...emptyCell, profileId: p.id }), roomId: e.target.value } }))}>
                          <option value="">— Не выбран —</option>
                          {data.rooms.map((r) => <option key={r.id} value={r.id}>{r.name}</option>)}
                        </select>
                      </div>
                    );
                  })}
                </div>
                <button type="button" className="btn secondary" onClick={makeCommon}>Сделать общим уроком</button>
              </>
            )}

            <div className="actions">
              <button className="danger" onClick={remove} disabled={saving}>Очистить</button>
              <button className="primary" onClick={save} disabled={saving}>{saving ? "Сохранение..." : "Сохранить"}</button>
            </div>
            <p className="hint">Изменения сохраняются в базе данных и видны всем на странице просмотра.</p>
          </section>
        </div>
      )}
    </>
  );
}
