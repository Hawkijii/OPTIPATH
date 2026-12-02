import { useEffect, useState } from 'react';
import { initials, number } from '../../utils/formatters';
import { Avatar, BackHeader, PrimaryButton, TagSmall } from '../../components/ui/index.jsx';
import { Activity, Apple, ArrowLeft, ArrowRight, Bell, CalendarDays, Camera, Check, CheckCircle2, ChevronDown, ChevronLeft, ChevronRight, CircleHelp, Clock3, Download, Dumbbell, Edit2, Eye, EyeOff, Flame, Footprints, GlassWater, Goal, Heart, Home, Leaf, Lock, LogOut, Mail, Moon, MoreHorizontal, Plus, Search, Settings, ShieldCheck, SlidersHorizontal, Sparkles, Sun, Target, TrendingUp, Upload, User, Utensils, X, Trash2, ScanLine, BarChart3, Droplet, Coffee, CakeSlice, Mic, Minus, CalendarCheck, FileText, BellRing, CircleUserRound } from 'lucide-react';

export function ProfileScreen({ profile, goals, privacy, progressData, onNavigate, onSettings, onAlerts }) {
  const weights = Array.isArray(progressData?.weightTrend) ? progressData.weightTrend : [];
  const firstWeight = weights[0]?.weightKg;
  const latestWeight = weights[weights.length - 1]?.weightKg;
  const weightChange = weights.length > 1 && Number.isFinite(Number(firstWeight)) && Number.isFinite(Number(latestWeight))
    ? Number(latestWeight) - Number(firstWeight)
    : null;
  const daysLogged = Array.isArray(progressData?.calorieAdherence) ? progressData.calorieAdherence.length : 0;

  return <div className="main-screen profile-screen">
    <div className="screen-title centered-title">Profile</div>
    <section className="profile-identity"><Avatar name={profile.name}/><div><b>{profile.name || 'Your profile'}</b>{privacy?.showEmailOnProfile !== false && <small>{profile.email}</small>}</div><button type="button" className="profile-inline-edit" onClick={() => onNavigate('edit-profile')}>Edit</button></section>

    <section className="profile-section">
      <div className="profile-section-heading"><h3>Body &amp; targets</h3><button type="button" onClick={() => onNavigate('edit-profile')}>Edit</button></div>
      <div className="profile-metrics profile-metrics-four">
        <div><small>Weight</small><b>{profile.weight ? `${profile.weight} kg` : 'Not set'}</b></div>
        <div><small>Height</small><b>{profile.height ? `${profile.height} cm` : 'Not set'}</b></div>
        <div><small>Age · Sex</small><b>{profile.age ? `${profile.age} · ${profile.sex || 'Not set'}` : 'Not set'}</b></div>
        <div><small>Activity level</small><b>{profile.activity || 'Not set'}</b></div>
      </div>
      <div className="profile-target-highlight"><small>Daily food target</small><strong>{goals.calories > 0 ? `${number(goals.calories)} kcal/day` : 'Not set'}</strong><span>Activity calories are tracked separately.</span></div>
      <div className="profile-macros">
        <div><small>Protein</small><b>{goals.protein > 0 ? `${number(goals.protein)} g` : 'Not set'}</b></div>
        <div><small>Carbs</small><b>{goals.carbs > 0 ? `${number(goals.carbs)} g` : 'Not set'}</b></div>
        <div><small>Fat</small><b>{goals.fat > 0 ? `${number(goals.fat)} g` : 'Not set'}</b></div>
      </div>
      <small className="profile-disclaimer">BMI {profile.bmi || '—'} · Estimate, not diagnostic</small>
    </section>

    <button className="profile-goal" onClick={() => onNavigate('goals-settings')}><span className="activity-icon mint"><Goal size={16}/></span><span><small>Current goal</small><b>{profile.goal || 'No goal selected'}</b></span><Edit2 size={15}/></button>

    <section className="profile-section">
      <h3>Your progress</h3>
      <div className="profile-progress-metrics">
        <div><small>Streak</small><b>{Number(progressData?.streakDays || 0)} days</b></div>
        <div><small>Days logged</small><b>{daysLogged} days</b></div>
        <div><small>Weight change</small><b>{weightChange === null ? '—' : `${weightChange > 0 ? '+' : ''}${number(weightChange)} kg`}</b></div>
      </div>
      <button type="button" className="profile-section-link" onClick={() => onNavigate('progress')}>View progress <ChevronRight size={14}/></button>
    </section>

    <section className="profile-preferences">
      <div className="profile-section-heading"><h3>Nutrition preferences</h3><button type="button" onClick={() => onNavigate('goals-settings')}>Edit</button></div>
      <div><TagSmall>{profile.diet?.[0] || 'No preference'}</TagSmall><small>{profile.diet?.length > 1 ? `+${profile.diet.length - 1} more` : 'Diet preference'}</small></div>
      <div className="profile-allergies"><small>Allergies &amp; restrictions</small><b>{profile.restrictions || 'None reported'}</b></div>
    </section>

    <button className="profile-action" onClick={() => onNavigate('privacy')}><ShieldCheck size={15}/> Privacy &amp; data <ChevronRight size={16}/></button>
    <button className="profile-action" onClick={onAlerts}><Bell size={15}/> Notifications <ChevronRight size={16}/></button>
    <button className="profile-action" onClick={onSettings}><Settings size={15}/> Settings <ChevronRight size={16}/></button>
  </div>;
}

