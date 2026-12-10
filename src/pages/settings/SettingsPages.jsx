import { BackHeader, PrimaryButton, Toggle, Avatar, AllergyPicker } from '../../components/ui/index.jsx';
import { useEffect, useRef, useState } from 'react';
import { Bell, ChevronRight, CircleHelp, Goal, LogOut, ShieldCheck, SlidersHorizontal, Sun, Trash2 } from 'lucide-react';
import { DELETE_ACCOUNT_CONFIRMATION, isDeleteAccountConfirmationValid } from '../../features/privacy/accountDeletion.js';
import { energyToDisplay, energyToKcal, formatHeight, formatWeight } from '../../features/settings/unitConversions.js';
import { useUnits } from '../../features/settings/useUnits.js';

export function SettingsScreen({ onOpen, onBack }) {
  const groups = [
    { title: 'ACCOUNT', rows: [{ id: 'goals-settings', icon: Goal, title: 'Goals & preferences', desc: 'Nutrition goals and diet choices' }] },
    { title: 'EXPERIENCE', rows: [{ id: 'reminders', icon: Bell, title: 'Reminders', desc: 'Meal and daily activity reminders' }, { id: 'units', icon: SlidersHorizontal, title: 'Units & targets', desc: 'Energy, weight, height, and macro goals' }, { id: 'appearance', icon: Sun, title: 'Appearance & accessibility', desc: 'Theme, text size, and display preferences' }] },
    { title: 'PRIVACY & SUPPORT', rows: [{ id: 'privacy', icon: ShieldCheck, title: 'Privacy & data', desc: 'Review data and privacy choices' }, { id: 'help', icon: CircleHelp, title: 'Help & feedback', desc: 'Get support or share feedback' }, { id: 'logout', icon: LogOut, title: 'Log Out', desc: 'Sign out of your account' }] },
  ];
  return <div className="main-screen settings-screen settings-home-screen"><BackHeader title="Settings" onBack={onBack}/><p className="settings-intro">Make OptiPath work for you.</p>{groups.map((g) => <section className="settings-group" key={g.title}><small>{g.title}</small>{g.rows.map((r) => <button key={r.id} className="settings-row" onClick={() => onOpen(r.id)}><span className="settings-icon"><r.icon size={16}/></span><span><b>{r.title}</b><small>{r.desc}</small></span><ChevronRight size={15}/></button>)}</section>)}<p className="version-note">OPTIPATH · VERSION 1.0</p></div>;
}

export function GoalsSettings({ profile, setProfile, onBack, onSave }) {
  return <div className="main-screen settings-screen"><BackHeader title="Goals & preferences" onBack={onBack}/><p className="settings-intro">Review your nutrition goal and diet choices that fit your lifestyle.</p><section className="settings-card"><b>Nutrition goal</b>{['Weight Loss','Maintain','Muscle Gain'].map((v) => <button key={v} className={`select-row ${profile.goal === v ? 'selected' : ''}`} onClick={() => setProfile({...profile,goal:v})}><span><strong>{v}</strong><small>{v === 'Weight Loss' ? 'Burn fat and slim down' : v === 'Maintain' ? 'Stay on track' : 'Build strength and muscle'}</small></span><i className="radio-dot"/></button>)}</section><section className="settings-card"><b>Diet preferences</b><div className="diet-chips compact-chips">{['Keto','Vegan','Vegetarian','Balanced','Paleo','Mediterranean','Custom'].map((d) => <button key={d} className={profile.diet?.includes(d) ? 'selected' : ''} onClick={() => setProfile({...profile,diet:profile.diet?.includes(d) ? profile.diet.filter((x)=>x!==d) : [...(profile.diet||[]),d]})}>{d}</button>)}</div></section><AllergyPicker value={profile.restrictions || ''} onChange={(restrictions) => setProfile({ ...profile, restrictions })}/><PrimaryButton className="settings-save" onClick={onSave}>Save changes</PrimaryButton></div>;
}

