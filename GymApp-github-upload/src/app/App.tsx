import { useEffect, useMemo, useState } from "react";
import type * as React from "react";
import { NavLink, Route, Routes, useNavigate, useSearchParams } from "react-router-dom";
import {
  Activity,
  CalendarDays,
  Dumbbell,
  Library,
  Minus,
  Play,
  Plus,
  Search,
  Settings,
  TimerReset,
  Trash2
} from "lucide-react";
import type { BodySide, DailyGoal, DailyGoalType, Exercise, ExerciseCategory, ExerciseGroup, ExerciseType, InjuryEntry, PlannedSetTarget, RecoveryEntry, RecoveryType, SessionExercise, SessionSet, SetKind, WorkoutFeeling, WorkoutPlan, WorkoutSession } from "../domain/models";
import { bodySideLabels, dailyGoalTypeLabels, exerciseCategoryLabels, exerciseGroupLabels, exerciseTypeLabels, feelingLabels, recoveryTypeLabels, setKindLabels } from "../domain/labels";
import { createId } from "../utils/ids";
import { formatClock, formatDate, formatDuration, nowIso, sameDay } from "../utils/date";
import { createPlanExercise, createSessionExerciseFromExercise, createSessionFromPlan, nextSetIndex } from "../domain/workout";
import {
  clearActiveDraft,
  deleteExercise,
  deletePlan,
  getActiveDraft,
  listExercises,
  listDailyGoals,
  listInjuryEntries,
  listPlans,
  listRecoveryEntries,
  listSessions,
  saveActiveDraft,
  saveDailyGoal,
  saveExercise,
  saveInjuryEntry,
  savePlan,
  saveRecoveryEntry,
  saveSession
} from "../data/repositories";
import { buildExportPayload, importPayload } from "../utils/exportImport";

type AppData = {
  exercises: Exercise[];
  plans: WorkoutPlan[];
  sessions: WorkoutSession[];
  activeSession?: WorkoutSession;
  dailyGoals: DailyGoal[];
  recoveryEntries: RecoveryEntry[];
  injuryEntries: InjuryEntry[];
};

const emptyData: AppData = {
  exercises: [],
  plans: [],
  sessions: [],
  dailyGoals: [],
  recoveryEntries: [],
  injuryEntries: []
};

const exerciseGroupOrder: ExerciseGroup[] = ["warmup", "main", "accessory", "core", "mobility", "other"];
const exerciseCategoryOrder: ExerciseCategory[] = ["warmupMobility", "core", "cardioPlyo", "upperHeavy", "lowerHeavy", "lowerUnilateral", "upperUnilateral"];
const dailyGoalTypeOrder: DailyGoalType[] = ["strength", "power", "recovery", "mobility", "core", "skill", "rest"];
const recoveryTypeOrder: RecoveryType[] = ["stretch", "foamRoll", "mobility", "massage", "heat", "ice", "other"];
const bodySideOrder: BodySide[] = ["left", "right", "both", "na"];

export function App() {
  const [data, setData] = useState<AppData>(emptyData);
  const [loading, setLoading] = useState(true);

  async function refresh() {
    const [exercises, plans, sessions, activeSession, dailyGoals, recoveryEntries, injuryEntries] = await Promise.all([
      listExercises(),
      listPlans(),
      listSessions(),
      getActiveDraft(),
      listDailyGoals(),
      listRecoveryEntries(),
      listInjuryEntries()
    ]);
    setData({ exercises, plans, sessions, activeSession, dailyGoals, recoveryEntries, injuryEntries });
    setLoading(false);
  }

  useEffect(() => {
    refresh();
  }, []);

  const appContext = {
    ...data,
    refresh,
    setActiveSession: async (session?: WorkoutSession) => {
      if (session) {
        await saveActiveDraft(session);
      } else {
        await clearActiveDraft();
      }
      await refresh();
    }
  };

  if (loading) {
    return <div className="boot">正在打开健身记录...</div>;
  }

  return (
    <div className="app-shell">
      <main className="app-main">
        <Routes>
          <Route path="/" element={<TodayPage {...appContext} />} />
          <Route path="/plans" element={<PlansPage {...appContext} />} />
          <Route path="/library" element={<ExerciseLibraryPage {...appContext} />} />
          <Route path="/training" element={<TrainingPage {...appContext} />} />
          <Route path="/records" element={<RecordsPage {...appContext} />} />
          <Route path="/tools" element={<ToolsPage {...appContext} />} />
        </Routes>
      </main>
      <BottomTabs />
    </div>
  );
}

function BottomTabs() {
  const tabs = [
    { to: "/", label: "今日", icon: Activity },
    { to: "/plans", label: "计划", icon: Dumbbell },
    { to: "/training", label: "训练", icon: Play },
    { to: "/records", label: "记录", icon: CalendarDays },
    { to: "/tools", label: "工具", icon: TimerReset }
  ];

  return (
    <nav className="tabbar">
      {tabs.map(({ to, label, icon: Icon }) => (
        <NavLink key={to} to={to} end={to === "/"} className="tabbar-item">
          <Icon size={21} />
          <span>{label}</span>
        </NavLink>
      ))}
    </nav>
  );
}

function PageHeader({ title, action }: { title: string; action?: React.ReactNode }) {
  return (
    <header className="page-header">
      <h1>{title}</h1>
      {action}
    </header>
  );
}

function EmptyState({ title, text }: { title: string; text: string }) {
  return (
    <div className="empty-state">
      <p className="empty-title">{title}</p>
      <p>{text}</p>
    </div>
  );
}

function BottomSheet({ open, title, onClose, children }: { open: boolean; title: string; onClose: () => void; children: React.ReactNode }) {
  if (!open) return null;
  return (
    <div className="sheet-backdrop" role="presentation" onClick={onClose}>
      <section className="bottom-sheet" role="dialog" aria-modal="true" aria-label={title} onClick={(event) => event.stopPropagation()}>
        <div className="sheet-handle" />
        <header className="sheet-header">
          <h2>{title}</h2>
          <button onClick={onClose}>完成</button>
        </header>
        <div className="sheet-body">{children}</div>
      </section>
    </div>
  );
}

function Toast({ message }: { message: string }) {
  if (!message) return null;
  return <div className="app-toast">{message}</div>;
}

function TodayPage({
  plans,
  sessions,
  activeSession,
  dailyGoals,
  recoveryEntries,
  injuryEntries,
  refresh,
  setActiveSession
}: AppData & { refresh: () => Promise<void>; setActiveSession: (session?: WorkoutSession) => Promise<void> }) {
  const navigate = useNavigate();
  const todaySessions = sessions.filter((session) => sameDay(session.startedAt, new Date()));
  const todayKey = formatDate(new Date());
  const todayGoal = dailyGoals.find((goal) => goal.date === todayKey);
  const todayRecovery = recoveryEntries.filter((entry) => entry.date === todayKey);
  const recentInjuries = injuryEntries.slice(0, 3);
  const [toast, setToast] = useState("");

  useEffect(() => {
    if (!toast) return;
    const id = window.setTimeout(() => setToast(""), 1400);
    return () => window.clearTimeout(id);
  }, [toast]);
  const weekCount = sessions.filter((session) => {
    const diff = Date.now() - new Date(session.startedAt).getTime();
    return diff >= 0 && diff <= 7 * 24 * 3600 * 1000;
  }).length;
  const recentPlan = plans[0];

  async function quickStart() {
    if (!recentPlan) return navigate("/plans");
    await setActiveSession(createSessionFromPlan(recentPlan));
    navigate("/training");
  }

  return (
    <section className="page">
      <Toast message={toast} />
      <PageHeader title="今日" />
      <section className="hero-panel">
        <div>
          <p className="eyebrow">{formatDate(new Date(), "M月d日 EEEE")}</p>
          <h2>{todaySessions.length > 0 ? "今天已经训练过" : "今天还没训练"}</h2>
          <p>本周训练 {weekCount} 次</p>
        </div>
        <button className="primary-button" onClick={quickStart}>
          {activeSession ? "继续训练" : recentPlan ? "开始最近计划" : "创建计划"}
        </button>
      </section>

      <TodayGoalCard goal={todayGoal} date={todayKey} refresh={refresh} onSaved={() => setToast("今日目标已保存")} />
      <RecoveryLogCard date={todayKey} entries={todayRecovery} refresh={refresh} onSaved={() => setToast("拉伸放松已记录")} />
      <InjuryLogCard entries={recentInjuries} refresh={refresh} onSaved={() => setToast("伤病记录已保存")} />

      <section className="section">
        <h2>快速入口</h2>
        <div className="action-grid">
          <button onClick={() => navigate("/library")}><Library size={20} />动作库</button>
          <button onClick={() => navigate("/plans")}><Dumbbell size={20} />训练计划</button>
          <button onClick={() => navigate("/training")}><Play size={20} />临时训练</button>
          <button onClick={() => navigate("/tools")}><TimerReset size={20} />计时工具</button>
        </div>
      </section>

      <section className="section">
        <h2>最近记录</h2>
        {sessions.length === 0 ? (
          <EmptyState title="还没有训练记录" text="完成一次训练后，这里会显示最近记录。" />
        ) : (
          <div className="list">
            {sessions.slice(0, 3).map((session) => (
              <article className="row-card" key={session.id}>
                <div>
                  <strong>{session.planName || "临时训练"}</strong>
                  <span>{formatDate(session.startedAt)} · {session.durationSec ? formatDuration(session.durationSec) : "未结束"}</span>
                </div>
                {session.feeling && <em>{feelingLabels[session.feeling]}</em>}
              </article>
            ))}
          </div>
        )}
      </section>
    </section>
  );
}

