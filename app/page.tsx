 "use client";
import { useMemo, useState } from "react";

const classes = ["5А","5Б","5В","6А","6Б","6В","7А","7Б","7В","8А","8Б","8В","9А","9Б","9В","10А","10Б","11А","11Б"];
const days = ["Понедельник","Вторник","Среда","Четверг","Пятница"];
const initialSubjects: Record<string,string[]> = {
  "5": ["Математика","Русский язык","Литература","История","Английский язык","Биология","География","Информатика","Физкультура"],
  "6": ["Математика","Русский язык","Литература","История","Английский язык","Биология","География","Информатика","Физкультура"],
  "7": ["Алгебра","Геометрия","Русский язык","Литература","История","Английский язык","Физика","Биология","Информатика"],
  "8": ["Алгебра","Геометрия","Русский язык","Литература","История","Английский язык","Физика","Химия","Информатика"],
  "9": ["Алгебра","Геометрия","Русский язык","Литература","История","Английский язык","Физика","Химия","Информатика"],
  "10": ["Алгебра","Геометрия","Русский язык","Литература","История","Английский язык","Физика","Химия","Информатика"],
  "11": ["Алгебра","Геометрия","Русский язык","Литература","История","Английский язык","Физика","Химия","Информатика"]
};
type Lesson = { subject:string; teacher:string; room:string; profile:string };
type Catalog = { teachers:string[]; rooms:string[] };
const emptyCatalog: Catalog = { teachers: [], rooms: [] };