export function RemindersScreen({ prefs, setPrefs, onBack, onSave }) {
  const rows = [{id:'breakfast',title:'Breakfast',desc:'Reminder for your breakfast log'}, {id:'lunch',title:'Lunch',desc:'Reminder for your lunch log'}, {id:'dinner',title:'Dinner',desc:'Reminder for your dinner log'}, {id:'activity',title:'Walking or strength',desc:'Daily activity reminder'}, {id:'movement',title:'Movement break',desc:'Periodic movement reminder'}, {id:'hydration',title:'Water reminder',desc:'Remind me while I am below my daily hydration goal'}, {id:'calorie',title:'Daily calorie alert',desc:'When your logged food exceeds your daily target'}];
  return <div className="main-screen settings-screen"><BackHeader title="Reminders" onBack={onBack}/><p className="settings-intro">Choose which meal and activity reminders you want to keep as preferences.</p><section className="settings-card"><b>Meal reminders</b>{rows.slice(0,3).map((r)=> <div className="toggle-row" key={r.id}><span><b>{r.title}</b><small>{r.desc}</small></span><Toggle label={r.title} checked={!!prefs[r.id]} onChange={(v)=>setPrefs({...prefs,[r.id]:v})}/></div>)}</section><section className="settings-card"><b>Daily activity reminders</b>{rows.slice(3).map((r)=> <div className="toggle-row" key={r.id}><span><b>{r.title}</b><small>{r.desc}</small></span><Toggle label={r.title} checked={!!prefs[r.id]} onChange={(v)=>setPrefs({...prefs,[r.id]:v})}/></div>)}</section><p className="muted-tiny">In-app reminders are saved to your notification center. Push and email delivery are not available in this build.</p><PrimaryButton className="settings-save" onClick={onSave}>Save preferences</PrimaryButton></div>;
}

export function UnitsScreen({ units, goals, onBack, onSave }) {
  const [draftUnits, setDraftUnits] = useState(() => ({ ...units }));
  const [draftGoals, setDraftGoals] = useState(() => ({
    calories: String(Math.round(energyToDisplay(goals.calories, units.energy))),
    protein: String(goals.protein),
    carbs: String(goals.carbs),
    fat: String(goals.fat),
  }));
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const unitRows = [
    { id: 'energy', label: 'Energy', options: [['kcal', 'kcal'], ['kJ', 'kJ']] },
    { id: 'weight', label: 'Weight', options: [['kg', 'kg'], ['lb', 'lb']] },
    { id: 'height', label: 'Height', options: [['cm', 'cm'], ['ft/in', 'ft / in']] },
  ];
  const targetFields = [
    { id: 'calories', label: 'Daily food energy', unit: draftUnits.energy, max: draftUnits.energy === 'kJ' ? 41840 : 10000 },
    { id: 'protein', label: 'Protein', unit: 'g', max: 1000 },
    { id: 'carbs', label: 'Carbs', unit: 'g', max: 2000 },
    { id: 'fat', label: 'Fat', unit: 'g', max: 1000 },
  ];

  function changeUnit(id, value) {
    if (id === 'energy' && value !== draftUnits.energy && draftGoals.calories.trim() !== '' && Number.isInteger(Number(draftGoals.calories))) {
      const currentKcal = energyToKcal(draftGoals.calories, draftUnits.energy);
      setDraftGoals((current) => ({ ...current, calories: String(Math.round(energyToDisplay(currentKcal, value))) }));
    }
    setDraftUnits((current) => ({ ...current, [id]: value }));
    setError('');
  }

  function updateTarget(id, value) {
    setDraftGoals((current) => ({ ...current, [id]: value }));
    setError('');
  }

  async function applyChanges() {
    const rawValues = Object.fromEntries(targetFields.map(({ id }) => [id, draftGoals[id].trim()]));
    const nextGoals = {
      calories: Math.round(energyToKcal(rawValues.calories, draftUnits.energy)),
      protein: Number(rawValues.protein),
      carbs: Number(rawValues.carbs),
      fat: Number(rawValues.fat),
    };
    const goalIds = ['calories', 'protein', 'carbs', 'fat'];
    const rawGoalNumbers = Object.fromEntries(goalIds.map((id) => [id, Number(rawValues[id])]));
    const invalidField = targetFields.find(({ id, max }) => {
      if (rawValues[id] === '') return true;
      const currentDisplayValue = id === 'calories'
        ? String(Math.round(energyToDisplay(goals.calories, draftUnits.energy)))
        : String(goals[id]);
      const inputChanged = rawValues[id] !== currentDisplayValue;
      return inputChanged && (!Number.isInteger(rawGoalNumbers[id]) || rawGoalNumbers[id] < 0 || rawGoalNumbers[id] > max);
    });
    if (invalidField) {
      setError(`${invalidField.label} must be a whole number between 0 and ${invalidField.max} ${invalidField.unit}.`);
      return;
    }

    setBusy(true);
    setError('');
    try {
      await onSave(draftUnits, nextGoals);
    } catch (saveError) {
      setError(saveError.message || 'Unable to apply units and targets. Your changes are still available to retry.');
    } finally {
      setBusy(false);
    }
  }

  return <div className="main-screen settings-screen">
    <BackHeader title="Units & targets" onBack={onBack}/>
    <p className="settings-intro">Set display units and review your nutrition targets.</p>
    <section className="settings-card">
      <b>Units</b>
      {unitRows.map((row) => <div className="unit-row" key={row.id}>
        <span>{row.label}</span>
        <div>{row.options.map(([value, label]) => <button type="button" key={value} className={draftUnits[row.id] === value ? 'selected' : ''} aria-pressed={draftUnits[row.id] === value} disabled={busy} onClick={() => changeUnit(row.id, value)}>{label}</button>)}</div>
      </div>)}
    </section>
    <section className="settings-card">
      <b>Daily food target</b>
      <label className="field"><span>Food energy per day</span><div className="field-control"><input type="number" min="0" max={targetFields[0].max} step="1" value={draftGoals.calories} onChange={(event) => updateTarget('calories', event.target.value)} disabled={busy}/><small>{draftUnits.energy}</small></div></label>
      <p className="muted-tiny">Activity energy is tracked separately and does not increase this food target.</p>
    </section>
    <section className="settings-card">
      <b>Daily macro targets</b>
      <div className="three-inputs">{targetFields.slice(1).map(({ id, label, max }) => <label className="field" key={id}><span>{label}</span><div className="field-control"><input type="number" min="0" max={max} step="1" value={draftGoals[id]} onChange={(event) => updateTarget(id, event.target.value)} disabled={busy}/><small>g</small></div></label>)}</div>
    </section>
    {error && <p className="food-search-message" role="alert">{error}</p>}
    <div className="edit-actions">
      <button type="button" onClick={onBack} disabled={busy}>Cancel</button>
      <PrimaryButton onClick={applyChanges} disabled={busy}>{busy ? 'Applying…' : 'Apply Changes'}</PrimaryButton>
    </div>
  </div>;
}