function TodayGoalCard({ goal, date, refresh, onSaved }: { goal?: DailyGoal; date: string; refresh: () => Promise<void>; onSaved: () => void }) {
  const [sheetOpen, setSheetOpen] = useState(false);
  const [draft, setDraft] = useState({
    type: goal?.type || "strength" as DailyGoalType,
    focus: goal?.focus || "",
    bodyStatus: goal?.bodyStatus || "",
    note: goal?.note || ""
  });

  useEffect(() => {
    setDraft({
      type: goal?.type || "strength",
      focus: goal?.focus || "",
      bodyStatus: goal?.bodyStatus || "",
      note: goal?.note || ""
    });
  }, [goal]);

  async function saveGoal() {
    await saveDailyGoal({
      id: `daily_goal_${date}`,
      date,
      type: draft.type,
      focus: draft.focus.trim(),
      bodyStatus: draft.bodyStatus.trim() || undefined,
      note: draft.note.trim() || undefined,
      updatedAt: nowIso()
    });
    await refresh();
    setSheetOpen(false);
    onSaved();
  }

  return (
    <section className="section">
      <button className="today-module-button" onClick={() => setSheetOpen(true)}>
        <div>
          <strong>今日训练目标</strong>
          <span>{goal ? `${dailyGoalTypeLabels[goal.type]} · ${goal.focus || "未写重点"}` : "设置今天训练重点和注意事项"}</span>
        </div>
        <em>编辑</em>
      </button>
      <BottomSheet open={sheetOpen} title="今日训练目标" onClose={() => setSheetOpen(false)}>
      <div className="form-panel module-panel">
        <label>目标类型
          <select value={draft.type} onChange={(event) => setDraft({ ...draft, type: event.target.value as DailyGoalType })}>
            {dailyGoalTypeOrder.map((type) => <option value={type} key={type}>{dailyGoalTypeLabels[type]}</option>)}
          </select>
        </label>
        <label>今日重点<input value={draft.focus} onChange={(event) => setDraft({ ...draft, focus: event.target.value })} placeholder="例如 深蹲主项，核心稳定" /></label>
        <label>身体状态<input value={draft.bodyStatus} onChange={(event) => setDraft({ ...draft, bodyStatus: event.target.value })} placeholder="例如 睡眠一般，膝盖正常" /></label>
        <label>注意事项<textarea value={draft.note} onChange={(event) => setDraft({ ...draft, note: event.target.value })} placeholder="今天训练前想提醒自己的事" /></label>
        <button className="primary-button" onClick={saveGoal}>保存今日目标</button>
      </div>
      </BottomSheet>
    </section>
  );
}

function RecoveryLogCard({ date, entries, refresh, onSaved }: { date: string; entries: RecoveryEntry[]; refresh: () => Promise<void>; onSaved: () => void }) {
  const [sheetOpen, setSheetOpen] = useState(false);
  const [draft, setDraft] = useState({
    type: "stretch" as RecoveryType,
    area: "",
    durationMin: "10",
    note: ""
  });

  async function addRecovery() {
    if (!draft.area.trim()) return;
    await saveRecoveryEntry({
      id: createId("recovery"),
      date,
      type: draft.type,
      area: draft.area.trim(),
      durationMin: numberOrUndefined(draft.durationMin),
      note: draft.note.trim() || undefined,
      createdAt: nowIso()
    });
    setDraft({ ...draft, area: "", note: "" });
    await refresh();
    setSheetOpen(false);
    onSaved();
  }

  return (
    <section className="section">
      <button className="today-module-button" onClick={() => setSheetOpen(true)}>
        <div>
          <strong>拉伸放松</strong>
          <span>{entries.length > 0 ? `今天已记录 ${entries.length} 条` : "记录拉伸、泡沫轴、灵活性"}</span>
        </div>
        <em>记录</em>
      </button>
      <BottomSheet open={sheetOpen} title="拉伸放松" onClose={() => setSheetOpen(false)}>
      <div className="form-panel module-panel">
        <div className="form-grid">
          <label>方式
            <select value={draft.type} onChange={(event) => setDraft({ ...draft, type: event.target.value as RecoveryType })}>
              {recoveryTypeOrder.map((type) => <option value={type} key={type}>{recoveryTypeLabels[type]}</option>)}
            </select>
          </label>
          <label>时长 分<input inputMode="numeric" value={draft.durationMin} onChange={(event) => setDraft({ ...draft, durationMin: event.target.value })} /></label>
        </div>
        <label>部位<input value={draft.area} onChange={(event) => setDraft({ ...draft, area: event.target.value })} placeholder="例如 髋、腘绳肌、肩" /></label>
        <label>备注<input value={draft.note} onChange={(event) => setDraft({ ...draft, note: event.target.value })} placeholder="例如 髋屈肌紧，放松 10 分钟" /></label>
        <button className="primary-button" onClick={addRecovery}>记录拉伸放松</button>
      </div>
      </BottomSheet>
      {entries.length > 0 && (
        <div className="mini-log-list">
          {entries.slice(0, 3).map((entry) => (
            <article key={entry.id}>
              <strong>{recoveryTypeLabels[entry.type]} · {entry.area}</strong>
              <span>{entry.durationMin ? `${entry.durationMin} 分钟` : "未填时长"}{entry.note ? ` · ${entry.note}` : ""}</span>
            </article>
          ))}
        </div>
      )}
    </section>
  );
}

function InjuryLogCard({ entries, refresh, onSaved }: { entries: InjuryEntry[]; refresh: () => Promise<void>; onSaved: () => void }) {
  const [sheetOpen, setSheetOpen] = useState(false);
  const [draft, setDraft] = useState({
    bodyPart: "",
    side: "na" as BodySide,
    painLevel: "3",
    relatedExercise: "",
    note: ""
  });

  async function addInjury() {
    if (!draft.bodyPart.trim()) return;
    await saveInjuryEntry({
      id: createId("injury"),
      date: formatDate(new Date()),
      bodyPart: draft.bodyPart.trim(),
      side: draft.side,
      painLevel: Math.max(0, Math.min(10, Number(draft.painLevel) || 0)),
      relatedExercise: draft.relatedExercise.trim() || undefined,
      note: draft.note.trim() || undefined,
      createdAt: nowIso()
    });
    setDraft({ ...draft, bodyPart: "", relatedExercise: "", note: "" });
    await refresh();
    setSheetOpen(false);
    onSaved();
  }

  return (
    <section className="section">
      <button className="today-module-button" onClick={() => setSheetOpen(true)}>
        <div>
          <strong>伤病记录</strong>
          <span>{entries.length > 0 ? `最近：${entries[0].bodyPart} · 疼痛 ${entries[0].painLevel}/10` : "记录疼痛、不适和相关动作"}</span>
        </div>
        <em>记录</em>
      </button>
      <BottomSheet open={sheetOpen} title="伤病记录" onClose={() => setSheetOpen(false)}>
      <div className="form-panel module-panel">
        <div className="form-grid">
          <label>部位<input value={draft.bodyPart} onChange={(event) => setDraft({ ...draft, bodyPart: event.target.value })} placeholder="例如 左膝、右肩、腰" /></label>
          <label>侧别
            <select value={draft.side} onChange={(event) => setDraft({ ...draft, side: event.target.value as BodySide })}>
              {bodySideOrder.map((side) => <option value={side} key={side}>{bodySideLabels[side]}</option>)}
            </select>
          </label>
          <label>疼痛 0-10<input inputMode="numeric" value={draft.painLevel} onChange={(event) => setDraft({ ...draft, painLevel: event.target.value })} /></label>
          <label>相关动作<input value={draft.relatedExercise} onChange={(event) => setDraft({ ...draft, relatedExercise: event.target.value })} placeholder="例如 深蹲" /></label>
        </div>
        <label>备注<textarea value={draft.note} onChange={(event) => setDraft({ ...draft, note: event.target.value })} placeholder="什么时候疼、什么角度疼、是否影响训练" /></label>
        <button className="primary-button" onClick={addInjury}>记录伤病</button>
      </div>
      </BottomSheet>
      {entries.length > 0 && (
        <div className="mini-log-list injury">
          {entries.map((entry) => (
            <article key={entry.id}>
              <strong>{entry.bodyPart} · {bodySideLabels[entry.side]} · 疼痛 {entry.painLevel}/10</strong>
              <span>{formatDate(entry.date)}{entry.relatedExercise ? ` · ${entry.relatedExercise}` : ""}{entry.note ? ` · ${entry.note}` : ""}</span>
            </article>
          ))}
        </div>
      )}
    </section>
  );
}