export function EditProfileScreen({ profile, onBack, onSave }) {
  const [draft, setDraft] = useState(profile);

  useEffect(() => {
    setDraft(profile);
  }, [profile]);

  const update = (field, value) => setDraft((current) => ({ ...current, [field]: value }));

  return <div className="main-screen profile-edit-screen">
    <BackHeader title="Edit Profile" onBack={onBack}/>
    <section className="profile-identity"><Avatar name={draft.name}/><div><b>{draft.name}</b><small>{draft.email}</small></div></section>
    <section className="settings-card">
      <b>Personal details</b>
      <label className="field"><span>Name</span><div className="field-control"><input value={draft.name || ''} onChange={(e) => update('name', e.target.value)} autoComplete="name"/></div></label>
      <label className="field"><span>Email</span><div className="field-control"><input type="email" value={draft.email || ''} readOnly aria-describedby="profile-email-note"/></div><small id="profile-email-note" className="field-hint">Email is used to sign in and cannot be changed here.</small></label>
      <div className="three-inputs">
        <label className="field"><span>Age</span><div className="field-control"><input type="number" min="13" max="120" value={draft.age ?? ''} onChange={(e) => update('age', e.target.value)}/></div></label>
        <label className="field"><span>Height</span><div className="field-control"><input type="number" min="1" step="0.1" value={draft.height ?? ''} onChange={(e) => update('height', e.target.value)}/><small>cm</small></div></label>
        <label className="field"><span>Weight</span><div className="field-control"><input type="number" min="1" step="0.1" value={draft.weight ?? ''} onChange={(e) => update('weight', e.target.value)}/><small>kg</small></div></label>
      </div>
      <label className="field"><span>Sex</span><select value={draft.sex || 'Other'} onChange={(e) => update('sex', e.target.value)}><option value="Male">Male</option><option value="Female">Female</option><option value="Other">Other / Prefer not to say</option></select></label>
      <label className="field"><span>Activity level</span><select value={draft.activity || 'Moderate'} onChange={(e) => update('activity', e.target.value)}><option value="Sedentary">Sedentary</option><option value="Light">Light</option><option value="Moderate">Moderate</option><option value="Very active">Very active</option></select></label>
    </section>
    <div className="edit-actions"><button type="button" onClick={onBack}>Cancel</button><PrimaryButton onClick={() => onSave(draft)}>Save changes</PrimaryButton></div>
  </div>;
}