export function AppearanceScreen({ appearance, setAppearance, onBack, onSave }) {
  return <div className="main-screen settings-screen"><BackHeader title="Appearance & accessibility" onBack={onBack}/><p className="settings-intro">Choose how text and controls appear in OptiPath.</p><section className="settings-card"><b>Appearance</b><div className="choice-segment">{['Light','Dark'].map((v)=> <button type="button" key={v} className={appearance.theme===v ? 'selected' : ''} aria-pressed={appearance.theme===v} onClick={()=>setAppearance({...appearance,theme:v})}>{v}</button>)}</div><small className="muted-tiny">Current appearance: {appearance.theme === 'Dark' ? 'Dark' : 'Light'}</small></section><section className="settings-card"><b>Text size</b><div className="choice-segment">{['Default','Large','Larger'].map((v)=> <button key={v} className={appearance.text===v ? 'selected' : ''} onClick={()=>setAppearance({...appearance,text:v})}>{v}</button>)}</div><div className="text-preview">Your daily nutrition<br/>Review meals and activities at a comfortable reading size.</div></section><section className="settings-card"><b>Accessibility preferences</b><div className="toggle-row"><span><b>High contrast</b><small>Stronger text and control borders</small></span><Toggle label="High contrast" checked={appearance.contrast} onChange={(v)=>setAppearance({...appearance,contrast:v})}/></div><div className="toggle-row"><span><b>Reduced motion</b><small>Prefer fewer motion effects</small></span><Toggle label="Reduced motion" checked={appearance.reduced} onChange={(v)=>setAppearance({...appearance,reduced:v})}/></div></section><div className="edit-actions"><button onClick={onBack}>Cancel</button><PrimaryButton onClick={onSave}>Save preferences</PrimaryButton></div></div>;
}

