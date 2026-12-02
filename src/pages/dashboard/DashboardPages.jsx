import { number } from '../../utils/formatters';
import { useState } from 'react';
import { localDateKey } from '../../utils/date';
const today = localDateKey();
import { getCalorieStatus, sumNutrition } from '../../features/nutrition/mealCalculations';
import { BackHeader, CalorieRing, Logo, MacroCard, PrimaryButton } from '../../components/ui/index.jsx';
import { Activity, Apple, ArrowLeft, ArrowRight, Bell, CalendarDays, Camera, Check, CheckCircle2, ChevronDown, ChevronLeft, ChevronRight, CircleHelp, Clock3, Download, Dumbbell, Edit2, Eye, EyeOff, Flame, Footprints, GlassWater, Goal, Heart, Home, Leaf, Lock, LogOut, Mail, Moon, MoreHorizontal, Plus, Search, Settings, ShieldCheck, SlidersHorizontal, Sparkles, Sun, Target, TrendingUp, Upload, User, Utensils, X, Trash2, ScanLine, BarChart3, Droplet, Coffee, CakeSlice, Mic, Minus, CalendarCheck, FileText, BellRing, CircleUserRound } from 'lucide-react';

export function HomeScreen({ profile, goals, meals, notifications, activity = [], onNavigate, onOpenAlert, onOpenNotifications, onQuickAdd, onOpenActivity }) {
  const totals = sumNutrition(meals.filter((m) => m.date === today));
  const targetConfigured = Number(goals.calories) > 0;
  const { remaining, overTarget: over } = getCalorieStatus(totals.calories, goals.calories);
  const unread = notifications.filter((n) => n.unread).length;
  const hour = new Date().getHours();
  const timeGreeting = hour < 12 ? 'Good morning' : hour < 18 ? 'Good afternoon' : 'Good evening';
  const exerciseMinutes = activity.reduce((sum, row) => sum + Number(row.durationMinutes || 0), 0);
  const activityCalories = activity.reduce((sum, row) => sum + Number(row.estimatedCalories || 0), 0);
  const steps = activity.reduce((sum, row) => sum + Number(row.steps || 0), 0);
  return <div className="main-screen home-main"><div className="home-top"><Logo compact/><button className="icon-button notification-button" onClick={onOpenNotifications}><Bell size={19}/>{unread > 0 && <i/>}</button></div>
    <div className="greeting"><div><h1>{timeGreeting}, {(profile.name || 'there').split(' ')[0]}!</h1><p>Let's reach your nutrition goals today!</p></div><div className="goal-tags"><span>{profile.goal === 'Maintain' ? '⚖️ Maintain' : profile.goal === 'Weight Loss' ? '🔥 Weight Loss' : profile.goal === 'Muscle Gain' ? '💪 Muscle Gain' : 'Set a goal'}</span><span>🥗 {profile.diet?.[0] || 'No diet preference'}</span></div></div>
    <section className="home-calorie-card"><CalorieRing value={totals.calories} goal={goals.calories}/><p className={over ? 'over-text' : 'remaining-text'}>{!targetConfigured ? 'Set your daily calorie target' : over ? `${number(Math.abs(remaining))} kcal over target` : `${number(remaining)} kcal left`} <span>{targetConfigured ? `· ${number(goals.calories)} kcal target` : '· No target saved yet'}</span></p></section>
    <div className="macro-grid"><MacroCard name="Protein" value={totals.protein} target={goals.protein} color="blue"/><MacroCard name="Carbs" value={totals.carbs} target={goals.carbs} color="orange"/><MacroCard name="Fat" value={totals.fat} target={goals.fat} color="red"/></div>
    <div className="quick-actions"><button onClick={() => onQuickAdd('manual')}><Plus size={16}/> Add Food</button><button onClick={() => onNavigate('scan')}><ScanLine size={16}/> Scan Meal</button></div>
    <div className="section-title-row"><h2>Daily activity</h2><button onClick={onOpenActivity}>Details <ChevronRight size={13}/></button></div>
    <div className="activity-summary"><button onClick={onOpenActivity}><span className="activity-icon mint"><Dumbbell size={16}/></span><span><b>Exercise</b><small>{exerciseMinutes} min recorded</small><em>{number(activityCalories)} kcal estimated</em></span></button><button onClick={onOpenActivity}><span className="activity-icon aqua"><Footprints size={16}/></span><span><b>Lifestyle</b><small>{number(steps)} steps recorded</small><em>From your logged activity</em></span></button></div>
    <button className={`daily-alert-card ${over ? 'over' : ''}`} onClick={onOpenAlert}><span className="activity-icon mint"><BellRing size={16}/></span><span><b>Daily calorie check-in</b><small>Review your saved food intake against your daily goal.</small></span><span className="alert-state">{!targetConfigured ? 'No target' : over ? 'Over target' : 'On track'}</span></button>
  </div>;
}