export default function Home() {
  const [activeTab,setActiveTab] = useState<"schedule"|"catalogs">("schedule");
  const [filter,setFilter] = useState("Все классы");
  const [subjects,setSubjects] = useState(initialSubjects);
  const [catalog,setCatalog] = useState<Catalog>(emptyCatalog);
  const [lessons,setLessons] = useState<Record<string,Lesson>>({});
  const [selected,setSelected] = useState<string|null>(null);
  const [draft,setDraft] = useState<Lesson>({subject:"",teacher:"",room:"",profile:"Общий урок"});
  const [newValue,setNewValue] = useState("");
  const [subjectGrade,setSubjectGrade] = useState("5");
  const [subjectName,setSubjectName] = useState("");
  const [catalogType,setCatalogType] = useState<"teachers"|"rooms">("teachers");
  const visibleClasses = useMemo(()=>filter==="Все классы"?classes:classes.filter(c=>c.startsWith(filter)),[filter]);
  const keyFor = (day:string, lesson:number, cls:string)=>`${day}|${lesson}|${cls}`;
  const openCell = (key:string) => { setSelected(key); setDraft(lessons[key] || {subject:"",teacher:"",room:"",profile:"Общий урок"}); };
  const save = () => { if(!selected) return; setLessons(old=>({...old,[selected]:draft})); setSelected(null); };
  const remove = () => { if(!selected) return; setLessons(old=>{const n={...old};delete n[selected];return n;});setSelected(null); };
  const parallel = selected?.split("|")[2]?.match(/^\d+/)?.[0] || "5";
  const list = subjects[parallel] || [];
  const addCatalog = () => { const v=newValue.trim(); if(!v)return; setCatalog(c=>({...c,[catalogType]:Array.from(new Set([...c[catalogType],v]))}));setNewValue(""); };
  const addSubject = () => { const v=subjectName.trim(); if(!v || (subjects[subjectGrade]||[]).includes(v)) return; setSubjects(s=>({...s,[subjectGrade]:[...(s[subjectGrade]||[]),v]}));setSubjectName(""); };
  return <main className="shell">
    <header className="top"><div className="brand"><div className="mark">ST</div><div><div className="eyebrow">SCHOOLTIME</div><h1>МАОУ Лицей №67</h1><p>Электронное расписание</p></div></div><span className="status">Предварительная версия</span></header>
    <section className="intro"><div><p className="eyebrow">ШКОЛЬНОЕ РАСПИСАНИЕ</p><h2>Всё расписание — в одной таблице</h2><p>Выбирайте класс, открывайте ячейку урока и редактируйте предмет, учителя и кабинет.</p></div><div className="week">Понедельник — пятница<br/><b>Одна смена · 40 минут урок</b></div></section>
    <nav className="tabs"><button className={activeTab==="schedule"?"active":""} onClick={()=>setActiveTab("schedule")}>Расписание</button><button className={activeTab==="catalogs"?"active":""} onClick={()=>setActiveTab("catalogs")}>Справочники</button></nav>
    {activeTab==="schedule" ? <>
      <div className="toolbar"><div><label>Параллель</label><select value={filter} onChange={e=>setFilter(e.target.value)}><option>Все классы</option>{["5","6","7","8","9","10","11"].map(x=><option key={x} value={x}>{x} параллель</option>)}</select></div><p>Нажмите на ячейку, чтобы добавить или изменить урок.</p></div>
      <div className="tableWrap"><table><thead><tr><th className="sticky">День / урок</th>{visibleClasses.map(c=><th key={c}>{c}</th>)}</tr></thead><tbody>{days.map(day=><>{[1,2,3,4,5,6,7,8].map(n=><tr key={day+n}>{n===1&&<th className="day sticky" rowSpan={8}>{day}</th>}<th className="lessonNo">{n}</th>{visibleClasses.map(cls=>{const k=keyFor(day,n,cls),v=lessons[k];return <td key={cls}><button className={`cell ${v?"filled":""}`} onClick={()=>openCell(k)}>{v?<><b>{v.subject}</b><small>{v.teacher || "Учитель не указан"}</small><small>каб. {v.room || "—"}</small></>:<span>+ Добавить</span>}</button></td>})}</tr>)}</>)}</tbody></table></div>
      <p className="hint">Таблица прокручивается по горизонтали. Профильные группы для классов А и Б будут уточняться в редакторе и храниться отдельно.</p>
    </> : <section className="catalogPanel"><h2>Справочники школы</h2><p>Предметы задаются отдельно для каждой параллели и доступны всем классам этой параллели.</p><div className="catalogCard"><h3>Предметы по параллелям</h3><p>Выберите параллель, чтобы добавить или удалить предметы общего списка.</p><div className="toolbar"><select value={subjectGrade} onChange={e=>setSubjectGrade(e.target.value)}>{Object.keys(subjects).map(g=><option key={g} value={g}>{g} параллель</option>)}</select><input placeholder="Название предмета" value={subjectName} onChange={e=>setSubjectName(e.target.value)}/><button className="primary" onClick={addSubject}>Добавить предмет</button></div><div className="chips">{(subjects[subjectGrade]||[]).map(s=><span key={s}>{s} <button aria-label={`Удалить ${s}`} onClick={()=>setSubjects(old=>({...old,[subjectGrade]:old[subjectGrade].filter(x=>x!==s)}))}>×</button></span>)}</div></div><div className="catalogCard"><h3>Учителя и кабинеты</h3><div className="toolbar"><select value={catalogType} onChange={e=>setCatalogType(e.target.value as "teachers"|"rooms")}><option value="teachers">Учителя</option><option value="rooms">Кабинеты</option></select><input placeholder={catalogType==="teachers"?"ФИО учителя":"Номер кабинета"} value={newValue} onChange={e=>setNewValue(e.target.value)}/><button className="primary" onClick={addCatalog}>Добавить</button></div><div className="chips">{catalog[catalogType].map(x=><span key={x}>{x}</span>)}</div></div></section>}
    {selected&&<div className="overlay" onMouseDown={e=>{if(e.target===e.currentTarget)setSelected(null)}}><section className="dialog"><button className="close" onClick={()=>setSelected(null)}>×</button><p className="eyebrow">РЕДАКТОР УРОКА</p><h2>{selected.split("|")[2]} · {selected.split("|")[0]} · {selected.split("|")[1]} урок</h2><label>Предмет</label><select value={draft.subject} onChange={e=>setDraft(d=>({...d,subject:e.target.value}))}><option value="">Выберите предмет</option>{list.map(x=><option key={x}>{x}</option>)}</select><label>Учитель</label><select value={draft.teacher} onChange={e=>setDraft(d=>({...d,teacher:e.target.value}))}><option value="">Выберите учителя</option>{catalog.teachers.map(x=><option key={x}>{x}</option>)}</select><label>Кабинет</label><select value={draft.room} onChange={e=>setDraft(d=>({...d,room:e.target.value}))}><option value="">Выберите кабинет</option>{catalog.rooms.map(x=><option key={x}>{x}</option>)}</select><label>Группа / профиль</label><select value={draft.profile} onChange={e=>setDraft(d=>({...d,profile:e.target.value}))}><option>Общий урок</option><option>Соцлингвистический</option><option>Химико-биологический</option><option>Физмат</option><option>Инфомат</option><option>Подгруппа 1</option><option>Подгруппа 2</option></select><div className="actions"><button className="danger" onClick={remove}>Очистить ячейку</button><button className="primary" onClick={save}>Сохранить</button></div><p className="hint">Сейчас это демонстрационный редактор в браузере: данные не сохраняются в общей базе.</p></section></div>}
    <footer>SchoolTime · МАОУ Лицей №67 <span>Демонстрационный прототип</span></footer>
  </main>;
}