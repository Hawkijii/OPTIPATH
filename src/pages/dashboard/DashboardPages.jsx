import { number } from '../../utils/formatters';
import { useState } from 'react';
import { localDateKey } from '../../utils/date';
import { formatNotificationTime } from '../../features/notifications/notificationUtils.js';
const today = localDateKey();
import { getCalorieStatus, sumNutrition } from '../../features/nutrition/mealCalculations';
import { BackHeader, CalorieRing, Logo, MacroCard, PrimaryButton, TagSmall } from '../../components/ui/index.jsx';
import { Activity, Bell, Camera, ChevronRight, Footprints, Moon, Plus, Sun, Utensils, X, Droplet, Minus, FileText, BellRing, TriangleAlert, Trophy, Pencil } from 'lucide-react';

export function HomeScreen({ profile, goals, meals, notifications, activity = [], progressData, onNavigate, onOpenAlert, onOpenNotifications, onQuickAdd, onOpenActivity }) {
  const totals = sumNutrition(meals.filter((m) => m.date === today));
  const targetConfigured = Number(goals.calories) > 0;
  const { remaining, overTarget: over } = getCalorieStatus(totals.calories, goals.calories);
  const unread = notifications.filter((n) => n.unread).length;
  const hour = new Date().getHours();
  const timeGreeting = hour < 12 ? 'Good morning' : hour < 18 ? 'Good afternoon' : 'Good evening';
  const exerciseMinutes = activity.reduce((sum, row) => sum + Number(row.durationMinutes || 0), 0);
  const activityCalories = activity.reduce((sum, row) => sum + Number(row.estimatedCalories || 0), 0);
  return <div className="main-screen home-main"><div className="home-top"><Logo compact/><button className="icon-button notification-button" onClick={onOpenNotifications} aria-label={unread > 0 ? `Notifications, ${unread} unread` : 'Notifications'}><Bell size={19}/>{unread > 0 && <i className="notification-badge">{unread > 9 ? '9+' : unread}</i>}</button></div>
    <div className="greeting"><div><h1>{timeGreeting}, {(profile.name || 'there').split(' ')[0]}</h1><p>Let's reach your nutrition goals today!</p></div><div className="goal-tags"><span>{profile.goal === 'Maintain' ? '⚖️ Maintain' : profile.goal === 'Weight Loss' ? '🔥 Weight Loss' : profile.goal === 'Muscle Gain' ? '💪 Muscle Gain' : 'Set a goal'}</span><span>🥗 {profile.diet?.[0] || 'No diet preference'}</span>{Number(progressData?.streakDays) > 0 && <span className="streak-pill"><span aria-hidden="true">🔥</span> {progressData.streakDays}-day streak</span>}</div></div>
    <section className="home-calorie-card"><CalorieRing value={totals.calories} goal={goals.calories}/><p className={over ? 'over-text' : 'remaining-text'}>{!targetConfigured ? 'Set your daily calorie target' : over ? `${number(Math.abs(remaining))} kcal over target` : `${number(remaining)} kcal left`} <span>{targetConfigured ? `· ${number(goals.calories)} kcal target` : '· No target saved yet'}</span></p></section>
    <div className="macro-grid"><MacroCard name="Protein" value={totals.protein} target={goals.protein} color="blue"/><MacroCard name="Carbs" value={totals.carbs} target={goals.carbs} color="orange"/><MacroCard name="Fat" value={totals.fat} target={goals.fat} color="red"/></div>
    <div className="quick-actions"><button className="quick-add" onClick={() => onQuickAdd('manual')}><Plus size={16}/> Add Food</button><button className="quick-scan" onClick={() => onNavigate('scan')}><Camera size={16}/> Scan Meal</button></div>
    <div className="section-title-row"><h2>Daily activity</h2><button onClick={onOpenActivity}>View all <ChevronRight size={13}/></button></div>
    <button type="button" className="home-activity-card" onClick={onOpenActivity} aria-label="Open daily activity">
      <span className="home-activity-copy"><small>Exercise</small><strong>{exerciseMinutes} min</strong><small>{activity.length} {activity.length === 1 ? 'exercise' : 'exercises'} logged</small><small className="faint">Estimated from exercise log</small></span>
      <span className="burn-ring"><b>{number(activityCalories)}</b><small>kcal burned</small></span>
    </button>
    {activity.length > 0 && <div className="home-activity-list">{activity.slice(0, 3).map((row) => <button type="button" key={row.id} onClick={onOpenActivity}><span className="activity-icon mint"><Footprints size={14}/></span><span><b>{row.type}</b><small>{row.durationMinutes ? `${row.durationMinutes} min · ` : ''}{number(row.estimatedCalories || 0)} kcal estimated</small></span></button>)}</div>}
    <button className={`daily-alert-card ${over ? 'over' : ''}`} onClick={onOpenAlert}><span className="activity-icon mint"><BellRing size={16}/></span><span><b>Daily calorie check-in</b><small>Review your saved food intake against your daily goal.</small></span><span className="alert-state">{!targetConfigured ? 'No target' : over ? 'Over target' : 'On track'}</span></button>
  </div>;
}

