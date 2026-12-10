import { number } from '../../utils/formatters';
import { useState } from 'react';
import { localDateKey } from '../../utils/date';
import { formatNotificationTime } from '../../features/notifications/notificationUtils.js';
import { DAILY_MOVEMENT_GOALS, summarizeDailyMovement, summarizeExerciseSessions } from '../../features/exercise/exerciseSummary.js';
import { getCalorieStatus, sumNutrition } from '../../features/nutrition/mealCalculations';
import { EXERCISE_CATALOGUE, getDefaultExerciseIntensity, getExerciseDefinition } from '../../features/exercise/exerciseCatalogue.js';
import { BackHeader, CalorieRing, Logo, MacroCard, PrimaryButton, TagSmall } from '../../components/ui/index.jsx';
import { energyToDisplay, formatEnergy } from '../../features/settings/unitConversions.js';
import { useUnits } from '../../features/settings/useUnits.js';
import { Activity, Bell, Camera, ChevronRight, Footprints, Moon, Plus, Utensils, X, Droplet, Minus, BellRing, TriangleAlert, Trophy, Pencil, Dumbbell, Trash2 } from 'lucide-react';

export function HomeScreen({ profile, goals, meals, notifications, activity = [], wellness = {}, progressData, onNavigate, onOpenAlert, onOpenNotifications, onQuickAdd, onOpenActivity }) {
  const units = useUnits();
  const today = localDateKey();
  const totals = sumNutrition(meals.filter((m) => m.date === today));
  const targetConfigured = Number(goals.calories) > 0;
  const { remaining, overTarget: over } = getCalorieStatus(totals.calories, goals.calories);
  const unread = notifications.filter((n) => n.unread).length;
  const hour = new Date().getHours();
  const timeGreeting = hour < 12 ? 'Good morning' : hour < 18 ? 'Good afternoon' : 'Good evening';
  const exerciseSummary = summarizeExerciseSessions(activity);
  const movementSummary = summarizeDailyMovement(wellness);
  const exerciseMinutes = exerciseSummary.totalMinutes;
  const activityCalories = exerciseSummary.estimatedCalories;
  return <div className="main-screen home-main"><div className="home-top"><Logo compact/><button className="icon-button notification-button" onClick={onOpenNotifications} aria-label={unread > 0 ? `Notifications, ${unread} unread` : 'Notifications'}><Bell size={19}/>{unread > 0 && <i className="notification-badge">{unread > 9 ? '9+' : unread}</i>}</button></div>
    <div className="greeting"><div><h1>{timeGreeting}, {(profile.name || 'there').split(' ')[0]}</h1><p>Let's reach your nutrition goals today!</p></div><div className="goal-tags"><span>{profile.goal === 'Maintain' ? '⚖️ Maintain' : profile.goal === 'Weight Loss' ? '🔥 Weight Loss' : profile.goal === 'Muscle Gain' ? '💪 Muscle Gain' : 'Set a goal'}</span><span>🥗 {profile.diet?.[0] || 'No diet preference'}</span>{Number(progressData?.streakDays) > 0 && <span className="streak-pill"><span aria-hidden="true">🔥</span> {progressData.streakDays}-day streak</span>}</div></div>
    <div className="home-dashboard-grid">
      <section className="home-primary-column" aria-label="Daily nutrition">
        <div className="section-title-row"><h2>Daily nutrition</h2></div>
        <section className="home-calorie-card"><CalorieRing value={totals.calories} goal={goals.calories}/><p className={over ? 'over-text' : 'remaining-text'}>{!targetConfigured ? 'Set your daily calorie target' : over ? `${formatEnergy(Math.abs(remaining), units.energy)} over target` : `${formatEnergy(remaining, units.energy)} left`} <span>{targetConfigured ? `· ${formatEnergy(goals.calories, units.energy)} target` : '· No target saved yet'}</span></p></section>
        <div className="macro-grid"><MacroCard name="Protein" value={totals.protein} target={goals.protein} color="blue"/><MacroCard name="Carbs" value={totals.carbs} target={goals.carbs} color="orange"/><MacroCard name="Fat" value={totals.fat} target={goals.fat} color="red"/></div>
        <div className="quick-actions"><button className="quick-add" onClick={() => onQuickAdd('manual')}><Plus size={16}/> Add Food</button><button className="quick-scan" onClick={() => onNavigate('scan')}><Camera size={16}/> Scan Meal</button></div>
      </section>
      <section className="home-activity-column" aria-label="Daily activity">
        <div className="section-title-row"><h2>Daily activity</h2><button onClick={onOpenActivity}>View all <ChevronRight size={13}/></button></div>
        <button type="button" className="home-activity-card" onClick={onOpenActivity} aria-label="Open exercise log">
          <span className="home-activity-copy"><small>Exercise sessions</small><strong>{exerciseMinutes} min</strong><small>{exerciseSummary.sessionCount} {exerciseSummary.sessionCount === 1 ? 'session' : 'sessions'} logged</small><small className="faint">{exerciseSummary.sessionCount === 0 ? 'Log a workout to see estimated energy' : `${exerciseSummary.estimatedSessionCount} of ${exerciseSummary.sessionCount} sessions estimated`}</small></span>
          <span className="burn-ring"><b>{exerciseSummary.estimatedSessionCount ? formatEnergy(activityCalories, units.energy) : '—'}</b><small>estimated energy burned</small></span>
        </button>
        <button type="button" className="home-movement-card" onClick={onOpenActivity} aria-label="Open daily movement and wellness tracking">
          <span className="home-movement-heading"><b>Daily movement</b><small>Tracked separately from workouts</small></span>
          <span className="home-movement-metrics">
            <span className="home-movement-metric"><span><small>Steps today</small><b>{number(movementSummary.steps)} <em>/ {number(movementSummary.stepGoal)}</em></b></span><i><u style={{ width: `${movementSummary.stepsPercent}%` }}/></i></span>
            <span className="home-movement-metric"><span><small>Movement breaks</small><b>{movementSummary.movementBreaks} <em>/ {number(movementSummary.movementBreakGoal)}</em></b></span><i><u style={{ width: `${movementSummary.movementBreaksPercent}%` }}/></i></span>
          </span>
        </button>
        {activity.length > 0 && <div className="home-activity-list">{activity.slice(0, 3).map((row) => <button type="button" key={row.id} onClick={onOpenActivity}><span className="activity-icon mint"><Footprints size={14}/></span><span><b>{row.type}</b><small>{row.durationMinutes ? `${row.durationMinutes} min · ` : ''}{row.intensity ? `${row.intensity} effort · ` : ''}{row.estimatedCalories == null || row.estimatedCalories <= 0 ? 'No estimate available' : `~${formatEnergy(row.estimatedCalories, units.energy)} estimated`}</small></span></button>)}</div>}
      </section>
      <button className={`daily-alert-card ${over ? 'over' : ''}`} onClick={onOpenAlert}><span className="activity-icon mint"><BellRing size={16}/></span><span><b>Daily calorie check-in</b><small>Review your saved food intake against your daily goal.</small></span><span className="alert-state">{!targetConfigured ? 'No target' : over ? 'Over target' : 'On track'}</span></button>
    </div>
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
  const units = useUnits();
  const today = localDateKey();
  const total = meals.filter((m) => m.date === today).reduce((a,m)=>a+m.calories,0);
  const targetConfigured = Number(goals.calories) > 0;
  const over = targetConfigured ? Math.max(0,total-goals.calories) : 0;
  return <div className="main-screen calorie-alert-screen"><BackHeader title="Daily calorie check-in" onBack={onBack}/><div className="alert-detail-icon" aria-hidden="true">♧</div><h2 className="alert-detail-title">Your daily check-in</h2><p className="alert-detail-date">Today, {new Date().toLocaleDateString('en-US',{weekday:'short',day:'numeric',month:'short'})}</p><section className="alert-notice"><span aria-hidden="true">♧</span><div><b>Daily calorie check-in</b><small>Today</small><h3>{!targetConfigured ? 'Your daily target is not set yet.' : over ? `You're ${formatEnergy(over, units.energy)} over today.` : 'Your daily check-in is ready.'}</h3><p>{!targetConfigured ? 'Choose a daily food target in your profile to compare your intake.' : over ? 'One day does not define your progress. Keep your usual routine and take a look at your diary.' : 'Review your saved meals and daily nutrition progress.'}</p></div></section><section className="alert-total"><b>Daily calorie tracker</b><TagSmall>{!targetConfigured ? 'No target' : over ? 'Over target' : 'On track'}</TagSmall><div className="alert-total-row"><CalorieRing value={total} goal={goals.calories}/><div><strong>{number(energyToDisplay(total, units.energy))}</strong><small>{units.energy === 'kJ' ? 'kJ' : 'kcal'} consumed</small><b>{targetConfigured ? formatEnergy(goals.calories, units.energy) : 'Not set'}</b><small>Daily food target</small>{targetConfigured && <em>{over ? `${formatEnergy(Math.max(0, total - goals.calories), units.energy)} over target` : `${formatEnergy(Math.max(0, goals.calories - total), units.energy)} remaining`}</em>}</div></div></section><PrimaryButton onClick={onDiary}>Review diary</PrimaryButton></div>;
}