function ExerciseLibraryPage({ exercises, plans, refresh }: AppData & { refresh: () => Promise<void> }) {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const pickForPlanId = searchParams.get("pickForPlan");
  const pickingPlan = plans.find((plan) => plan.id === pickForPlanId);
  const [query, setQuery] = useState("");
  const [selectedCategory, setSelectedCategory] = useState<ExerciseCategory>("warmupMobility");
  const [showAddForm, setShowAddForm] = useState(false);
  const [selectedExerciseIds, setSelectedExerciseIds] = useState<string[]>([]);
  const isPickingForPlan = Boolean(pickingPlan);
  const [draft, setDraft] = useState({
    name: "",
    category: "warmupMobility" as ExerciseCategory,
    type: "strength" as ExerciseType,
    useWeight: false,
    defaultWeightKg: "",
    defaultReps: "10",
    defaultDurationSec: "60",
    defaultSets: "4",
    defaultRestSec: "90",
    note: ""
  });

  async function addExercise() {
    if (!draft.name.trim()) return;
    const now = nowIso();
    await saveExercise({
      id: createId("exercise"),
      name: draft.name.trim(),
      category: draft.category,
      type: draft.type,
      defaultWeightKg: draft.useWeight ? numberOrUndefined(draft.defaultWeightKg) : undefined,
      defaultReps: draft.type === "timed" ? undefined : numberOrUndefined(draft.defaultReps),
      defaultDurationSec: draft.type === "timed" ? numberOrUndefined(draft.defaultDurationSec) : undefined,
      defaultSets: Number(draft.defaultSets) || 1,
      defaultRestSec: numberOrUndefined(draft.defaultRestSec),
      note: draft.note.trim() || undefined,
      createdAt: now,
      updatedAt: now
    });
    setDraft({ ...draft, name: "", note: "" });
    setShowAddForm(false);
    await refresh();
  }

  async function removeExercise(id: string) {
    if (!confirm("确定删除这个动作吗？")) return;
    await deleteExercise(id);
    await refresh();
  }

  function togglePick(exerciseId: string) {
    setSelectedExerciseIds((current) =>
      current.includes(exerciseId) ? current.filter((id) => id !== exerciseId) : [...current, exerciseId]
    );
  }

  async function addPickedToPlan() {
    if (!pickingPlan || selectedExerciseIds.length === 0) return;
    const pickedExercises = selectedExerciseIds
      .map((id) => exercises.find((exercise) => exercise.id === id))
      .filter((exercise): exercise is Exercise => Boolean(exercise));
    await savePlan({
      ...pickingPlan,
      exercises: [
        ...pickingPlan.exercises,
        ...pickedExercises.map((exercise, index) => createPlanExercise(exercise, pickingPlan.exercises.length + index))
      ],
      updatedAt: nowIso()
    });
    setSelectedExerciseIds([]);
    await refresh();
    navigate("/plans");
  }

  return (
    <section className="page">
      <PageHeader title={isPickingForPlan ? "选择动作" : "动作库"} action={isPickingForPlan ? <button className="header-link" onClick={() => navigate("/plans")}>取消</button> : undefined} />
      {isPickingForPlan && <div className="pick-banner">加入到：{pickingPlan?.name}</div>}
      <section className="library-topbar">
        <label className="search-field"><Search size={18} /><input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="输入动作名字搜索" /></label>
        {!isPickingForPlan && <button className="add-round-button" onClick={() => setShowAddForm((value) => !value)} aria-label="新增动作"><Plus size={28} /></button>}
      </section>

      {showAddForm && !isPickingForPlan && (
        <section className="form-panel">
          <div className="subsection-title">新增动作</div>
          <label>动作名称<input value={draft.name} onChange={(event) => setDraft({ ...draft, name: event.target.value })} placeholder="例如 卧推" /></label>
          <label>动作分类
            <select value={draft.category} onChange={(event) => setDraft({ ...draft, category: event.target.value as ExerciseCategory })}>
              {exerciseCategoryOrder.map((category) => <option value={category} key={category}>{exerciseCategoryLabels[category]}</option>)}
            </select>
          </label>
          <div className="segmented">
            {(["strength", "unilateral", "timed"] as ExerciseType[]).map((type) => (
              <button className={draft.type === type ? "active" : ""} key={type} onClick={() => setDraft({ ...draft, type })}>{exerciseTypeLabels[type]}</button>
            ))}
          </div>
          <div className="form-grid">
            <label>组数<input inputMode="numeric" value={draft.defaultSets} onChange={(event) => setDraft({ ...draft, defaultSets: event.target.value })} /></label>
            {draft.type === "timed" ? (
              <label>时间 秒<input inputMode="numeric" value={draft.defaultDurationSec} onChange={(event) => setDraft({ ...draft, defaultDurationSec: event.target.value })} /></label>
            ) : (
              <label>次数<input inputMode="numeric" value={draft.defaultReps} onChange={(event) => setDraft({ ...draft, defaultReps: event.target.value })} /></label>
            )}
            <label>休息 秒<input inputMode="numeric" value={draft.defaultRestSec} onChange={(event) => setDraft({ ...draft, defaultRestSec: event.target.value })} /></label>
          </div>
          <label className="switch-row"><input type="checkbox" checked={draft.useWeight} onChange={(event) => setDraft({ ...draft, useWeight: event.target.checked })} />记录重量</label>
          {draft.useWeight && <label>重量 kg<input inputMode="decimal" value={draft.defaultWeightKg} onChange={(event) => setDraft({ ...draft, defaultWeightKg: event.target.value })} /></label>}
          <label>备注<input value={draft.note} onChange={(event) => setDraft({ ...draft, note: event.target.value })} /></label>
          <div className="button-row">
            <button className="secondary-button" onClick={() => setShowAddForm(false)}>取消</button>
            <button className="primary-button" onClick={addExercise}><Plus size={18} />添加动作</button>
          </div>
        </section>
      )}

      <section className="library-browser">
        <nav className="library-category-rail" aria-label="动作分类">
          {exerciseCategoryOrder.map((category) => (
            <button className={selectedCategory === category ? "active" : ""} key={category} onClick={() => setSelectedCategory(category)}>
              {exerciseCategoryLabels[category]}
            </button>
          ))}
        </nav>
        <div className="library-results">
          <h2>{exerciseCategoryLabels[selectedCategory]}</h2>
          {filteredExercises(exercises, selectedCategory, query).length === 0 ? <EmptyState title="没有匹配动作" text="换个分类或搜索词，也可以直接新增动作。" /> : (
            <div className="library-card-grid">
              {filteredExercises(exercises, selectedCategory, query).map((exercise) => {
                const picked = selectedExerciseIds.includes(exercise.id);
                return (
                <article className={`library-card ${picked ? "picked" : ""}`} key={exercise.id} onClick={() => isPickingForPlan && togglePick(exercise.id)}>
                  <div>
                    <strong>{exercise.name}</strong>
                    <span>{exerciseTypeLabels[exercise.type]} · {exercise.defaultSets} 组{exercise.defaultWeightKg !== undefined ? ` · ${exercise.defaultWeightKg}kg` : ""}</span>
                  </div>
                  {isPickingForPlan ? (
                    <div className="pick-check">{picked ? "已选" : "选择"}</div>
                  ) : (
                    <button className="icon-button danger" onClick={() => removeExercise(exercise.id)} aria-label="删除动作"><Trash2 size={18} /></button>
                  )}
                </article>
              );
              })}
            </div>
          )}
        </div>
      </section>
      {isPickingForPlan && (
        <div className="picker-confirm-bar">
          <span>已选 {selectedExerciseIds.length} 个动作</span>
          <button disabled={selectedExerciseIds.length === 0} onClick={addPickedToPlan}>加入计划</button>
        </div>
      )}
    </section>
  );
}