export function NotificationsScreen({ items, onBack, onRead }) {
  return <div className="main-screen notifications-screen"><BackHeader title="Notifications" onBack={onBack}/><div className="notification-list">{items.length === 0 ? <p className="empty-meal">No notifications yet.</p> : items.map((n) => <button key={n.id} className={`notification-item ${n.kind} ${n.unread ? 'unread' : ''}`} onClick={() => onRead(n.id)}><span className="notification-icon">{n.kind === 'alert' ? '☹' : n.kind === 'good' ? '☻' : n.kind === 'star' ? '★' : n.kind === 'water' ? '💧' : '☼'}</span><span className="notification-copy"><small>OPTIPATH {n.kind.toUpperCase()}</small><b>{n.title}</b><em>{n.body}</em></span><time>{n.time}</time></button>)}</div></div>;
}

export function AlertScreen({ meals, goals, onBack, onDiary }) {
  const total = meals.filter((m) => m.date === today).reduce((a,m)=>a+m.calories,0);
  const targetConfigured = Number(goals.calories) > 0;
  const over = targetConfigured ? Math.max(0,total-goals.calories) : 0;
  return <div className="main-screen calorie-alert-screen"><BackHeader title="Daily calorie check-in" onBack={onBack}/><div className="alert-detail-icon">♧</div><h2 className="alert-detail-title">Your daily check-in</h2><p className="alert-detail-date">Today, {new Date().toLocaleDateString('en-US',{weekday:'short',day:'numeric',month:'short'})}</p><section className="alert-notice"><span>♧</span><div><b>Daily calorie check-in</b><small>Today</small><h3>{!targetConfigured ? 'Your daily target is not set yet.' : over ? `You're ${number(over)} kcal over today.` : 'Your daily check-in is ready.'}</h3><p>{!targetConfigured ? 'Choose a daily food target in your profile to compare your intake.' : over ? 'One day does not define your progress. Keep your usual routine and take a look at your diary.' : 'Review your saved meals and daily nutrition progress.'}</p></div></section><section className="alert-total"><b>Daily calorie tracker</b><TagSmall>{!targetConfigured ? 'No target' : over ? 'Over target' : 'On track'}</TagSmall><div className="alert-total-row"><CalorieRing value={total} goal={goals.calories}/><div><strong>{number(total)}</strong><small>kcal consumed</small><b>{targetConfigured ? `${number(goals.calories)} kcal` : 'Not set'}</b><small>Daily food target</small>{targetConfigured && <em>{number(over)} kcal over target</em>}</div></div></section><PrimaryButton onClick={onDiary}>Review diary</PrimaryButton></div>;
}