const NOTIFICATION_LABELS = { alert: 'ALERT', good: 'REMINDER', water: 'WATER', star: '', rest: 'REST DAY' };
function NotificationGlyph({ kind }) {
  if (kind === 'alert') return <TriangleAlert size={18}/>;
  if (kind === 'water') return <Droplet size={18}/>;
  if (kind === 'star') return <Trophy size={18}/>;
  if (kind === 'good') return <Utensils size={18}/>;
  return <Bell size={18}/>;
}

export function NotificationsScreen({ items, error = '', loading = false, onBack, onRead, onDismiss, onRetry }) {
  const unreadItems = items.filter((n) => n.unread);
  const readItems = items.filter((n) => !n.unread);
  const renderItem = (n) => <div key={n.id} className="notification-card">
    <button type="button" className={`notification-item ${n.kind} ${n.unread ? 'unread' : ''}`} onClick={() => onRead(n.id, n)}>
      <span className="notification-icon"><NotificationGlyph kind={n.kind}/></span>
      <span className="notification-copy"><small>{`OPTIPATH${NOTIFICATION_LABELS[n.kind] ? ` ${NOTIFICATION_LABELS[n.kind]}` : ''}`}</small><b>{n.title}</b><em>{n.body}</em>
        <span className="notification-meta">{n.unread ? <span className="unread-state"><i/>Unread</span> : <span/>}<time dateTime={n.time}>{formatNotificationTime(n.time)}</time></span></span>
    </button>
    <button type="button" className="notification-dismiss" aria-label={`Dismiss ${n.title}`} onClick={() => onDismiss(n.id)}><X size={15}/></button>
  </div>;
  return <div className="main-screen notifications-screen"><BackHeader title="Notifications" onBack={onBack}/>
    {error && <div className="notification-error" role="alert"><span>{error}</span><button type="button" onClick={onRetry} disabled={loading}>{loading ? 'Retrying…' : 'Retry'}</button></div>}
    {loading && items.length === 0 && <p className="empty-meal" role="status">Loading notifications…</p>}
    {!loading && !error && items.length === 0 ? <p className="empty-meal">No notifications yet.</p> : items.length > 0 ? <>
      <p className="notification-count">{unreadItems.length === 0 ? 'You are all caught up' : `${unreadItems.length} unread notification${unreadItems.length === 1 ? '' : 's'}`}</p>
      {unreadItems.length > 0 && <section className="notification-section"><h2>UNREAD · {unreadItems.length}</h2><div className="notification-list">{unreadItems.map(renderItem)}</div></section>}
      {readItems.length > 0 && <section className="notification-section"><h2>READ · {readItems.length}</h2><div className="notification-list">{readItems.map(renderItem)}</div></section>}
    </> : null}
  </div>;
}