function PlansPage({ exercises, plans, refresh, setActiveSession }: AppData & { refresh: () => Promise<void>; setActiveSession: (session?: WorkoutSession) => Promise<void> }) {
  const navigate = useNavigate();
  const [name, setName] = useState("");
  const [editingPlanId, setEditingPlanId] = useState<string>();
  const [addExerciseMode, setAddExerciseMode] = useState<null | "existing" | "new">(null);
  const [quickExercise, setQuickExercise] = useState({
    name: "",
    type: "strength" as ExerciseType,
    useWeight: false,
    defaultWeightKg: "",
    defaultReps: "10",
    defaultDurationSec: "60",
    defaultSets: "4",
    defaultRestSec: "90"
  });

  const editingPlan = plans.find((plan) => plan.id === editingPlanId);

  async function addPlan() {
    if (!name.trim()) return;
    const now = nowIso();
    const plan: WorkoutPlan = {
      id: createId("plan"),
      name: name.trim(),
      exercises: [],
      createdAt: now,
      updatedAt: now
    };
    await savePlan(plan);
    setName("");
    setEditingPlanId(plan.id);
    await refresh();
  }

  async function createExerciseAndAddToPlan() {
    if (!editingPlan || !quickExercise.name.trim()) return;

    const now = nowIso();
    const exercise: Exercise = {
      id: createId("exercise"),
      name: quickExercise.name.trim(),
      type: quickExercise.type,
      defaultWeightKg: quickExercise.useWeight ? numberOrUndefined(quickExercise.defaultWeightKg) : undefined,
      defaultReps: quickExercise.type === "timed" ? undefined : numberOrUndefined(quickExercise.defaultReps),
      defaultDurationSec: quickExercise.type === "timed" ? numberOrUndefined(quickExercise.defaultDurationSec) : undefined,
      defaultSets: Number(quickExercise.defaultSets) || 1,
      defaultRestSec: numberOrUndefined(quickExercise.defaultRestSec),
      createdAt: now,
      updatedAt: now
    };

    await saveExercise(exercise);
    await savePlan({
      ...editingPlan,
      exercises: [...editingPlan.exercises, createPlanExercise(exercise, editingPlan.exercises.length)],
      updatedAt: now
    });
    setQuickExercise({ ...quickExercise, name: "" });
    setAddExerciseMode(null);
    await refresh();
  }

  async function updatePlanExercise(exerciseId: string, patch: Partial<WorkoutPlan["exercises"][number]>) {
    if (!editingPlan) return;
    await savePlan({
      ...editingPlan,
      exercises: editingPlan.exercises.map((exercise) => (exercise.id === exerciseId ? { ...exercise, ...patch } : exercise)),
      updatedAt: nowIso()
    });
    await refresh();
  }

  async function removePlanExercise(exerciseId: string) {
    if (!editingPlan) return;
    await savePlan({
      ...editingPlan,
      exercises: editingPlan.exercises.filter((exercise) => exercise.id !== exerciseId).map((exercise, order) => ({ ...exercise, order })),
      updatedAt: nowIso()
    });
    await refresh();
  }

  async function startPlan(plan: WorkoutPlan) {
    await setActiveSession(createSessionFromPlan(plan));
    navigate("/training");
  }

  async function removePlan(id: string) {
    if (!confirm("确定删除这个计划吗？")) return;
    await deletePlan(id);
    if (editingPlanId === id) setEditingPlanId(undefined);
    await refresh();
  }

  return (
    <section className="page">
      <PageHeader title="计划" action={<button className="header-link" onClick={() => navigate("/library")}><Library size={17} />动作库</button>} />
      <section className="form-panel compact-form">
        <label>新计划名称<input value={name} onChange={(event) => setName(event.target.value)} placeholder="例如 胸肩三头" /></label>
        <button className="primary-button" onClick={addPlan}><Plus size={18} />创建计划</button>
      </section>

      <section className="section">
        <h2>我的计划</h2>
        {plans.length === 0 ? <EmptyState title="还没有计划" text="创建一个计划，再从动作库里加入动作。" /> : (
          <div className="list">
            {plans.map((plan) => (
              <article className={`plan-item ${editingPlanId === plan.id ? "selected" : ""}`} key={plan.id}>
                <button className="plan-main" onClick={() => setEditingPlanId(plan.id)}>
                  <strong>{plan.name}</strong>
                  <span>{plan.exercises.length} 个动作</span>
                </button>
                <div className="row-actions">
                  <button onClick={() => startPlan(plan)}>开始</button>
                  <button className="icon-button danger" onClick={() => removePlan(plan.id)} aria-label="删除计划"><Trash2 size={18} /></button>
                </div>
              </article>
            ))}
          </div>
        )}
      </section>

      {editingPlan && (
        <section className="section">
          <h2>{editingPlan.name}</h2>
          <div className="form-panel">
            <button className="primary-button" onClick={() => setAddExerciseMode(addExerciseMode ? null : "existing")}><Plus size={18} />加入动作</button>
            {addExerciseMode && (
              <div className="choice-row">
                <button className={addExerciseMode === "existing" ? "active" : ""} onClick={() => setAddExerciseMode("existing")}>从动作库加入</button>
                <button className={addExerciseMode === "new" ? "active" : ""} onClick={() => setAddExerciseMode("new")}>新建动作</button>
              </div>
            )}
          </div>

          {addExerciseMode === "existing" && (
            <div className="form-panel">
              <div className="subsection-title">从动作库加入</div>
              {exercises.length === 0 ? (
                <p className="muted-text">动作库还没有动作，可以切换到新建动作。</p>
              ) : (
                <div className="button-row">
                  <button className="secondary-button" onClick={() => setAddExerciseMode(null)}>取消</button>
                  <button className="primary-button" onClick={() => navigate(`/library?pickForPlan=${editingPlan.id}`)}>打开动作库多选</button>
                </div>
              )}
            </div>
          )}

          {addExerciseMode === "new" && (
            <div className="form-panel">
              <div className="subsection-title">新建动作并加入</div>
              <label>动作名称<input value={quickExercise.name} onChange={(event) => setQuickExercise({ ...quickExercise, name: event.target.value })} placeholder="例如 卧推" /></label>
              <div className="segmented">
                {(["strength", "unilateral", "timed"] as ExerciseType[]).map((type) => (
                  <button className={quickExercise.type === type ? "active" : ""} key={type} onClick={() => setQuickExercise({ ...quickExercise, type })}>{exerciseTypeLabels[type]}</button>
                ))}
              </div>
              <div className="form-grid">
                <label>组数<input inputMode="numeric" value={quickExercise.defaultSets} onChange={(event) => setQuickExercise({ ...quickExercise, defaultSets: event.target.value })} /></label>
                {quickExercise.type === "timed" ? (
                  <label>时间 秒<input inputMode="numeric" value={quickExercise.defaultDurationSec} onChange={(event) => setQuickExercise({ ...quickExercise, defaultDurationSec: event.target.value })} /></label>
                ) : (
                  <label>次数<input inputMode="numeric" value={quickExercise.defaultReps} onChange={(event) => setQuickExercise({ ...quickExercise, defaultReps: event.target.value })} /></label>
                )}
                <label>休息 秒<input inputMode="numeric" value={quickExercise.defaultRestSec} onChange={(event) => setQuickExercise({ ...quickExercise, defaultRestSec: event.target.value })} /></label>
              </div>
              <label className="switch-row"><input type="checkbox" checked={quickExercise.useWeight} onChange={(event) => setQuickExercise({ ...quickExercise, useWeight: event.target.checked })} />记录重量</label>
              {quickExercise.useWeight && <label>重量 kg<input inputMode="decimal" value={quickExercise.defaultWeightKg} onChange={(event) => setQuickExercise({ ...quickExercise, defaultWeightKg: event.target.value })} /></label>}
              <div className="button-row">
                <button className="secondary-button" onClick={() => setAddExerciseMode(null)}>取消</button>
                <button className="primary-button" onClick={createExerciseAndAddToPlan}>新建并加入计划</button>
              </div>
            </div>
          )}

          <h2 className="inline-heading">计划动作</h2>
          {editingPlan.exercises.length === 0 && <EmptyState title="计划里还没有动作" text="从动作库选择，或在上面直接新建动作加入。" />}
          <div className="list">
            {editingPlan.exercises
              .slice()
              .sort((a, b) => a.order - b.order)
              .map((exercise) => (
                <PlanExerciseEditor
                  exercise={exercise}
                  key={exercise.id}
                  onRemove={removePlanExercise}
                  onUpdate={updatePlanExercise}
                />
              ))}
          </div>
        </section>
      )}
    </section>
  );
}

