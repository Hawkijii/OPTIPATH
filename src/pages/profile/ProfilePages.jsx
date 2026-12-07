import { useState } from 'react';
import { number } from '../../utils/formatters';
import { Avatar, BackHeader, PrimaryButton, AllergyPicker } from '../../components/ui/index.jsx';
import { Bell, ChevronRight, Settings, ShieldCheck } from 'lucide-react';

export function ProfileScreen({ profile, goals, privacy, progressData, onNavigate, onSettings, onAlerts }) {
  const weights = Array.isArray(progressData?.weightTrend) ? progressData.weightTrend : [];
  const firstWeight = weights[0]?.weightKg;
  const latestWeight = weights[weights.length - 1]?.weightKg;
  const weightChange = weights.length > 1 && Number.isFinite(Number(firstWeight)) && Number.isFinite(Number(latestWeight))
    ? Number(latestWeight) - Number(firstWeight)
    : null;
  const daysLogged = Array.isArray(progressData?.calorieAdherence) ? progressData.calorieAdherence.length : 0;

  const row = (label, value) => <div className="detail-row"><dt>{label}</dt><dd>{value}</dd></div>;
  return <div className="main-screen profile-screen">
    <header className="profile-head"><h1>Profile</h1><button type="button" className="gear-button" onClick={onSettings} aria-label="Settings"><Settings size={17}/></button></header>
    <section className="profile-hero"><Avatar large name={profile.name}/><b>{profile.name || 'Your profile'}</b>{privacy?.showEmailOnProfile !== false && <small>{profile.email}</small>}<button type="button" className="profile-edit-wide" onClick={() => onNavigate('edit-profile')}>Edit profile</button></section>
    <div className="profile-stats"><div><strong>{profile.age || '—'}</strong><small>Age · years</small></div><div><strong>{profile.height || '—'}</strong><small>Height · cm</small></div><div><strong>{profile.weight || '—'}</strong><small>Weight · kg</small></div></div>
    <section className="profile-card"><h3>Personal details</h3><dl>{row('Name', profile.name || 'Not set')}{row('Sex', profile.sex || 'Not set')}{row('Activity level', profile.activity || 'Not set')}</dl><small className="profile-disclaimer">BMI {profile.bmi || '—'} · Estimate, not diagnostic</small></section>
    <section className="profile-card"><div className="profile-section-heading"><h3>Nutrition &amp; preferences</h3><button type="button" onClick={() => onNavigate('goals-settings')}>Edit</button></div>
      <dl>{row('Nutrition goal', profile.goal || 'No goal selected')}{row('Food target', goals.calories > 0 ? `${number(goals.calories)} kcal/day` : 'Not set')}{row('Protein', goals.protein > 0 ? `${number(goals.protein)} g` : 'Not set')}{row('Carbs', goals.carbs > 0 ? `${number(goals.carbs)} g` : 'Not set')}{row('Fat', goals.fat > 0 ? `${number(goals.fat)} g` : 'Not set')}{row('Diet', profile.diet?.length ? profile.diet.join(', ') : 'No preference')}{row('Allergies & restrictions', profile.restrictions || 'None reported')}</dl>
      <small className="profile-disclaimer">Activity calories are tracked separately.</small></section>
    <section className="profile-card"><h3>Your progress</h3>
      <div className="profile-progress-metrics"><div><small>Streak</small><b>{Number(progressData?.streakDays || 0)} days</b></div><div><small>Days logged</small><b>{daysLogged} days</b></div><div><small>Weight change</small><b>{weightChange === null ? '—' : `${weightChange > 0 ? '+' : ''}${number(weightChange)} kg`}</b></div></div>
      <button type="button" className="profile-section-link" onClick={() => onNavigate('progress')}>View progress <ChevronRight size={14}/></button></section>
    <button className="profile-action" onClick={() => onNavigate('privacy')}><ShieldCheck size={15}/> Privacy &amp; data <ChevronRight size={16}/></button>
    <button className="profile-action" onClick={onAlerts}><Bell size={15}/> Notifications <ChevronRight size={16}/></button>
    <button className="profile-action" onClick={onSettings}><Settings size={15}/> Settings <ChevronRight size={16}/></button>
  </div>;
}

export function EditProfileScreen({ profile, onBack, onSave }) {
  const [draft, setDraft] = useState(profile);

  const update = (field, value) => setDraft((current) => ({ ...current, [field]: value }));

  return <div className="main-screen profile-edit-screen">
    <BackHeader title="Edit profile" onBack={onBack}/>
    <section className="edit-identity"><Avatar name={draft.name}/><div><b>Your personal details</b><small>Keep your details up to date.</small></div></section>
    <h2 className="edit-section-title">Personal details</h2>
    <label className="field"><span>Name</span><div className="field-control"><input value={draft.name || ''} onChange={(e) => update('name', e.target.value)} autoComplete="name"/></div></label>
    <label className="field"><span>Email</span><div className="field-control"><input type="email" value={draft.email || ''} readOnly aria-describedby="profile-email-note"/></div><small id="profile-email-note" className="field-hint">Email is used to sign in and cannot be changed here.</small></label>
    <div className="three-inputs">
      <label className="field"><span>Age · years</span><div className="field-control"><input type="number" min="13" max="120" value={draft.age ?? ''} onChange={(e) => update('age', e.target.value)}/></div></label>
      <label className="field"><span>Height · cm</span><div className="field-control"><input type="number" min="1" step="0.1" value={draft.height ?? ''} onChange={(e) => update('height', e.target.value)}/></div></label>
      <label className="field"><span>Weight · kg</span><div className="field-control"><input type="number" min="1" step="0.1" value={draft.weight ?? ''} onChange={(e) => update('weight', e.target.value)}/></div></label>
    </div>
    <label className="field"><span>Sex</span><select value={draft.sex || 'Other'} onChange={(e) => update('sex', e.target.value)}><option value="Male">Male</option><option value="Female">Female</option><option value="Other">Other / Prefer not to say</option></select></label>
    <label className="field"><span>Activity level</span><select value={draft.activity || 'Moderate'} onChange={(e) => update('activity', e.target.value)}><option value="Sedentary">Sedentary</option><option value="Light">Light</option><option value="Moderate">Moderate</option><option value="Very active">Very active</option></select></label>
    <h2 className="edit-section-title">Nutrition &amp; preferences</h2>
    <label className="field"><span>Nutrition goal</span><select value={draft.goal || 'Maintain'} onChange={(e) => update('goal', e.target.value)}><option value="Weight Loss">Lose Weight</option><option value="Maintain">Maintain Weight</option><option value="Muscle Gain">Gain Muscle</option></select></label>
    <AllergyPicker value={draft.restrictions || ''} onChange={(restrictions) => update('restrictions', restrictions)}/>
    <div className="edit-actions stacked"><PrimaryButton onClick={() => onSave(draft)}>Save changes</PrimaryButton><button type="button" onClick={onBack}>Cancel</button></div>
  </div>;
}