function DeleteAccountDialog({ onClose, onConfirm }) {
  const [currentPassword, setCurrentPassword] = useState('');
  const [confirmationText, setConfirmationText] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const passwordRef = useRef(null);
  const dialogRef = useRef(null);
  const busyRef = useRef(busy);
  busyRef.current = busy;
  const canSubmit = currentPassword.length > 0
    && isDeleteAccountConfirmationValid(confirmationText)
    && !busy;

  useEffect(() => {
    passwordRef.current?.focus();
    const handleKeyDown = (event) => {
      if (event.key === 'Escape' && !busyRef.current) {
        onClose();
        return;
      }
      if (event.key !== 'Tab') return;
      const focusable = dialogRef.current?.querySelectorAll('input:not(:disabled), button:not(:disabled)');
      if (!focusable?.length) return;
      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    };
    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, [onClose]);

  async function submit(event) {
    event.preventDefault();
    setError('');
    if (!currentPassword) {
      setError('Enter your current password to verify account ownership.');
      return;
    }
    if (!isDeleteAccountConfirmationValid(confirmationText)) {
      setError(`Type ${DELETE_ACCOUNT_CONFIRMATION} exactly to continue.`);
      return;
    }

    setBusy(true);
    try {
      await onConfirm({ currentPassword, confirmationText: DELETE_ACCOUNT_CONFIRMATION });
    } catch (submitError) {
      setError(submitError?.message || 'Unable to delete your account. Please try again.');
      setBusy(false);
    }
  }

  return (
    <div className="account-delete-overlay" onMouseDown={(event) => {
      if (event.target === event.currentTarget && !busy) onClose();
    }}>
      <section ref={dialogRef} className="account-delete-dialog" role="dialog" aria-modal="true" aria-labelledby="delete-account-title" aria-describedby="delete-account-description">
        <div className="account-delete-icon"><Trash2 size={21} aria-hidden="true"/></div>
        <h2 id="delete-account-title">Delete your OptiPath account?</h2>
        <p id="delete-account-description">This permanently deletes your account and its personal records from the active OptiPath database, including your profile, meals, scans, nutrition targets, workouts, progress, notifications, and preferences. This action cannot be undone.</p>
        <p className="account-delete-backup-note">Download your data first if you want to keep a copy. Database backups and third-party service logs may remain until their normal retention periods expire.</p>
        <form onSubmit={submit}>
          <label className="account-delete-field">
            <span>Current password</span>
            <input ref={passwordRef} type="password" autoComplete="current-password" value={currentPassword} onChange={(event) => setCurrentPassword(event.target.value)} placeholder="Enter your current password" required disabled={busy}/>
          </label>
          <label className="account-delete-field">
            <span>Type <strong>{DELETE_ACCOUNT_CONFIRMATION}</strong> to confirm</span>
            <input type="text" autoComplete="off" spellCheck="false" value={confirmationText} onChange={(event) => setConfirmationText(event.target.value)} placeholder={DELETE_ACCOUNT_CONFIRMATION} required disabled={busy}/>
          </label>
          {error && <p className="account-delete-error" role="alert">{error}</p>}
          <div className="account-delete-actions">
            <button type="button" className="account-delete-cancel" onClick={onClose} disabled={busy}>Keep my account</button>
            <button type="submit" className="account-delete-confirm" disabled={!canSubmit}>{busy ? 'Deleting…' : 'Delete permanently'}</button>
          </div>
        </form>
      </section>
    </div>
  );
}

export function PrivacyScreen({ profile, privacy, onBack, onExport, onDeleteAccount, onSave }) {
  const units = useUnits();
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);
  const deleteTriggerRef = useRef(null);
  const [draftPrivacy, setDraftPrivacy] = useState(() => ({ showEmailOnProfile: true, includeMetricsInExport: false, ...privacy }));

  function closeDeleteDialog() {
    setDeleteDialogOpen(false);
    window.requestAnimationFrame(() => deleteTriggerRef.current?.focus());
  }

  function updatePrivacy(field, value) {
    setDraftPrivacy((current) => ({ ...current, [field]: value }));
  }

  const profileDetails = [
    profile?.name,
    profile?.email,
    profile?.age ? `${profile.age} years` : null,
    profile?.height ? formatHeight(profile.height, units.height) : null,
    profile?.weight ? formatWeight(profile.weight, units.weight) : null,
    profile?.bmi ? `BMI ${profile.bmi}` : null,
  ].filter(Boolean).join(' · ');

  return (
    <div className="main-screen settings-screen privacy-data-screen">
      <BackHeader title="Privacy & data" onBack={onBack}/>
      <p className="settings-intro">Review the information OptiPath stores and manage your privacy choices.</p>
      <section className="settings-card">
        <b>Your information</b>
        <div className="privacy-row"><span><strong>Profile</strong><small>{profileDetails || 'Personal details and metrics'}</small></span></div>
        <div className="privacy-row"><span><strong>Nutrition</strong><small>Food logs, diet choices and daily targets</small></span></div>
        <div className="privacy-row"><span><strong>Daily activity</strong><small>Workouts, steps, movement breaks, hydration and sleep</small></span></div>
      </section>
      <section className="settings-card">
        <b>Privacy choices</b>
        <div className="toggle-row">
          <span><b>Show email on Profile</b><small>Display your email in the profile summary</small></span>
          <Toggle label="Show email on Profile" checked={!!draftPrivacy.showEmailOnProfile} onChange={(value) => updatePrivacy('showEmailOnProfile', value)}/>
        </div>
        <div className="toggle-row">
          <span><b>Include metrics in data export</b><small>Weight, height, BMI, and activity level</small></span>
          <Toggle label="Include metrics in data export" checked={!!draftPrivacy.includeMetricsInExport} onChange={(value) => updatePrivacy('includeMetricsInExport', value)}/>
        </div>
      </section>
      <section className="settings-card">
        <b>Data management</b>
        <button type="button" className="privacy-row" onClick={() => onExport(draftPrivacy)}>
          <span><strong>Export my data</strong><small>Download a JSON copy of your account, nutrition, and activity records</small></span>
          <ChevronRight size={14}/>
        </button>
        <button ref={deleteTriggerRef} type="button" className="privacy-row account-delete-row" onClick={() => setDeleteDialogOpen(true)}>
          <span><strong>Delete my account</strong><small>Permanently delete your account and its personal records. This cannot be undone.</small></span>
          <Trash2 size={16} aria-hidden="true"/>
        </button>
      </section>
      <div className="edit-actions"><button onClick={onBack}>Cancel</button><PrimaryButton onClick={() => onSave(draftPrivacy)}>Save preferences</PrimaryButton></div>
      {deleteDialogOpen && <DeleteAccountDialog onClose={closeDeleteDialog} onConfirm={onDeleteAccount}/>}
    </div>
  );
}