function PlanExerciseEditor({
  exercise,
  onUpdate,
  onRemove
}: {
  exercise: WorkoutPlan["exercises"][number];
  onUpdate: (exerciseId: string, patch: Partial<WorkoutPlan["exercises"][number]>) => Promise<void>;
  onRemove: (exerciseId: string) => Promise<void>;
}) {
  const warmupSets = exercise.warmupSets ?? 0;
  const warmupTargets = normalizeWarmupTargets(exercise.warmupSetTargets, warmupSets);

  function updateWarmupSets(value: string) {
    const nextWarmupSets = Math.max(0, Number(value) || 0);
    onUpdate(exercise.id, {
      warmupSets: nextWarmupSets,
      warmupSetTargets: normalizeWarmupTargets(exercise.warmupSetTargets, nextWarmupSets)
    });
  }

  function updateWarmupTarget(targetId: string, patch: Partial<PlannedSetTarget>) {
    onUpdate(exercise.id, {
      warmupSetTargets: warmupTargets.map((target) => (target.id === targetId ? { ...target, ...patch } : target))
    });
  }

  return (
    <article className="plan-exercise-editor">
      <div className="editor-title">
        <strong>{exercise.nameSnapshot}</strong>
        <span>{exerciseTypeLabels[exercise.typeSnapshot]} · {exerciseGroupLabels[exercise.group || "main"]} · 热身 {exercise.warmupSets ?? 0} · 正式 {exercise.workingSets ?? exercise.targetSets}</span>
      </div>
      <div className="form-grid">
        <label>分组
          <select value={exercise.group || "main"} onChange={(event) => onUpdate(exercise.id, { group: event.target.value as ExerciseGroup })}>
            {exerciseGroupOrder.map((group) => <option value={group} key={group}>{exerciseGroupLabels[group]}</option>)}
          </select>
        </label>
        <label>热身组<input inputMode="numeric" value={warmupSets} onChange={(event) => updateWarmupSets(event.target.value)} /></label>
        <label>正式组<input inputMode="numeric" value={exercise.workingSets ?? exercise.targetSets} onChange={(event) => {
          const workingSets = Number(event.target.value) || 1;
          onUpdate(exercise.id, { workingSets, targetSets: workingSets });
        }} /></label>
        {exercise.typeSnapshot === "timed" ? (
          <label>时间 秒<input inputMode="numeric" value={exercise.targetDurationSec ?? ""} onChange={(event) => onUpdate(exercise.id, { targetDurationSec: numberOrUndefined(event.target.value) })} /></label>
        ) : (
          <label>次数<input inputMode="numeric" value={exercise.targetReps ?? ""} onChange={(event) => onUpdate(exercise.id, { targetReps: numberOrUndefined(event.target.value) })} /></label>
        )}
        <label>休息 秒<input inputMode="numeric" value={exercise.restSec ?? ""} onChange={(event) => onUpdate(exercise.id, { restSec: numberOrUndefined(event.target.value) })} /></label>
      </div>
      {warmupTargets.length > 0 && (
        <div className="warmup-target-list">
          <div className="subsection-title">热身组明细</div>
          {warmupTargets.map((target) => (
            <div className="warmup-target-row" key={target.id}>
              <strong>热身 {target.setIndex}</strong>
              {exercise.typeSnapshot === "timed" ? (
                <label>秒<input inputMode="numeric" value={target.durationSec ?? ""} onChange={(event) => updateWarmupTarget(target.id, { durationSec: numberOrUndefined(event.target.value) })} /></label>
              ) : (
                <>
                  <label>kg<input inputMode="decimal" value={target.weightKg ?? ""} onChange={(event) => updateWarmupTarget(target.id, { weightKg: numberOrUndefined(event.target.value) })} /></label>
                  <label>次<input inputMode="numeric" value={target.reps ?? ""} onChange={(event) => updateWarmupTarget(target.id, { reps: numberOrUndefined(event.target.value) })} /></label>
                </>
              )}
            </div>
          ))}
        </div>
      )}
      {exercise.targetWeightKg === undefined ? (
        <button className="secondary-button" onClick={() => onUpdate(exercise.id, { targetWeightKg: 0 })}>添加重量</button>
      ) : (
        <label>重量 kg<input inputMode="decimal" value={exercise.targetWeightKg} onChange={(event) => onUpdate(exercise.id, { targetWeightKg: numberOrUndefined(event.target.value) })} /></label>
      )}
      <button className="secondary-button danger" onClick={() => onRemove(exercise.id)}>从计划移除</button>
    </article>
  );
}