export function AlertScreen({ meals, goals, onBack, onDiary }) {
  const total = meals.filter((m) => m.date === today).reduce((a,m)=>a+m.calories,0);
  const targetConfigured = Number(goals.calories) > 0;
  const over = targetConfigured ? Math.max(0,total-goals.calories) : 0;
  return <div className="main-screen calorie-alert-screen"><BackHeader title="Daily calorie check-in" onBack={onBack}/><div className="alert-detail-icon" aria-hidden="true">♧</div><h2 className="alert-detail-title">Your daily check-in</h2><p className="alert-detail-date">Today, {new Date().toLocaleDateString('en-US',{weekday:'short',day:'numeric',month:'short'})}</p><section className="alert-notice"><span aria-hidden="true">♧</span><div><b>Daily calorie check-in</b><small>Today</small><h3>{!targetConfigured ? 'Your daily target is not set yet.' : over ? `You're ${number(over)} kcal over today.` : 'Your daily check-in is ready.'}</h3><p>{!targetConfigured ? 'Choose a daily food target in your profile to compare your intake.' : over ? 'One day does not define your progress. Keep your usual routine and take a look at your diary.' : 'Review your saved meals and daily nutrition progress.'}</p></div></section><section className="alert-total"><b>Daily calorie tracker</b><TagSmall>{!targetConfigured ? 'No target' : over ? 'Over target' : 'On track'}</TagSmall><div className="alert-total-row"><CalorieRing value={total} goal={goals.calories}/><div><strong>{number(total)}</strong><small>kcal consumed</small><b>{targetConfigured ? `${number(goals.calories)} kcal` : 'Not set'}</b><small>Daily food target</small>{targetConfigured && <em>{over ? `${number(over)} kcal over target` : `${number(Math.max(0, goals.calories - total))} kcal remaining`}</em>}</div></div></section><PrimaryButton onClick={onDiary}>Review diary</PrimaryButton></div>;
}

const HABIT_TARGETS = { steps: 10000, breaks: 4, glasses: 8, sleepHours: 8, readMinutes: 20, outdoorMinutes: 15 };
const GLASS_ML = 250;
const clampPct = (value, goal) => Math.max(0, Math.min(100, goal > 0 ? (Number(value) / goal) * 100 : 0));

function HabitRow({ icon: Icon, name, value, goal, unit, pending }) {
  return <div className={`habit-row ${pending ? 'pending' : ''}`}><span className="habit-icon"><Icon size={15}/></span>
    <div className="habit-body"><div className="habit-line"><b>{name}</b><span>{pending ? 'Not tracked yet' : <><strong>{value}</strong> / {goal}{unit ? ` ${unit}` : ''}</>}</span></div><i className="habit-bar"><u style={{ width: `${pending ? 0 : clampPct(value, goal)}%` }}/></i></div></div>;
}

function Stepper({ label, goalText, display, onMinus, onPlus, icon: Icon, pending }) {
  return <div className={`stepper-row ${pending ? 'pending' : ''}`}><span className="habit-icon"><Icon size={15}/></span><div className="stepper-copy"><b>{label}</b><small>{pending ? 'Not tracked yet' : goalText}</small></div>
    {pending ? <span className="stepper-pending">—</span> : <div className="stepper-controls"><button type="button" onClick={onMinus} aria-label={`Decrease ${label}`}><Minus size={12}/></button><output>{display}</output><button type="button" onClick={onPlus} aria-label={`Increase ${label}`}><Plus size={12}/></button></div>}</div>;
}