export function ActivityScreen({ activity = [], wellness = {}, onBack, onAdd, onUpdateWellness }) {
  const [showForm, setShowForm] = useState(false);
  const [type, setType] = useState('Walking');
  const [duration, setDuration] = useState('30');
  const [steps, setSteps] = useState('');
  const [notes, setNotes] = useState('');
  const [wellnessDraft, setWellnessDraft] = useState(null);
  const totalMinutes = activity.reduce((sum, row) => sum + Number(row.durationMinutes || 0), 0);
  const totalCalories = activity.reduce((sum, row) => sum + Number(row.estimatedCalories || 0), 0);
  const totalSteps = Number(wellness?.steps ?? activity.reduce((sum, row) => sum + Number(row.steps || 0), 0));
  const currentWellness = wellnessDraft || { steps: totalSteps, waterMl: Number(wellness?.waterMl || 0), sleepMinutes: Number(wellness?.sleepMinutes || 0), movementBreaks: Number(wellness?.movementBreaks || 0) };
  async function submit(event) {
    event.preventDefault();
    if (Number(duration) <= 0) return;
    await onAdd?.({ type, durationMinutes: Number(duration), steps: Number(steps || 0), notes });
    setShowForm(false); setDuration('30'); setSteps(''); setNotes('');
  }
  async function saveWellness() {
    await onUpdateWellness?.(currentWellness);
    setWellnessDraft(null);
  }
  function updateWellnessField(field, value) { setWellnessDraft({ ...currentWellness, [field]: Math.max(0, Number(value) || 0) }); }
  return <div className="main-screen activity-screen"><BackHeader title="Daily activity" onBack={onBack}/>
    <div className="activity-date"><span/><b>Today, {new Date().toLocaleDateString('en-US',{weekday:'short',day:'numeric',month:'long'})}</b><span/></div>
    <section className="progress-card"><div className="activity-kpi"><div><b>{totalMinutes} min</b><small>Exercise recorded</small></div><div><b>{number(totalCalories)} kcal</b><small>Estimated calories</small></div></div>
      {activity.length ? activity.map((row) => <div className="activity-log-row" key={row.id}><span className="activity-icon mint"><Dumbbell size={16}/></span><div><b>{row.type}</b><small>{row.durationMinutes} min{row.steps ? ` · ${number(row.steps)} steps` : ''}{row.notes ? ` · ${row.notes}` : ''}</small></div><TagSmall>Logged</TagSmall></div>) : <p className="empty-meal">No activities recorded for today.</p>}
    </section>
    <section className="progress-card"><div className="card-section-title"><b>Lifestyle & habits</b></div>
      <div className="wellness-grid">
        <label><span>Steps</span><input type="number" min="0" max="200000" value={currentWellness.steps} onChange={(e)=>updateWellnessField('steps',e.target.value)}/></label>
        <label><span>Water (ml)</span><input type="number" min="0" max="20000" step="100" value={currentWellness.waterMl} onChange={(e)=>updateWellnessField('waterMl',e.target.value)}/></label>
        <label><span>Sleep (hours)</span><input type="number" min="0" max="24" step="0.5" value={(currentWellness.sleepMinutes/60).toFixed(1)} onChange={(e)=>updateWellnessField('sleepMinutes',Number(e.target.value)*60)}/></label>
        <label><span>Movement breaks</span><input type="number" min="0" max="100" value={currentWellness.movementBreaks} onChange={(e)=>updateWellnessField('movementBreaks',e.target.value)}/></label>
      </div>
      <button className="wellness-save" onClick={saveWellness}>Save daily wellness</button>
    </section>
    {showForm ? <form className="settings-card" onSubmit={submit}><b>Log an activity</b><label className="field"><span>Activity type</span><select value={type} onChange={(e)=>setType(e.target.value)}><option>Walking</option><option>Running</option><option>Cycling</option><option>Strength training</option><option>Other</option></select></label><div className="two-fields"><label className="field"><span>Duration (minutes)</span><input type="number" min="1" value={duration} onChange={(e)=>setDuration(e.target.value)}/></label><label className="field"><span>Steps (optional)</span><input type="number" min="0" value={steps} onChange={(e)=>setSteps(e.target.value)}/></label></div><label className="field"><span>Notes (optional)</span><input value={notes} onChange={(e)=>setNotes(e.target.value)} placeholder="Add a note"/></label><PrimaryButton type="submit">Save activity</PrimaryButton><button type="button" className="secondary-full" onClick={()=>setShowForm(false)}>Cancel</button></form> : <PrimaryButton onClick={() => setShowForm(true)}><Plus size={15}/> Log activity</PrimaryButton>}
  </div>;
}