function TrainingPage({ exercises, plans, activeSession, setActiveSession, refresh }: AppData & { refresh: () => Promise<void>; setActiveSession: (session?: WorkoutSession) => Promise<void> }) {
  const [selectedExerciseId, setSelectedExerciseId] = useState("");
  const [activeExerciseId, setActiveExerciseId] = useState<string>();
  const [feedback, setFeedback] = useState("");
  const [finishMode, setFinishMode] = useState(false);
  const [finishNote, setFinishNote] = useState("");

  const activeExercise = activeSession?.exercises.find((exercise) => exercise.id === activeExerciseId) || activeSession?.exercises[0];

  useEffect(() => {
    if (!activeSession?.exercises.length) return;
    if (!activeExerciseId || !activeSession.exercises.some((exercise) => exercise.id === activeExerciseId)) {
      setActiveExerciseId(activeSession.exercises[0].id);
    }
  }, [activeSession, activeExerciseId]);

  useEffect(() => {
    if (!feedback) return;
    const id = window.setTimeout(() => setFeedback(""), 1300);
    return () => window.clearTimeout(id);
  }, [feedback]);

  async function startEmpty() {
    await setActiveSession({
      id: createId("session"),
      startedAt: nowIso(),
      planName: "临时训练",
      exercises: []
    });
  }

  async function addExercise() {
    if (!activeSession || !selectedExerciseId) return;
    const exercise = exercises.find((item) => item.id === selectedExerciseId);
    if (!exercise) return;
    const next = {
      ...activeSession,
      exercises: [...activeSession.exercises, createSessionExerciseFromExercise(exercise, activeSession.exercises.length)]
    };
    await setActiveSession(next);
    setActiveExerciseId(next.exercises[next.exercises.length - 1].id);
    setSelectedExerciseId("");
  }

  async function startFromPlan(planId: string) {
    const plan = plans.find((item) => item.id === planId);
    if (!plan) return;
    await setActiveSession(createSessionFromPlan(plan));
  }

  async function completeSet(exerciseId: string, setKind: SetKind, side?: "left" | "right") {
    if (!activeSession) return;
    let feedbackText = "";
    const next = {
      ...activeSession,
      exercises: activeSession.exercises.map((exercise) => {
        if (exercise.id !== exerciseId) return exercise;
        const target = targetSetsForKind(exercise, setKind);
        const currentDone = countSets(exercise, setKind, side);
        if (currentDone >= target) return exercise;
        const setIndex = nextSetIndex(exercise.sets, side, setKind);
        const warmupTarget = setKind === "warmup" ? exercise.warmupSetTargets?.find((item) => item.setIndex === setIndex) : undefined;
        const set: SessionSet = {
          id: createId("set"),
          setIndex,
          setKind,
          side,
          weightKg: setKind === "warmup" ? warmupTarget?.weightKg : exercise.targetWeightKg,
          reps: exercise.type === "timed" ? undefined : setKind === "warmup" ? warmupTarget?.reps : exercise.targetReps,
          targetDurationSec: setKind === "warmup" ? warmupTarget?.durationSec : exercise.targetDurationSec,
          actualDurationSec: exercise.type === "timed" ? setKind === "warmup" ? warmupTarget?.durationSec : exercise.targetDurationSec : undefined,
          completed: true,
          completedAt: nowIso()
        };
        feedbackText = `${exercise.name} ${setKindLabels[setKind]}${side ? side === "left" ? "左侧" : "右侧" : ""}第 ${set.setIndex} 组完成`;
        return { ...exercise, sets: [...exercise.sets, set] };
      })
    };
    await setActiveSession(next);
    if (feedbackText) {
      setFeedback(feedbackText);
      globalThis.navigator?.vibrate?.(35);
    }
  }

  async function removeSet(exerciseId: string, setKind: SetKind, side?: "left" | "right") {
    if (!activeSession) return;
    let feedbackText = "";
    await setActiveSession({
      ...activeSession,
      exercises: activeSession.exercises.map((exercise) => {
        if (exercise.id !== exerciseId) return exercise;
        const matchingSets = exercise.sets.filter((set) => set.side === side && (set.setKind || "working") === setKind);
        const lastSet = matchingSets[matchingSets.length - 1];
        if (!lastSet) return exercise;
        feedbackText = `已撤销 ${exercise.name} ${setKindLabels[setKind]}第 ${lastSet.setIndex} 组`;
        return { ...exercise, sets: exercise.sets.filter((set) => set.id !== lastSet.id) };
      })
    });
    if (feedbackText) setFeedback(feedbackText);
  }

  async function updateSet(exerciseId: string, setId: string, patch: Partial<SessionSet>) {
    if (!activeSession) return;
    await setActiveSession({
      ...activeSession,
      exercises: activeSession.exercises.map((exercise) => {
        if (exercise.id !== exerciseId) return exercise;
        return {
          ...exercise,
          sets: exercise.sets.map((set) => (set.id === setId ? { ...set, ...patch } : set))
        };
      })
    });
  }

  async function finishWorkout(feeling: WorkoutFeeling) {
    if (!activeSession) return;
    const endedAt = nowIso();
    const durationSec = Math.max(1, Math.round((new Date(endedAt).getTime() - new Date(activeSession.startedAt).getTime()) / 1000));
    await saveSession({ ...activeSession, id: createId("session"), endedAt, durationSec, feeling, note: finishNote.trim() || undefined });
    setFinishMode(false);
    setFinishNote("");
    await setActiveSession(undefined);
    await refresh();
  }

  if (!activeSession) {
    return (
      <section className="page">
        <PageHeader title="训练" />
        <section className="hero-panel">
          <div>
            <p className="eyebrow">准备开始</p>
            <h2>选择计划或临时训练</h2>
            <p>训练中不会自动跳动作，你可以手动控制节奏。</p>
          </div>
          <button className="primary-button" onClick={startEmpty}>临时训练</button>
        </section>
        <section className="section">
          <h2>从计划开始</h2>
          {plans.length === 0 ? <EmptyState title="还没有计划" text="可以先去计划页创建，或直接临时训练。" /> : (
            <div className="list">
              {plans.map((plan) => (
                <button className="row-card row-button" key={plan.id} onClick={() => startFromPlan(plan.id)}>
                  <strong>{plan.name}</strong>
                  <span>{plan.exercises.length} 个动作</span>
                </button>
              ))}
            </div>
          )}
        </section>
      </section>
    );
  }

  return (
    <section className="page">
      <PageHeader title="训练中" />
      <section className="session-header">
        <div>
          <p className="eyebrow">{activeSession.planName || "临时训练"}</p>
          <h2>{formatClock(activeSession.startedAt)} 开始</h2>
        </div>
        <button className="secondary-button" onClick={() => setActiveSession(undefined)}>放弃</button>
      </section>

      <section className="form-panel compact-form">
        <label>临时加动作
          <select value={selectedExerciseId} onChange={(event) => setSelectedExerciseId(event.target.value)}>
            <option value="">选择动作</option>
            {exercises.map((exercise) => <option key={exercise.id} value={exercise.id}>{exercise.name}</option>)}
          </select>
        </label>
        <button className="primary-button" onClick={addExercise}>加入本次训练</button>
      </section>

      {feedback && <div className="feedback-toast">{feedback}</div>}

      <section className="section">
        <h2>当前动作</h2>
        {!activeExercise ? <EmptyState title="本次训练还没有动作" text="从动作库里临时加入一个动作。" /> : (
          <ExerciseProgressCard
            exercise={activeExercise}
            featured
            feedbackActive={Boolean(feedback)}
            onComplete={completeSet}
            onRemoveSet={removeSet}
            onUpdateSet={updateSet}
          />
        )}
      </section>

      {activeSession.exercises.length > 0 && (
        <section className="section">
          <h2>动作导航</h2>
          <div className="exercise-nav-list">
            {activeSession.exercises.map((exercise) => (
              <button className={activeExercise?.id === exercise.id ? "active" : ""} key={exercise.id} onClick={() => setActiveExerciseId(exercise.id)}>
                <strong>{exercise.name}</strong>
                <span>{exerciseGroupLabels[exercise.group || "main"]} · {exerciseProgressText(exercise)}</span>
              </button>
            ))}
          </div>
        </section>
      )}

      <section className="section">
        <h2>结束训练</h2>
        {!finishMode ? (
          <button className="finish-button" onClick={() => setFinishMode(true)}>结束训练</button>
        ) : (
          <div className="finish-panel">
            <label>心得和总结
              <textarea
                value={finishNote}
                onChange={(event) => setFinishNote(event.target.value)}
                placeholder="例如 今天深蹲状态不错，最后两组核心不稳，下次注意膝盖方向。"
              />
            </label>
            <p>选择这次训练的感受</p>
            <div className="feeling-grid">
              {(Object.keys(feelingLabels) as WorkoutFeeling[]).map((feeling) => (
                <button key={feeling} onClick={() => finishWorkout(feeling)}>{feelingLabels[feeling]}</button>
              ))}
            </div>
            <button className="secondary-button" onClick={() => setFinishMode(false)}>继续训练</button>
          </div>
        )}
      </section>
    </section>
  );
}

function ExerciseProgressCard({
  exercise,
  onComplete,
  onRemoveSet,
  onUpdateSet,
  featured = false,
  feedbackActive = false
}: {
  exercise: SessionExercise;
  onComplete: (exerciseId: string, setKind: SetKind, side?: "left" | "right") => void;
  onRemoveSet: (exerciseId: string, setKind: SetKind, side?: "left" | "right") => void;
  onUpdateSet: (exerciseId: string, setId: string, patch: Partial<SessionSet>) => void;
  featured?: boolean;
  feedbackActive?: boolean;
}) {
  const showsWeight = exercise.targetWeightKg !== undefined || exercise.sets.some((set) => set.weightKg !== undefined);
  const warmupTarget = targetSetsForKind(exercise, "warmup");
  const workingTarget = targetSetsForKind(exercise, "working");

  return (
    <article className={`exercise-card ${featured ? "featured" : ""} ${feedbackActive ? "pulse" : ""}`}>
      <div className="exercise-title">
        <div>
          <strong>{exercise.name}</strong>
          <span>{exerciseGroupLabels[exercise.group || "main"]} · {exerciseTypeLabels[exercise.type]} · 热身 {warmupTarget} · 正式 {workingTarget}</span>
        </div>
      </div>
      <SetKindCounterBlock exercise={exercise} setKind="warmup" onComplete={onComplete} onRemoveSet={onRemoveSet} />
      <SetKindCounterBlock exercise={exercise} setKind="working" onComplete={onComplete} onRemoveSet={onRemoveSet} />
      {exercise.sets.length > 0 && (
        <div className="set-edit-list">
          {exercise.sets.map((set) => (
            <div className="set-edit-row" key={set.id}>
              <strong>{setKindLabels[set.setKind || "working"]}{set.side === "left" ? "左" : set.side === "right" ? "右" : ""}{set.setIndex}</strong>
              {exercise.type !== "timed" && (
                <>
                  {showsWeight && <label>kg<input inputMode="decimal" value={set.weightKg ?? ""} onChange={(event) => onUpdateSet(exercise.id, set.id, { weightKg: numberOrUndefined(event.target.value) })} /></label>}
                  <label>次<input inputMode="numeric" value={set.reps ?? ""} onChange={(event) => onUpdateSet(exercise.id, set.id, { reps: numberOrUndefined(event.target.value) })} /></label>
                </>
              )}
              {exercise.type === "timed" && (
                <label>秒<input inputMode="numeric" value={set.actualDurationSec ?? ""} onChange={(event) => onUpdateSet(exercise.id, set.id, { actualDurationSec: numberOrUndefined(event.target.value) })} /></label>
              )}
            </div>
          ))}
        </div>
      )}
    </article>
  );
}