const HABIT_TARGETS = { steps: DAILY_MOVEMENT_GOALS.steps, breaks: DAILY_MOVEMENT_GOALS.movementBreaks, glasses: 8, sleepHours: 8 };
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

export function ActivityScreen({ activity = [], wellness = {}, onBack, onAdd, onUpdate, onDelete, onUpdateWellness }) {
  const units = useUnits();
  const [showExerciseForm, setShowExerciseForm] = useState(false);
  const [editingExerciseId, setEditingExerciseId] = useState(null);
  const [type, setType] = useState('Walking');
  const [intensity, setIntensity] = useState(getDefaultExerciseIntensity('Walking'));
  const [customActivityName, setCustomActivityName] = useState('');
  const [duration, setDuration] = useState('30');
  const [notes, setNotes] = useState('');
  const [exerciseError, setExerciseError] = useState('');
  const [savingExercise, setSavingExercise] = useState(false);
  const [wellnessDraft, setWellnessDraft] = useState(null);
  const [savingWellness, setSavingWellness] = useState(false);

  const exerciseSummary = summarizeExerciseSessions(activity);
  const totalSteps = Number(wellness?.steps || 0);
  const saved = {
    steps: totalSteps,
    stepGoal: Number(wellness?.stepGoal || HABIT_TARGETS.steps),
    waterMl: Number(wellness?.waterMl || 0),
    sleepMinutes: Number(wellness?.sleepMinutes || 0),
    movementBreaks: Number(wellness?.movementBreaks || 0),
    movementBreakGoal: Number(wellness?.movementBreakGoal || HABIT_TARGETS.breaks),
  };
  const current = wellnessDraft || saved;
  const dateLabel = new Date().toLocaleDateString('en-US', { weekday: 'short', day: 'numeric', month: 'long' });
  const glasses = (value) => Math.round((value.waterMl / GLASS_ML) * 10) / 10;
  const hours = (value) => Math.round((value.sleepMinutes / 60) * 10) / 10;
  const definition = getExerciseDefinition(type);
  const isCustomActivity = type === 'Other';
  const intensityOptions = definition?.intensities ?? [];

  function resetExerciseForm() {
    setShowExerciseForm(false);
    setEditingExerciseId(null);
    setType('Walking');
    setIntensity(getDefaultExerciseIntensity('Walking'));
    setCustomActivityName('');
    setDuration('30');
    setNotes('');
    setExerciseError('');
  }

  function cancelActivityEdit() {
    resetExerciseForm();
    setWellnessDraft(null);
  }

  function openNewExerciseForm() {
    resetExerciseForm();
    setShowExerciseForm(true);
  }

  function openEditExerciseForm(row) {
    setEditingExerciseId(row.id);
    setType(row.activityType || (row.customActivityName ? 'Other' : row.type));
    setIntensity(row.intensity || getDefaultExerciseIntensity(row.activityType || row.type));
    setCustomActivityName(row.customActivityName || '');
    setDuration(String(row.durationMinutes || 30));
    setNotes(row.notes || '');
    setExerciseError('');
    setShowExerciseForm(true);
  }

  function changeType(nextType) {
    setType(nextType);
    setIntensity(getDefaultExerciseIntensity(nextType));
    setExerciseError('');
  }

  async function submitExercise(event) {
    event.preventDefault();
    setExerciseError('');
    const minutes = Number(duration);
    if (!Number.isInteger(minutes) || minutes < 1 || minutes > 1440) {
      setExerciseError('Enter a duration from 1 to 1,440 whole minutes.');
      return;
    }
    if (isCustomActivity && !customActivityName.trim()) {
      setExerciseError('Enter the name of your activity.');
      return;
    }
    if (!isCustomActivity && !intensityOptions.includes(intensity)) {
      setExerciseError('Choose an available effort level for this activity.');
      return;
    }

    const payload = {
      type,
      durationMinutes: minutes,
      intensity: isCustomActivity ? null : intensity,
      customActivityName: isCustomActivity ? customActivityName.trim() : null,
      notes: notes.trim(),
    };

    setSavingExercise(true);
    try {
      const succeeded = editingExerciseId
        ? await onUpdate?.(editingExerciseId, payload)
        : await onAdd?.(payload);
      if (succeeded !== false) resetExerciseForm();
    } finally {
      setSavingExercise(false);
    }
  }

  async function deleteExercise(row) {
    const label = row.customActivityName || row.type || 'this workout';
    const confirmed = window.confirm(`Delete this ${label} workout? This cannot be undone.`);
    if (!confirmed) return;
    const deleted = await onDelete?.(row.id);
    if (deleted && editingExerciseId === row.id) resetExerciseForm();
  }

  async function saveWellness() {
    setSavingWellness(true);
    try {
      const result = await onUpdateWellness?.(current);
      if (result !== false) setWellnessDraft(null);
    } finally {
      setSavingWellness(false);
    }
  }

  function change(field, delta, max) {
    setWellnessDraft({ ...current, [field]: Math.max(0, Math.min(max, Number(current[field] || 0) + delta)) });
  }

  const groupedActivities = EXERCISE_CATALOGUE.filter((item) => item.name !== 'Other')
    .reduce((groups, item) => {
      (groups[item.category] ||= []).push(item);
      return groups;
    }, {});
  const canEditActivity = wellnessDraft !== null;

  return <div className="main-screen activity-screen">
    <BackHeader title="Daily activity" onBack={onBack} right={!wellnessDraft
      ? <button type="button" className="edit-pill" onClick={() => setWellnessDraft({ ...saved })}><Pencil size={12}/> Edit</button>
      : <button type="button" className="text-action" onClick={cancelActivityEdit}>Cancel</button>}/>
    <p className="activity-date">Today, {dateLabel}</p>

    <section className="activity-card exercise-summary">
      <div><small>Exercise duration</small><strong>{number(exerciseSummary.totalMinutes)} min</strong></div>
      <div><small>Estimated energy burned</small><strong>{exerciseSummary.estimatedSessionCount ? `~${formatEnergy(exerciseSummary.estimatedCalories, units.energy)}` : '—'}</strong></div>
      <div className="exercise-summary-detail">
        <span>{exerciseSummary.sessionCount} {exerciseSummary.sessionCount === 1 ? 'workout' : 'workouts'} logged</span>
        <span>{exerciseSummary.estimatedSessionCount} of {exerciseSummary.sessionCount} estimated</span>
      </div>
      <p>Calorie estimates are approximate and use the activity reference, selected effort, duration and your latest saved weight. They are not added to your food calorie target.</p>
    </section>

    <section className="activity-block">
      <div className="block-head"><h2>Exercise log</h2>{!canEditActivity && <span className="exercise-count">{exerciseSummary.sessionCount} completed</span>}{canEditActivity && <button type="button" className="add-exercise-button compact" onClick={openNewExerciseForm}><Plus size={14}/> Add exercise</button>}</div>
      <div className="activity-card exercise-list">
        {activity.length ? activity.map((row) => {
          const activityName = row.customActivityName || row.type;
          const ActivityIcon = activityName.toLowerCase().includes('walk') ? Footprints : Dumbbell;
          return <article className="exercise-row" key={row.id}>
            <span className="activity-icon mint"><ActivityIcon size={14}/></span>
            <div className="exercise-row-copy">
              <b>{activityName}</b>
              <small>{row.durationMinutes} min{row.intensity ? ` · ${row.intensity}` : ''}</small>
              {row.notes && <small>{row.notes}</small>}
            </div>
            <div className="exercise-row-trailing">
              <span className="exercise-calories"><b>{row.estimatedCalories == null || row.estimatedCalories <= 0 ? '—' : formatEnergy(row.estimatedCalories, units.energy)}</b><small>Est. burned</small></span>
              {canEditActivity && <div className="exercise-row-actions">
                <button type="button" aria-label={`Edit ${activityName}`} title="Edit workout" onClick={() => openEditExerciseForm(row)}><Pencil size={14}/></button>
                <button type="button" aria-label={`Delete ${activityName}`} title="Delete workout" onClick={() => deleteExercise(row)}><Trash2 size={14}/></button>
              </div>}
            </div>
          </article>;
        }) : <p className="empty-meal">No exercise recorded today. {canEditActivity ? 'Add an exercise to start your activity history.' : 'Select Edit to add an exercise.'}</p>}
      </div>

      {showExerciseForm && <form className="activity-card add-exercise-form" onSubmit={submitExercise}>
        <div className="exercise-form-heading"><b>{editingExerciseId ? 'Edit workout' : 'Add exercise'}</b><button type="button" className="text-action" onClick={resetExerciseForm}>Cancel</button></div>
        <label className="field"><span>Activity</span>
          <select value={type} onChange={(event) => changeType(event.target.value)}>
            {Object.entries(groupedActivities).map(([category, items]) => <optgroup label={category} key={category}>{items.map((item) => <option value={item.name} key={item.name}>{item.name}</option>)}</optgroup>)}
            <option value="Other">Other activity</option>
          </select>
        </label>
        {isCustomActivity ? <label className="field"><span>Activity name</span><input value={customActivityName} onChange={(event) => setCustomActivityName(event.target.value)} maxLength={80} required placeholder="e.g. Pick-up frisbee"/></label>
          : intensityOptions.length > 1 ? <label className="field"><span>Effort level</span><select value={intensity} onChange={(event) => setIntensity(event.target.value)}>{intensityOptions.map((level) => <option value={level} key={level}>{level}</option>)}</select></label>
          : <div className="exercise-reference-note"><b>Reference level: {intensityOptions[0] || 'Not available'}</b><small>This activity uses a single published reference, so additional effort levels are not shown.</small></div>}
        <label className="field"><span>Duration (minutes)</span><input type="number" min="1" max="1440" step="1" required value={duration} onChange={(event) => setDuration(event.target.value)}/></label>
        <label className="field"><span>Notes (optional)</span><input value={notes} onChange={(event) => setNotes(event.target.value)} maxLength="200" placeholder="Add details about your session"/></label>
        {isCustomActivity && <p className="exercise-estimate-hint">Your activity will still be saved, but no calorie estimate is shown until it can be matched to a reliable reference.</p>}
        {!isCustomActivity && <p className="exercise-estimate-hint">The selected effort changes the reference used by the backend. Estimates are approximate, not a direct measurement.</p>}
        {exerciseError && <p className="exercise-form-error" role="alert">{exerciseError}</p>}
        <PrimaryButton type="submit" disabled={savingExercise}>{savingExercise ? 'Saving…' : editingExerciseId ? 'Save changes' : 'Save exercise'}</PrimaryButton>
      </form>}
    </section>

    <section className="activity-block">
      <h2>Lifestyle &amp; habits</h2>
      <p className="block-sub">Track everyday movement and recovery habits that complement planned workouts. These are separate from exercise sessions.</p>
      {wellnessDraft ? <div className="activity-card stepper-list">
        <Stepper icon={Footprints} label="Steps" goalText={`Goal: ${number(saved.stepGoal)} steps`} display={number(current.steps)} onMinus={() => change('steps', -500, 200000)} onPlus={() => change('steps', 500, 200000)}/>
        <Stepper icon={Activity} label="Movement breaks" goalText={`Goal: ${number(saved.movementBreakGoal)} breaks`} display={current.movementBreaks} onMinus={() => change('movementBreaks', -1, 100)} onPlus={() => change('movementBreaks', 1, 100)}/>
        <Stepper icon={Droplet} label="Hydration" goalText={`Goal: ${HABIT_TARGETS.glasses} glasses · ${GLASS_ML} mL`} display={glasses(current)} onMinus={() => change('waterMl', -GLASS_ML, 20000)} onPlus={() => change('waterMl', GLASS_ML, 20000)}/>
        <Stepper icon={Moon} label="Sleep" goalText={`Goal: ${HABIT_TARGETS.sleepHours} hours`} display={hours(current)} onMinus={() => change('sleepMinutes', -30, 1440)} onPlus={() => change('sleepMinutes', 30, 1440)}/>
        <div className="wellness-save-actions"><button type="button" className="secondary-full" onClick={cancelActivityEdit}>Cancel</button><PrimaryButton onClick={saveWellness} disabled={savingWellness || showExerciseForm}>{savingWellness ? 'Saving…' : 'Save changes'}</PrimaryButton></div>
      </div> : <>
        <div className="activity-card"><HabitRow icon={Footprints} name="Steps" value={number(saved.steps)} goal={number(saved.stepGoal)}/><small className="habit-note">Daily steps are tracked separately from logged workout sessions.</small></div>
        <div className="activity-card habit-list">
          <HabitRow icon={Activity} name="Movement breaks" value={saved.movementBreaks} goal={number(saved.movementBreakGoal)} unit="breaks"/>
          <HabitRow icon={Droplet} name="Hydration" value={glasses(saved)} goal={HABIT_TARGETS.glasses} unit="glasses"/>
          <HabitRow icon={Moon} name="Sleep" value={hours(saved)} goal={HABIT_TARGETS.sleepHours} unit="hours"/>
        </div>
      </>}
    </section>
  </div>;
}
