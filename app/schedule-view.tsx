"use client";

import { Fragment, useEffect, useMemo, useState } from "react";
import type { ScheduleData } from "@/lib/schedule";

const WEEKDAYS = ["Понедельник", "Вторник", "Среда", "Четверг", "Пятница"] as const;
const WEEKDAY_SHORT = ["Пн", "Вт", "Ср", "Чт", "Пт"] as const;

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

function getMondayDate(baseDate = new Date(), weekOffset = 0): Date {
  const day = baseDate.getDay(); // 0=Sun ... 6=Sat
  // On Saturday (6) and Sunday (0), the default active week (offset 0) is the upcoming school week
  const diffToMon = (day === 6 ? 2 : day === 0 ? 1 : 1 - day) + weekOffset * 7;
  return new Date(baseDate.getFullYear(), baseDate.getMonth(), baseDate.getDate() + diffToMon);
}

function getWeekStartIso(baseDate = new Date(), weekOffset = 0): string {
  const monday = getMondayDate(baseDate, weekOffset);
  const yyyy = String(monday.getFullYear());
  const mm = String(monday.getMonth() + 1).padStart(2, "0");
  const dd = String(monday.getDate()).padStart(2, "0");
  return `${yyyy}-${mm}-${dd}`;
}

function getWeekDates(baseDate = new Date(), weekOffset = 0): string[] {
  const monday = getMondayDate(baseDate, weekOffset);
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
  const [weekOffset, setWeekOffset] = useState<0 | 1>(0);
  const [nowDate, setNowDate] = useState<Date>(() => new Date());

  useEffect(() => {
    const timer = setInterval(() => setNowDate(new Date()), 60_000);
    return () => clearInterval(timer);
  }, []);

  const currentWeekIso = useMemo(() => getWeekStartIso(nowDate, 0), [nowDate]);
  const nextWeekIso = useMemo(() => getWeekStartIso(nowDate, 1), [nowDate]);
  const currentWeekDates = useMemo(() => getWeekDates(nowDate, 0), [nowDate]);
  const nextWeekDates = useMemo(() => getWeekDates(nowDate, 1), [nowDate]);
  const activeWeekIso = weekOffset === 1 ? nextWeekIso : currentWeekIso;
  const weekDates = weekOffset === 1 ? nextWeekDates : currentWeekDates;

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
  // By default (until the user chooses otherwise) all weekdays are collapsed in the public view.
  const defaultCollapsed = editable ? [] : [0, 1, 2, 3, 4];
  const [collapsed, setCollapsed] = useState<number[]>(defaultCollapsed);

  useEffect(() => {
    try {
      const raw = localStorage.getItem(storageKey);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) setCollapsed(parsed.filter((n) => Number.isInteger(n) && n >= 0 && n < 7));
        else setCollapsed(defaultCollapsed);
      } else {
        setCollapsed(defaultCollapsed);
      }
    } catch {
      setCollapsed(defaultCollapsed);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [storageKey]);

  const toggleDay = (dayIdx: number) => {
    setCollapsed((prev) => {
      const next = prev.includes(dayIdx) ? prev.filter((d) => d !== dayIdx) : [...prev, dayIdx];
      try { localStorage.setItem(storageKey, JSON.stringify(next)); } catch {}
      return next;
    });
  };

  const keyFor = (dayIdx: number, lesson: number, cls: string, profId: string, wk: string = activeWeekIso) => `${wk || ""}|${dayIdx}|${lesson}|${cls}|${profId || ""}`;
  const slotHasAnyForWeek = (wk: string, dayIdx: number, lesson: number, cls: string) => {
    if (lessons[keyFor(dayIdx, lesson, cls, "", wk)]) return true;
    return profiles.some((p) => !!lessons[keyFor(dayIdx, lesson, cls, p.id, wk)]);
  };
  const isEmptyMarker = (cell: LessonCell | undefined) => !!cell && cell.subjectId === "__EMPTY__";
  const resolveLesson = (dayIdx: number, lesson: number, cls: string, profId: string) => {
    if (slotHasAnyForWeek(activeWeekIso, dayIdx, lesson, cls)) {
      const v = lessons[keyFor(dayIdx, lesson, cls, profId, activeWeekIso)];
      return isEmptyMarker(v) ? undefined : v;
    }
    const v = lessons[keyFor(dayIdx, lesson, cls, profId, "")];
    return isEmptyMarker(v) ? undefined : v;
  };
  const getLesson = resolveLesson;
  const hasProfileLessons = (dayIdx: number, lesson: number, cls: string) => profiles.some((p) => !!getLesson(dayIdx, lesson, cls, p.id));

  const openCell = (dayIdx: number, lessonNumber: number) => {
    if (!editable || !className) return;
    setError(null);
    const commonKey = keyFor(dayIdx, lessonNumber, className, "", activeWeekIso);
    setSelected(commonKey);
    const common = getLesson(dayIdx, lessonNumber, className, "");
    const split = profiles.length > 0 && !common && hasProfileLessons(dayIdx, lessonNumber, className);
    if (split) {
      setIsSplitMode(true);
      const drafts: Record<string, LessonCell> = {};
      for (const p of profiles) {
        drafts[p.id] = getLesson(dayIdx, lessonNumber, className, p.id) || { ...emptyCell, profileId: p.id };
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
    const [, d, n, cls] = selected.split("|");
    const dayIdx = Number(d);
    const lessonNumber = Number(n);
    const common = getLesson(dayIdx, lessonNumber, cls, "") || draft;
    const drafts: Record<string, LessonCell> = {};
    for (const p of profiles) {
      const existing = getLesson(dayIdx, lessonNumber, cls, p.id);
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

  const targetSaveWeeks = () => (weekOffset === 1 ? [nextWeekIso] : ["", currentWeekIso]);

  const postOne = async (
    clsName: string,
    dayIdx: number,
    lessonNumber: number,
    profId: string | null,
    payloadCell: LessonCell,
    wk: string,
    keepEmptyOverride = false
  ) => {
    const res = await fetch("/api/admin/lesson", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        className: clsName,
        weekStart: wk || null,
        weekday: dayIdx,
        lessonNumber,
        profileId: profId,
        subjectId: payloadCell.subjectId || null,
        teacherId: payloadCell.teacherId || null,
        roomId: payloadCell.roomId || null,
        keepEmptyOverride,
      }),
    });
    const payload = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(payload.error || "Не удалось сохранить");
  };

  const save = async () => {
    if (!selected) return;
    setSaving(true);
    setError(null);
    const [, dayIdxStr, lessonStr, clsName] = selected.split("|");
    const dayIdx = Number(dayIdxStr);
    const lessonNumber = Number(lessonStr);
    const weeks = targetSaveWeeks();

    try {
      const keepMarker = weekOffset === 1;
      if (isSplitMode) {
        for (const wk of weeks) {
          await postOne(clsName, dayIdx, lessonNumber, null, { ...emptyCell }, wk, keepMarker);
          for (const p of profiles) {
            const cell = splitDrafts[p.id] || { ...emptyCell, profileId: p.id };
            const cellEmpty = !cell.subjectId && !cell.teacherId && !cell.roomId;
            await postOne(clsName, dayIdx, lessonNumber, p.id, cell, wk, keepMarker && cellEmpty);
          }
        }
        setLessons((old) => {
          const copy = { ...old };
          for (const wk of weeks) {
            if (keepMarker && wk) copy[keyFor(dayIdx, lessonNumber, clsName, "", wk)] = { ...emptyCell, subjectId: "__EMPTY__" };
            else delete copy[keyFor(dayIdx, lessonNumber, clsName, "", wk)];
            for (const p of profiles) {
              const k = keyFor(dayIdx, lessonNumber, clsName, p.id, wk);
              const cell = splitDrafts[p.id] || { ...emptyCell, profileId: p.id };
              const subject = data.subjectsByGrade[clsName.match(/^\d+/)?.[0] || ""]?.find((s) => s.id === cell.subjectId)?.name || "";
              const teacher = data.teachers.find((t) => t.id === cell.teacherId)?.fullName || "";
              const room = data.rooms.find((r) => r.id === cell.roomId)?.name || "";
              const next: LessonCell = { subjectId: cell.subjectId, teacherId: cell.teacherId, roomId: cell.roomId, subject, teacher, room, profileId: p.id };
              if (!next.subjectId && !next.teacherId && !next.roomId) {
                if (keepMarker && wk) copy[k] = { ...emptyCell, subjectId: "__EMPTY__", profileId: p.id };
                else delete copy[k];
              } else copy[k] = next;
            }
          }
          return copy;
        });
      } else {
        for (const wk of weeks) {
          await postOne(clsName, dayIdx, lessonNumber, null, draft, wk, false);
          for (const p of profiles) {
            await postOne(clsName, dayIdx, lessonNumber, p.id, { ...emptyCell, profileId: p.id }, wk, false);
          }
        }
        setLessons((old) => {
          const copy = { ...old };
          for (const wk of weeks) {
            for (const p of profiles) delete copy[keyFor(dayIdx, lessonNumber, clsName, p.id, wk)];
            const k = keyFor(dayIdx, lessonNumber, clsName, "", wk);
            const subject = data.subjectsByGrade[clsName.match(/^\d+/)?.[0] || ""]?.find((s) => s.id === draft.subjectId)?.name || "";
            const teacher = data.teachers.find((t) => t.id === draft.teacherId)?.fullName || "";
            const room = data.rooms.find((r) => r.id === draft.roomId)?.name || "";
            const next: LessonCell = { subjectId: draft.subjectId, teacherId: draft.teacherId, roomId: draft.roomId, subject, teacher, room, profileId: "" };
            if (!next.subjectId && !next.teacherId && !next.roomId) delete copy[k];
            else copy[k] = next;
          }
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
    const weeks = targetSaveWeeks();
    try {
      if (profileIdToClear) {
        const hadWeekOverride = slotHasAnyForWeek(nextWeekIso, dayIdx, lessonNumber, className);
        if (weekOffset === 1 && !hadWeekOverride) {
          for (const p of profiles) {
            if (p.id === profileIdToClear) continue;
            const baseVal = lessons[keyFor(dayIdx, lessonNumber, className, p.id, "")];
            if (baseVal && !isEmptyMarker(baseVal)) {
              await postOne(className, dayIdx, lessonNumber, p.id, baseVal, nextWeekIso);
            }
          }
        }
        const keepProfileEmpty = weekOffset === 1;
        for (const wk of weeks) {
          await postOne(className, dayIdx, lessonNumber, profileIdToClear, { ...emptyCell, profileId: profileIdToClear }, wk, keepProfileEmpty);
        }
        setLessons((oldMap) => {
          const nmap = { ...oldMap };
          if (weekOffset === 1 && !hadWeekOverride) {
            for (const p of profiles) {
              if (p.id === profileIdToClear) continue;
              const baseVal = oldMap[keyFor(dayIdx, lessonNumber, className, p.id, "")];
              if (baseVal && !isEmptyMarker(baseVal)) nmap[keyFor(dayIdx, lessonNumber, className, p.id, nextWeekIso)] = baseVal;
            }
          }
          for (const wk of weeks) {
            if (keepProfileEmpty && wk) {
              nmap[keyFor(dayIdx, lessonNumber, className, profileIdToClear, wk)] = { ...emptyCell, subjectId: "__EMPTY__", profileId: profileIdToClear };
            } else {
              delete nmap[keyFor(dayIdx, lessonNumber, className, profileIdToClear, wk)];
            }
          }
          return nmap;
        });
        if (selected) {
          const [, sd, sl, sc] = selected.split("|");
          if (Number(sd) === dayIdx && Number(sl) === lessonNumber && sc === className) {
            if (isSplitMode) {
              setSplitDrafts((old) => ({ ...old, [profileIdToClear]: { ...emptyCell, profileId: profileIdToClear } }));
            }
          }
        }
      } else {
        const keepMarker = weekOffset === 1;
        for (const wk of weeks) {
          await postOne(className, dayIdx, lessonNumber, null, { ...emptyCell }, wk, keepMarker);
          for (const p of profiles) await postOne(className, dayIdx, lessonNumber, p.id, { ...emptyCell, profileId: p.id }, wk, false);
        }
        setLessons((oldMap) => {
          const nmap = { ...oldMap };
          for (const wk of weeks) {
            for (const p of profiles) delete nmap[keyFor(dayIdx, lessonNumber, className, p.id, wk)];
            if (keepMarker && wk) {
              nmap[keyFor(dayIdx, lessonNumber, className, "", wk)] = { ...emptyCell, subjectId: "__EMPTY__" };
            } else {
              delete nmap[keyFor(dayIdx, lessonNumber, className, "", wk)];
            }
          }
          return nmap;
        });
        if (selected) {
          const [, sd, sl, sc] = selected.split("|");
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
    const [, dayIdxStr, lessonStr] = selected.split("|");
    await clearSlot(Number(dayIdxStr), Number(lessonStr));
  };

  const selectedClassName = selected?.split("|")[3] || className;
  const parallel = selectedClassName.match(/^\d+/)?.[0] || grade || "5";
  const subjectOptions = data.subjectsByGrade[parallel] || [];
  const lessonNumbers = Array.from({ length: Math.max(data.settings.lessonsPerDay || 12, 12) }, (_, i) => i + 1);
  const activeProfileName = activeProfileId ? (profiles.find((p) => p.id === activeProfileId)?.name || "Профиль") : "Общий";
  const showSplitProfiles = !editable && activeProfileId === "" && profiles.length > 0;

  const renderLessonContent = (v: LessonCell | undefined, isCommonFallback = false) => {
    if (!v) return <span className="muted">—</span>;
    return (
      <>
        {isCommonFallback && <span className="common-badge">Общий</span>}
        <b>{v.subject || "—"}</b>
        {v.teacher ? <small>{v.teacher}</small> : null}
        {v.room ? <small>Каб. {v.room}</small> : null}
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
        {editable && (
          <div className="picker-row">
            <span className="picker-label">Неделя</span>
            <div className="picker-buttons">
              <button type="button" className={`pick-btn ${weekOffset === 0 ? "active" : ""}`} onClick={() => setWeekOffset(0)}>
                Текущая ({currentWeekDates[0]} – {currentWeekDates[4]})
              </button>
              <button type="button" className={`pick-btn ${weekOffset === 1 ? "active" : ""}`} onClick={() => setWeekOffset(1)}>
                Следующая ({nextWeekDates[0]} – {nextWeekDates[4]})
              </button>
            </div>
          </div>
        )}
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
          Выбран: <b>{className || "—"}</b>
          {(!editable && (selectedClass?.hasProfiles || profiles.length > 0)) ? <span> · {activeProfileName}</span> : null}
          <span> · {weekOffset === 1 ? `Следующая неделя (${nextWeekDates[0]} – ${nextWeekDates[4]})` : `Текущая неделя (${currentWeekDates[0]} – ${currentWeekDates[4]})`}</span>
        </div>
        {!editable && showSplitProfiles && (
          <p>Общий вид: общие уроки занимают всю ячейку. Если общего урока нет, показаны части профилей.</p>
        )}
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
                        <span className="day-toggle-text">
                          <span className="day-name-full">{day}</span>
                          <span className="day-name-short">{WEEKDAY_SHORT[dayIdx]}</span>
                          {dateStr ? <span className="day-date">{dateStr}</span> : null}
                        </span>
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

              return (
                <Fragment key={`${day}-group`}>
                  <tr className="day-header-row">
                    <td colSpan={3}>
                      <button type="button" className="day-header-toggle" onClick={() => toggleDay(dayIdx)} title="Свернуть день">
                        <span className="day-header-day">{day}</span>
                        {dateStr ? <span className="day-header-date">{dateStr}</span> : null}
                        <span className="day-header-arrow" aria-hidden="true">▼</span>
                      </button>
                    </td>
                  </tr>
                  {lessonNumbers.map((n) => {
                const bell = BELL_BY_LESSON[n];
                return (
                <tr key={`${day}-${n}`} className={n === 1 ? "day-start" : undefined}>
                  {n === 1 && (
                    <th className="day sticky" rowSpan={lessonNumbers.length}>
                      <button type="button" className="day-toggle" onClick={() => toggleDay(dayIdx)} title="Свернуть день">
                        <span className="day-toggle-icon" aria-hidden="true">▼</span>
                        <span className="day-toggle-text">
                          <span className="day-name-full">{day}</span>
                          <span className="day-name-short">{WEEKDAY_SHORT[dayIdx]}</span>
                          {dateStr ? <span className="day-date">{dateStr}</span> : null}
                        </span>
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
                            {common.teacher ? <small>{common.teacher}</small> : null}
                            {common.room ? <small>Каб. {common.room}</small> : null}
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
                                  {common.teacher ? <small>{common.teacher}</small> : null}
                                  {common.room ? <small>Каб. {common.room}</small> : null}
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
                              {v.teacher ? <small>{v.teacher}</small> : null}
                              {v.room ? <small>Каб. {v.room}</small> : null}
                            </>
                          ) : <span className="muted">—</span>}
                        </div>
                      );
                    })()}
                  </td>
                </tr>
              );
              })}
                </Fragment>
              );
            })}
          </tbody>
        </table>
      </div>

      {selected && editable && (
        <div className="overlay" onMouseDown={(e) => { if (e.target === e.currentTarget) setSelected(null); }}>
          <section className="dialog">
            <button className="close" onClick={() => setSelected(null)}>×</button>
            <p className="eyebrow">РЕДАКТИРОВАНИЕ УРОКА</p>
            <h2>{selectedClassName} — {WEEKDAYS[Number(selected.split("|")[1])]} — {selected.split("|")[2]} урок</h2>
            <p className="hint" style={{ marginTop: 0 }}>
              Неделя: <b>{weekOffset === 1 ? `Следующая (${nextWeekDates[0]} – ${nextWeekDates[4]})` : `Текущая (${currentWeekDates[0]} – ${currentWeekDates[4]})`}</b>
            </p>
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