export function ActivityScreen({ activity = [], wellness = {}, onBack, onAdd, onUpdateWellness }) {
  const [mode, setMode] = useState('view');
  const [showForm, setShowForm] = useState(false);
  const [type, setType] = useState('Walking');
  const [duration, setDuration] = useState('30');
  const [steps, setSteps] = useState('');
  const [notes, setNotes] = useState('');
  const [wellnessDraft, setWellnessDraft] = useState(null);
  const [saving, setSaving] = useState(false);
  const totalMinutes = activity.reduce((sum, row) => sum + Number(row.durationMinutes || 0), 0);
  const totalCalories = activity.reduce((sum, row) => sum + Number(row.estimatedCalories || 0), 0);
  const totalSteps = Number(wellness?.steps ?? activity.reduce((sum, row) => sum + Number(row.steps || 0), 0));
  const saved = { steps: totalSteps, waterMl: Number(wellness?.waterMl || 0), sleepMinutes: Number(wellness?.sleepMinutes || 0), movementBreaks: Number(wellness?.movementBreaks || 0) };
  const current = wellnessDraft || saved;
  const dateLabel = new Date().toLocaleDateString('en-US', { weekday: 'short', day: 'numeric', month: 'long' });
  const glasses = (value) => Math.round((value.waterMl / GLASS_ML) * 10) / 10;
  const hours = (value) => Math.round((value.sleepMinutes / 60) * 10) / 10;
  async function submit(event) {
    event.preventDefault();
    if (Number(duration) <= 0) return;
    await onAdd?.({ type, durationMinutes: Number(duration), steps: Number(steps || 0), notes });
    setShowForm(false); setDuration('30'); setSteps(''); setNotes('');
  }
  async function saveWellness() {
    setSaving(true);
    try { await onUpdateWellness?.(current); setWellnessDraft(null); setMode('view'); }
    finally { setSaving(false); }
  }
  function change(field, delta, max) { setWellnessDraft({ ...current, [field]: Math.max(0, Math.min(max, Number(current[field] || 0) + delta)) }); }
  function cancelEdit() { setWellnessDraft(null); setShowForm(false); setMode('view'); }
  const logRows = (editable) => activity.length ? activity.map((row) => <div className="exercise-row" key={row.id}><span className="activity-icon mint"><Footprints size={14}/></span><div><b>{row.type}</b><small>{row.durationMinutes ? `${row.durationMinutes} min · ` : ''}{row.steps ? `${number(row.steps)} steps · ` : ''}{row.notes ? `${row.notes} · ` : ''}{number(row.estimatedCalories || 0)} kcal estimated</small></div>{editable && <TagSmall>Logged</TagSmall>}</div>) : <p className="empty-meal">No activities recorded for today.</p>;

  if (mode === 'edit') return <div className="main-screen activity-screen activity-edit">
    <header className="activity-edit-head"><div><h1>Edit daily activity</h1><p>Today · Your daily log</p></div><button type="button" className="text-action" onClick={cancelEdit}>Cancel</button></header>
    <section className="activity-block"><h2>Exercise log</h2><p className="block-sub">Your recorded exercise for today.</p>
      <div className="activity-card exercise-list">{logRows(true)}</div>
      {showForm ? <form className="activity-card add-exercise-form" onSubmit={submit}><b>Add exercise</b><label className="field"><span>Activity type</span><select value={type} onChange={(e)=>setType(e.target.value)}><option>Walking</option><option>Running</option><option>Cycling</option><option>Strength training</option><option>Other</option></select></label><div className="two-fields"><label className="field"><span>Duration (minutes)</span><input type="number" min="1" value={duration} onChange={(e)=>setDuration(e.target.value)}/></label><label className="field"><span>Steps (optional)</span><input type="number" min="0" value={steps} onChange={(e)=>setSteps(e.target.value)}/></label></div><label className="field"><span>Notes (optional)</span><input value={notes} onChange={(e)=>setNotes(e.target.value)} placeholder="Add a note"/></label><PrimaryButton type="submit">Save exercise</PrimaryButton><button type="button" className="secondary-full" onClick={()=>setShowForm(false)}>Cancel</button></form>
        : <button type="button" className="add-exercise-button" onClick={() => setShowForm(true)}><Plus size={14}/> Add exercise</button>}
      <div className="burn-total"><b>Total estimated burn</b><strong>{number(totalCalories)} kcal</strong><small>Based on exercise, reps or duration, and intensity. Calories are calculated, not manually entered.</small></div>
    </section>
    <section className="activity-block"><h2>Lifestyle &amp; habits</h2><p className="block-sub">Update today's progress. Your goals stay the same.</p>
      <div className="activity-card stepper-list">
        <Stepper icon={Footprints} label="Steps" goalText={`Goal: ${number(HABIT_TARGETS.steps)} steps`} display={number(current.steps)} onMinus={() => change('steps', -500, 200000)} onPlus={() => change('steps', 500, 200000)}/>
        <Stepper icon={Activity} label="Movement breaks" goalText={`Goal: ${HABIT_TARGETS.breaks} breaks`} display={current.movementBreaks} onMinus={() => change('movementBreaks', -1, 100)} onPlus={() => change('movementBreaks', 1, 100)}/>
        <Stepper icon={Droplet} label="Hydration" goalText={`Goal: ${HABIT_TARGETS.glasses} glasses · ${GLASS_ML} mL`} display={glasses(current)} onMinus={() => change('waterMl', -GLASS_ML, 20000)} onPlus={() => change('waterMl', GLASS_ML, 20000)}/>
        <Stepper icon={Moon} label="Sleep" goalText={`Goal: ${HABIT_TARGETS.sleepHours} hours`} display={hours(current)} onMinus={() => change('sleepMinutes', -30, 1440)} onPlus={() => change('sleepMinutes', 30, 1440)}/>
        <Stepper icon={FileText} label="Read for pleasure" pending/>
        <Stepper icon={Sun} label="Time outdoors" pending/>
      </div>
    </section>
    <p className="sync-note">Save to sync your Home and daily activity summaries.</p>
    <PrimaryButton onClick={saveWellness} disabled={saving}>{saving ? 'Saving…' : 'Save changes'}</PrimaryButton>
  </div>;

  return <div className="main-screen activity-screen">
    <BackHeader title="Daily activity" onBack={onBack} right={<button type="button" className="edit-pill" onClick={() => setMode('edit')}><Pencil size={12}/> Edit</button>}/>
    <p className="activity-date">Today, {dateLabel}</p>
    <div className="activity-card exercise-summary"><div><small>Exercise</small><strong>{totalMinutes} min</strong></div><div><small>Estimated exercise kcal</small><strong>{number(totalCalories)} kcal</strong></div><p>Tracked separately. Your food target stays the same.</p></div>
    <section className="activity-block"><div className="block-head"><h2>Exercise log</h2><small>{activity.length} completed</small></div><div className="activity-card exercise-list">{logRows(false)}</div></section>
    <section className="activity-block"><h2>Lifestyle &amp; habits</h2>
      <div className="activity-card"><HabitRow icon={Footprints} name="Steps" value={number(saved.steps)} goal={number(HABIT_TARGETS.steps)} />{<small className="habit-note">Includes your walk; not counted as extra exercise.</small>}</div>
      <div className="activity-card habit-list">
        <HabitRow icon={Activity} name="Movement breaks" value={saved.movementBreaks} goal={HABIT_TARGETS.breaks} unit="breaks"/>
        <HabitRow icon={Droplet} name="Hydration" value={glasses(saved)} goal={HABIT_TARGETS.glasses} unit="glasses"/>
        <HabitRow icon={Moon} name="Sleep" value={hours(saved)} goal={HABIT_TARGETS.sleepHours} unit="hours"/>
        <HabitRow icon={FileText} name="Read for pleasure" pending/>
        <HabitRow icon={Sun} name="Time outdoors" pending/>
      </div>
    </section>
  </div>;
}