function SetKindCounterBlock({
  exercise,
  setKind,
  onComplete,
  onRemoveSet
}: {
  exercise: SessionExercise;
  setKind: SetKind;
  onComplete: (exerciseId: string, setKind: SetKind, side?: "left" | "right") => void;
  onRemoveSet: (exerciseId: string, setKind: SetKind, side?: "left" | "right") => void;
}) {
  const target = targetSetsForKind(exercise, setKind);
  if (setKind === "warmup" && target === 0) return null;

  if (exercise.type === "unilateral") {
    return (
      <div className="kind-counter-section">
        <p>{setKindLabels[setKind]}</p>
        <div className="side-progress">
          {(["left", "right"] as const).map((side) => {
            const done = countSets(exercise, setKind, side);
            return (
              <div className="counter-card" key={side}>
                <span>{side === "left" ? "左侧" : "右侧"}</span>
                <div className="counter-controls">
                  <button disabled={done === 0} onClick={() => onRemoveSet(exercise.id, setKind, side)} aria-label={`减少${side === "left" ? "左侧" : "右侧"}${setKindLabels[setKind]}组数`}><Minus size={18} /></button>
                  <strong>{done} / {target}</strong>
                  <button disabled={done >= target} onClick={() => onComplete(exercise.id, setKind, side)} aria-label={`增加${side === "left" ? "左侧" : "右侧"}${setKindLabels[setKind]}组数`}><Plus size={18} /></button>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    );
  }

  const done = countSets(exercise, setKind);

  return (
    <div className="kind-counter-section">
      <p>{setKindLabels[setKind]}</p>
      <div className="single-progress">
        <strong>{done} / {target}</strong>
        <div className="counter-controls large">
          <button disabled={done === 0} onClick={() => onRemoveSet(exercise.id, setKind)} aria-label={`减少${setKindLabels[setKind]}组数`}><Minus size={20} /></button>
          <button disabled={done >= target} onClick={() => onComplete(exercise.id, setKind)} aria-label={`增加${setKindLabels[setKind]}组数`}><Plus size={20} /></button>
        </div>
      </div>
    </div>
  );
}

function targetSetsForKind(exercise: SessionExercise, setKind: SetKind) {
  return setKind === "warmup" ? exercise.warmupTargetSets ?? 0 : exercise.workingTargetSets ?? exercise.targetSets;
}

function countSets(exercise: SessionExercise, setKind: SetKind, side?: "left" | "right") {
  return exercise.sets.filter((set) => (set.setKind || "working") === setKind && set.side === side).length;
}

function exerciseProgressText(exercise: SessionExercise) {
  const warmupTarget = targetSetsForKind(exercise, "warmup");
  const workingTarget = targetSetsForKind(exercise, "working");
  const warmupDone = exercise.type === "unilateral"
    ? Math.min(countSets(exercise, "warmup", "left"), countSets(exercise, "warmup", "right"))
    : countSets(exercise, "warmup");
  const workingDone = exercise.type === "unilateral"
    ? Math.min(countSets(exercise, "working", "left"), countSets(exercise, "working", "right"))
    : countSets(exercise, "working");
  return warmupTarget > 0 ? `热身 ${warmupDone}/${warmupTarget} · 正式 ${workingDone}/${workingTarget}` : `正式 ${workingDone}/${workingTarget}`;
}

function RecordsPage({ sessions }: AppData) {
  const [mode, setMode] = useState<"list" | "calendar" | "history">("list");
  const [selectedDate, setSelectedDate] = useState(formatDate(new Date()));
  const dates = useMemo(() => new Set(sessions.map((session) => formatDate(session.startedAt))), [sessions]);
  const selectedSessions = sessions.filter((session) => formatDate(session.startedAt) === selectedDate);
  const monthDays = Array.from({ length: 31 }, (_, index) => `${formatDate(new Date(), "yyyy-MM")}-${String(index + 1).padStart(2, "0")}`);

  return (
    <section className="page">
      <PageHeader title="记录" />
      <div className="segmented">
        <button className={mode === "list" ? "active" : ""} onClick={() => setMode("list")}>列表</button>
        <button className={mode === "calendar" ? "active" : ""} onClick={() => setMode("calendar")}>日历</button>
        <button className={mode === "history" ? "active" : ""} onClick={() => setMode("history")}>动作</button>
      </div>

      {mode === "calendar" && (
        <section className="section">
          <div className="calendar-grid">
            {monthDays.map((day) => (
              <button key={day} className={dates.has(day) ? "trained" : ""} onClick={() => setSelectedDate(day)}>
                {Number(day.slice(-2))}
              </button>
            ))}
          </div>
          <h2>{selectedDate}</h2>
          <SessionList sessions={selectedSessions} />
        </section>
      )}

      {mode === "list" && (
        <section className="section">
          <SessionList sessions={sessions} />
        </section>
      )}

      {mode === "history" && (
        <ExerciseHistory sessions={sessions} />
      )}
    </section>
  );
}

function ExerciseHistory({ sessions }: { sessions: WorkoutSession[] }) {
  const exerciseOptions = useMemo(() => {
    const map = new Map<string, string>();
    sessions.forEach((session) => {
      session.exercises.forEach((exercise) => {
        map.set(exercise.sourceExerciseId || exercise.name, exercise.name);
      });
    });
    return Array.from(map, ([id, name]) => ({ id, name })).sort((a, b) => a.name.localeCompare(b.name, "zh-CN"));
  }, [sessions]);
  const [selectedId, setSelectedId] = useState("");
  const activeId = selectedId || exerciseOptions[0]?.id || "";
  const history = sessions.flatMap((session) =>
    session.exercises
      .filter((exercise) => (exercise.sourceExerciseId || exercise.name) === activeId)
      .map((exercise) => ({ session, exercise }))
  );

  if (exerciseOptions.length === 0) {
    return <section className="section"><EmptyState title="还没有动作历史" text="完成训练后，这里会按动作汇总历史。" /></section>;
  }

  return (
    <section className="section">
      <label>选择动作
        <select value={activeId} onChange={(event) => setSelectedId(event.target.value)}>
          {exerciseOptions.map((exercise) => <option value={exercise.id} key={exercise.id}>{exercise.name}</option>)}
        </select>
      </label>
      <div className="history-summary">
        <strong>{exerciseOptions.find((exercise) => exercise.id === activeId)?.name}</strong>
        <span>最近 {history.length} 次记录</span>
      </div>
      <div className="list">
        {history.map(({ session, exercise }) => {
          const volume = exercise.sets.reduce((sum, set) => {
            if ((set.setKind || "working") !== "working" || !set.weightKg || !set.reps) return sum;
            return sum + set.weightKg * set.reps;
          }, 0);
          return (
            <article className="record-card history-card" key={`${session.id}-${exercise.id}`}>
              <div>
                <strong>{formatDate(session.startedAt)}</strong>
                <span>{session.planName || "临时训练"} · {exerciseProgressText(exercise)}</span>
              </div>
              {volume > 0 && <em>{volume}kg 容量</em>}
              <div className="set-pills">
                {exercise.sets.map((set) => (
                  <span key={set.id}>{setKindLabels[set.setKind || "working"]}{set.side ? `${set.side === "left" ? "左" : "右"} ` : ""}{set.setIndex}{set.weightKg ? ` · ${set.weightKg}kg` : ""}{set.reps ? ` · ${set.reps}次` : ""}{set.actualDurationSec ? ` · ${set.actualDurationSec}秒` : ""}</span>
                ))}
              </div>
            </article>
          );
        })}
      </div>
    </section>
  );
}

function SessionList({ sessions }: { sessions: WorkoutSession[] }) {
  if (sessions.length === 0) return <EmptyState title="还没有记录" text="训练结束保存后，会出现在这里。" />;
  return (
    <div className="list">
      {sessions.map((session) => (
        <details className="record-card" key={session.id}>
          <summary>
            <div>
              <strong>{session.planName || "临时训练"}</strong>
              <span>{formatDate(session.startedAt)} · {session.durationSec ? formatDuration(session.durationSec) : "未结束"}</span>
            </div>
            {session.feeling && <em>{feelingLabels[session.feeling]}</em>}
          </summary>
          <div className="record-detail">
            {session.note && <p className="session-note">{session.note}</p>}
            {session.exercises.map((exercise) => (
              <div key={exercise.id}>
                <strong>{exercise.name}</strong>
                <p>{exercise.sets.length} 组完成</p>
                <div className="set-pills">
                  {exercise.sets.map((set) => (
                    <span key={set.id}>{setKindLabels[set.setKind || "working"]}{set.side ? `${set.side === "left" ? "左" : "右"} ` : ""}{set.setIndex}{set.weightKg ? ` · ${set.weightKg}kg` : ""}{set.reps ? ` · ${set.reps}次` : ""}{set.actualDurationSec ? ` · ${set.actualDurationSec}秒` : ""}</span>
                  ))}
                </div>
              </div>
            ))}
          </div>
        </details>
      ))}
    </div>
  );
}

function ToolsPage(_props: Partial<AppData>) {
  return (
    <section className="page">
      <PageHeader title="工具" action={<Settings size={20} />} />
      <Stopwatch />
      <RestTimer defaultSeconds={60} standalone />
      <DataTools />
    </section>
  );
}

function Stopwatch() {
  const [running, setRunning] = useState(false);
  const [startedAt, setStartedAt] = useState<number>();
  const [elapsedBefore, setElapsedBefore] = useState(0);
  const [now, setNow] = useState(Date.now());
  const elapsed = elapsedBefore + (running && startedAt ? now - startedAt : 0);

  useEffect(() => {
    if (!running) return;
    const id = window.setInterval(() => setNow(Date.now()), 33);
    return () => window.clearInterval(id);
  }, [running]);

  function toggle() {
    if (running) {
      setElapsedBefore(elapsed);
      setRunning(false);
    } else {
      setStartedAt(Date.now());
      setNow(Date.now());
      setRunning(true);
    }
  }

  function reset() {
    setRunning(false);
    setStartedAt(undefined);
    setElapsedBefore(0);
  }

  return (
    <section className="tool-panel">
      <h2>秒表</h2>
      <div className="timer-face">{formatTimerMs(elapsed)}</div>
      <div className="button-row">
        <button className="secondary-button" onClick={reset}>重置</button>
        <button className="primary-button" onClick={toggle}>{running ? "暂停" : "开始"}</button>
      </div>
    </section>
  );
}

function RestTimer({ defaultSeconds, standalone = false }: { defaultSeconds: number; standalone?: boolean }) {
  const [durationMs, setDurationMs] = useState(defaultSeconds * 1000);
  const [remainingMs, setRemainingMs] = useState(defaultSeconds * 1000);
  const [running, setRunning] = useState(false);
  const [targetAt, setTargetAt] = useState<number>();
  const picker = msToPicker(durationMs);

  useEffect(() => {
    setDurationMs(defaultSeconds * 1000);
    setRemainingMs(defaultSeconds * 1000);
  }, [defaultSeconds]);

  useEffect(() => {
    if (!running || !targetAt) return;
    const id = window.setInterval(() => {
      const next = Math.max(0, targetAt - Date.now());
      setRemainingMs(next);
      if (next <= 0) setRunning(false);
    }, 33);
    return () => window.clearInterval(id);
  }, [running, targetAt]);

  function start() {
    setTargetAt(Date.now() + remainingMs);
    setRunning(true);
  }

  function pause() {
    setRunning(false);
  }

  function reset(nextDurationMs = durationMs) {
    setRunning(false);
    setDurationMs(nextDurationMs);
    setRemainingMs(nextDurationMs);
  }

  function updatePicker(part: "minutes" | "seconds" | "centis", value: number) {
    const next = pickerToMs({
      ...picker,
      [part]: value
    });
    reset(Math.max(10, next));
  }

  return (
    <section className="tool-panel">
      <h2>{standalone ? "倒计时" : "休息计时器"}</h2>
      {standalone && !running && (
        <div className="wheel-picker">
          <WheelColumn label="分" value={picker.minutes} values={range(0, 59)} onChange={(value) => updatePicker("minutes", value)} />
          <WheelColumn label="秒" value={picker.seconds} values={range(0, 59)} onChange={(value) => updatePicker("seconds", value)} />
          <WheelColumn label="百分秒" value={picker.centis} values={range(0, 99)} onChange={(value) => updatePicker("centis", value)} />
        </div>
      )}
      <div className="quick-times">
        {[30, 60, 90, 120].map((sec) => <button key={sec} onClick={() => reset(sec * 1000)}>{sec}秒</button>)}
      </div>
      <div className="timer-face">{formatTimerMs(remainingMs)}</div>
      <div className="button-row">
        <button className="secondary-button" onClick={() => reset()}>重置</button>
        <button className="secondary-button" onClick={() => reset(durationMs + 30000)}>+30秒</button>
        <button className="primary-button" onClick={running ? pause : start}>{running ? "暂停" : "开始"}</button>
      </div>
    </section>
  );
}

function WheelColumn({ label, value, values, onChange }: { label: string; value: number; values: number[]; onChange: (value: number) => void }) {
  return (
    <div className="wheel-column">
      <span>{label}</span>
      <div className="wheel-scroll" aria-label={label}>
        {values.map((item) => (
          <button className={item === value ? "active" : ""} key={item} onClick={() => onChange(item)}>
            {String(item).padStart(2, "0")}
          </button>
        ))}
      </div>
    </div>
  );
}

function DataTools() {
  async function exportData() {
    const payload = await buildExportPayload();
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `gym-backup-${formatDate(new Date())}.json`;
    link.click();
    URL.revokeObjectURL(url);
  }

  async function importData(event: React.ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    if (!file) return;
    if (!confirm("导入会覆盖当前数据，确定继续吗？")) return;
    const text = await file.text();
    await importPayload(JSON.parse(text));
    location.reload();
  }

  return (
    <section className="tool-panel">
      <h2>数据备份</h2>
      <div className="button-row">
        <button className="secondary-button" onClick={exportData}>导出 JSON</button>
        <label className="file-button">导入 JSON<input type="file" accept="application/json" onChange={importData} /></label>
      </div>
    </section>
  );
}

function numberOrUndefined(value: string) {
  const num = Number(value);
  return Number.isFinite(num) && value.trim() !== "" ? num : undefined;
}

function normalizeWarmupTargets(targets: PlannedSetTarget[] | undefined, count: number) {
  return Array.from({ length: count }, (_, index) => {
    const setIndex = index + 1;
    return targets?.find((target) => target.setIndex === setIndex) ?? {
      id: createId("warmup_target"),
      setIndex
    };
  });
}

function filteredExercises(exercises: Exercise[], category: ExerciseCategory, query: string) {
  const normalizedQuery = query.trim().toLowerCase();
  return exercises.filter((exercise) => {
    const exerciseCategory = exercise.category || "upperHeavy";
    const matchesCategory = exerciseCategory === category;
    const matchesQuery = !normalizedQuery || exercise.name.toLowerCase().includes(normalizedQuery);
    return matchesCategory && matchesQuery;
  });
}

function formatTimerMs(ms: number) {
  const totalCentis = Math.floor(ms / 10);
  const centis = totalCentis % 100;
  const totalSeconds = Math.floor(totalCentis / 100);
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;
  return `${String(minutes).padStart(2, "0")}:${String(seconds).padStart(2, "0")}.${String(centis).padStart(2, "0")}`;
}

function range(start: number, end: number) {
  return Array.from({ length: end - start + 1 }, (_, index) => start + index);
}

function msToPicker(ms: number) {
  const totalCentis = Math.floor(ms / 10);
  const centis = totalCentis % 100;
  const totalSeconds = Math.floor(totalCentis / 100);
  return {
    minutes: Math.min(59, Math.floor(totalSeconds / 60)),
    seconds: totalSeconds % 60,
    centis
  };
}

function pickerToMs(value: { minutes: number; seconds: number; centis: number }) {
  return (value.minutes * 60 + value.seconds) * 1000 + value.centis * 10;
}