export function HelpScreen({ onBack, onSubmitFeedback }) {
  const [topic,setTopic]=useState('General feedback'); const [message,setMessage]=useState(''); const [busy,setBusy]=useState(false); const [error,setError]=useState('');
  async function submitFeedback() { if (!message.trim()) { setError('Please enter your feedback first.'); return; } setBusy(true); setError(''); try { await onSubmitFeedback({ topic, message: message.trim() }); setMessage(''); } catch (e) { setError(e.message || 'Unable to send feedback.'); } finally { setBusy(false); } }
  return <div className="main-screen settings-screen"><BackHeader title="Help & feedback" onBack={onBack}/><p className="settings-intro">Find a quick answer or share your thoughts.</p><section className="settings-card"><b>Help topics</b><details open><summary>Logging & scanning food <ChevronRight size={14}/></summary><p>Add food manually or review scanned foods.</p></details><details><summary>How do calorie targets work? <ChevronRight size={14}/></summary><p>Your daily food target is tracked separately from activity calories.</p></details><details><summary>Daily activities <ChevronRight size={14}/></summary><p>Track movement, hydration and sleep.</p></details></section><section className="settings-card"><b>Share feedback</b><label className="field"><span>Topic</span><select value={topic} onChange={(e)=>setTopic(e.target.value)}><option>General feedback</option><option>Food logging</option><option>Nutrition estimates</option><option>Accessibility</option><option>Privacy concern</option></select></label><label className="field"><span>Message</span><textarea value={message} onChange={(e)=>setMessage(e.target.value)} placeholder="What would you like to share?"/></label></section>{error && <p className="inline-note" role="alert">{error}</p>}<PrimaryButton className="settings-save" disabled={busy} onClick={submitFeedback}>{busy ? 'Sending…' : 'Send feedback'}</PrimaryButton><p className="version-note">OPTIPATH · VERSION 1.0</p></div>;
}

export function LogoutScreen({ profile, onStay, onLogout }) {
  return <div className="main-screen settings-screen logout-screen"><BackHeader title="Log out" onBack={onStay}/><section className="profile-identity logout-identity"><Avatar name={profile.name}/><div><b>{profile.name}</b><small>{profile.email}</small></div></section><section className="settings-card logout-card"><b>Leave this account?</b><span className="logout-illustration"><LogOut size={22}/></span><p>Are you sure you want to log out of {profile.name}'s account?</p><small>You can stay signed in to continue using OptiPath with this account.</small></section><div className="logout-actions"><PrimaryButton onClick={onLogout}>Log out</PrimaryButton><button className="secondary-full" onClick={onStay}>Stay signed in</button></div></div>;
}
