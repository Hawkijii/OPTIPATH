import { useEffect, useRef, useState } from 'react';
import { number } from '../../utils/formatters';
import { Avatar, BackHeader, PrimaryButton, AllergyPicker } from '../../components/ui/index.jsx';
import { Bell, ChevronRight, Settings, ShieldCheck } from 'lucide-react';
import { api } from '../../services/api/optipathApi';
import { formatEnergy, formatHeight, formatWeight, heightToCm, heightToInput, weightToInput, weightToKg } from '../../features/settings/unitConversions.js';
import { useUnits } from '../../features/settings/useUnits.js';

const PROFILE_PHOTO_MAX_BYTES = 5 * 1024 * 1024;
const PROFILE_PHOTO_TYPES = {
  jpg: 'image/jpeg',
  jpeg: 'image/jpeg',
  png: 'image/png',
  webp: 'image/webp',
};

function useProfilePhoto(onError) {
  const [photoUrl, setPhotoUrl] = useState('');
  useEffect(() => {
    let active = true;
    let objectUrl = '';
    api.profile.photo().then((photo) => {
      if (!active) return;
      objectUrl = URL.createObjectURL(photo);
      setPhotoUrl(objectUrl);
    }).catch((error) => {
      if (active && error.status !== 404) onError(error.message || 'Unable to load your profile picture.');
    });
    return () => {
      active = false;
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, [onError]);
  return photoUrl;
}

function ProfileAvatar({ name, onError }) {
  const photoUrl = useProfilePhoto(onError);
  return <Avatar large name={name} photo={photoUrl}/>;
}

export function ProfileScreen({ profile, goals, privacy, progressData, onNavigate, onSettings, onAlerts, onPhotoError }) {
  const units = useUnits();
  const weights = Array.isArray(progressData?.weightTrend) ? progressData.weightTrend : [];
  const firstWeight = weights[0]?.weightKg;
  const latestWeight = weights[weights.length - 1]?.weightKg;
  const weightChange = weights.length > 1 && Number.isFinite(Number(firstWeight)) && Number.isFinite(Number(latestWeight))
    ? Number(latestWeight) - Number(firstWeight)
    : null;
  const daysLogged = Array.isArray(progressData?.calorieAdherence) ? progressData.calorieAdherence.length : 0;

  const row = (label, value) => <div className="detail-row"><dt>{label}</dt><dd>{value}</dd></div>;
  return <div className="main-screen profile-screen">
    <header className="profile-screen-header"><h1>Profile</h1></header>
    <section className="profile-hero">
      <ProfileAvatar name={profile.name} onError={onPhotoError}/>
      <b>{profile.name || 'Your profile'}</b>
      {privacy?.showEmailOnProfile !== false && <small>{profile.email}</small>}
      <button type="button" className="profile-edit-wide" onClick={() => onNavigate('edit-profile')}>Edit Profile</button>
    </section>
    <div className="profile-stats"><div><strong>{profile.age || '—'}</strong><small>Age · years</small></div><div><strong>{profile.height ? formatHeight(profile.height, units.height) : '—'}</strong><small>Height</small></div><div><strong>{profile.weight ? formatWeight(profile.weight, units.weight) : '—'}</strong><small>Weight</small></div></div>
    <section className="profile-card personal-details-card"><h3>Personal details</h3><dl>{row('Name', profile.name || 'Not set')}{row('Sex', profile.sex || 'Not set')}{row('Activity level', profile.activity || 'Not set')}</dl><small className="profile-disclaimer">BMI {profile.bmi || '—'} · Estimate, not diagnostic</small></section>
    <section className="profile-card nutrition-preferences-card"><div className="profile-section-heading"><h3>Nutrition &amp; preferences</h3><button type="button" onClick={() => onNavigate('goals-settings')}>Edit</button></div>
      <dl>{row('Nutrition goal', profile.goal || 'No goal selected')}{row('Food target', goals.calories > 0 ? `${formatEnergy(goals.calories, units.energy)} / day` : 'Not set')}{row('Protein', goals.protein > 0 ? `${number(goals.protein)} g` : 'Not set')}{row('Carbs', goals.carbs > 0 ? `${number(goals.carbs)} g` : 'Not set')}{row('Fat', goals.fat > 0 ? `${number(goals.fat)} g` : 'Not set')}{row('Diet', profile.diet?.length ? profile.diet.join(', ') : 'No preference')}{row('Allergies & restrictions', profile.restrictions || 'None reported')}</dl>
      <small className="profile-disclaimer">Activity calories are tracked separately.</small></section>
    <section className="profile-card progress-summary-card"><h3>Your progress</h3>
      <div className="profile-progress-metrics"><div><small>Streak</small><b>{Number(progressData?.streakDays || 0)} days</b></div><div><small>Days logged</small><b>{daysLogged} days</b></div><div><small>Weight change</small><b>{weightChange === null ? '—' : `${weightChange > 0 ? '+' : ''}${formatWeight(Math.abs(weightChange), units.weight)}`}</b></div></div>
      <button type="button" className="profile-section-link" onClick={() => onNavigate('progress')}>View progress <ChevronRight size={14}/></button></section>
    <button className="profile-action" onClick={() => onNavigate('privacy')}><ShieldCheck size={15}/> Privacy &amp; data <ChevronRight size={16}/></button>
    <button className="profile-action" onClick={onAlerts}><Bell size={15}/> Notifications <ChevronRight size={16}/></button>
    <button className="profile-action" onClick={onSettings}><Settings size={15}/> Settings <ChevronRight size={16}/></button>
  </div>;
}

export function EditProfileScreen({ profile, onBack, onSave, onRequestEmailChange, onVerifyEmailChange, onPhotoError }) {
  const units = useUnits();
  const [draft, setDraft] = useState(profile);
  const initialHeightInput = useRef(heightToInput(profile.height, units.height));
  const initialWeightInput = useRef(weightToInput(profile.weight, units.weight));
  const [heightInput, setHeightInput] = useState(initialHeightInput.current);
  const [weightInput, setWeightInput] = useState(initialWeightInput.current);
  const [metricError, setMetricError] = useState('');
  const [photoFile, setPhotoFile] = useState(null);
  const [photoPreview, setPhotoPreview] = useState('');
  const [removePhoto, setRemovePhoto] = useState(false);
  const [emailVerificationRequested, setEmailVerificationRequested] = useState(false);
  const [verificationCode, setVerificationCode] = useState('');
  const [busy, setBusy] = useState(false);
  const photoInputRef = useRef(null);
  const photoPreviewRef = useRef('');
  const savedPhoto = useProfilePhoto(onPhotoError);

  const update = (field, value) => setDraft((current) => ({ ...current, [field]: value }));

  useEffect(() => () => {
    if (photoPreviewRef.current) URL.revokeObjectURL(photoPreviewRef.current);
  }, []);

  function selectPhoto(event) {
    const file = event.target.files?.[0];
    if (!file) return;
    const extension = file.name.split('.').pop()?.toLowerCase();
    const expectedType = PROFILE_PHOTO_TYPES[extension];
    if (!expectedType || (file.type && file.type.toLowerCase() !== expectedType)) {
      onPhotoError('Choose a JPG, JPEG, PNG, or WebP image.');
    } else if (file.size === 0 || file.size > PROFILE_PHOTO_MAX_BYTES) {
      onPhotoError(file.size > PROFILE_PHOTO_MAX_BYTES ? 'The profile picture must be 5 MB or smaller.' : 'This image appears to be empty. Choose another photo.');
    } else {
      if (photoPreviewRef.current) URL.revokeObjectURL(photoPreviewRef.current);
      const preview = URL.createObjectURL(file);
      photoPreviewRef.current = preview;
      setPhotoPreview(preview);
      setPhotoFile(file);
      setRemovePhoto(false);
    }
    event.target.value = '';
  }

  function clearPhoto() {
    if (photoPreviewRef.current) URL.revokeObjectURL(photoPreviewRef.current);
    photoPreviewRef.current = '';
    setPhotoPreview('');
    setPhotoFile(null);
    setRemovePhoto(Boolean(savedPhoto));
  }

  async function save() {
    const heightCm = heightInput === initialHeightInput.current ? profile.height : heightInput === '' ? '' : heightToCm(heightInput, units.height);
    const weightKg = weightInput === initialWeightInput.current ? profile.weight : weightInput.trim() === '' ? '' : weightToKg(Number(weightInput), units.weight);
    const heightCmNumber = Number(heightCm);
    if (heightInput !== '' && (!Number.isFinite(heightCmNumber) || heightCmNumber < 30 || heightCmNumber > 280)) {
      setMetricError(units.height === 'ft/in' ? 'Enter a valid height, such as 5 ft 8 in.' : 'Enter a height between 30 and 280 cm.');
      return;
    }
    const weightKgNumber = Number(weightKg);
    if (weightInput.trim() !== '' && (!Number.isFinite(weightKgNumber) || weightKgNumber <= 0 || weightKgNumber > 500)) {
      setMetricError(`Enter a weight greater than 0 and no more than ${units.weight === 'lb' ? '1,102 lb' : '500 kg'}.`);
      return;
    }
    setMetricError('');
    setBusy(true);
    try {
      const changedEmail = draft.email.trim().toLowerCase() !== String(profile.email || '').trim().toLowerCase();
      if (changedEmail && !emailVerificationRequested) {
        if (await onRequestEmailChange(draft.email)) setEmailVerificationRequested(true);
        return;
      }
      if (emailVerificationRequested && !(await onVerifyEmailChange(draft.email, verificationCode))) return;
      if (await onSave({ ...draft, height: heightCm, weight: weightKg }, { photoFile, removePhoto })) {
        if (photoPreviewRef.current) URL.revokeObjectURL(photoPreviewRef.current);
        photoPreviewRef.current = '';
        setPhotoPreview('');
      }
    } finally {
      setBusy(false);
    }
  }

  async function resendCode() {
    setBusy(true);
    try {
      if (await onRequestEmailChange(draft.email)) setVerificationCode('');
    } finally {
      setBusy(false);
    }
  }

  return <form className="main-screen profile-edit-screen" onSubmit={(event) => { event.preventDefault(); save(); }}>
    <BackHeader title="Edit profile" onBack={onBack}/>
    <section className="edit-identity">
      <Avatar name={draft.name} photo={photoPreview || (removePhoto ? '' : savedPhoto)}/>
      <div><b>Profile picture</b><small>Choose a JPG, JPEG, PNG or WebP image, up to 5 MB.</small></div>
      <div className="edit-photo-actions">
        <button type="button" onClick={() => photoInputRef.current?.click()} disabled={busy}>{photoPreview || (!removePhoto && savedPhoto) ? 'Change Photo' : 'Add Photo'}</button>
        {(photoPreview || (!removePhoto && savedPhoto)) && <button type="button" className="edit-photo-remove" onClick={clearPhoto} disabled={busy}>Remove</button>}
      </div>
      <input ref={photoInputRef} type="file" accept=".jpg,.jpeg,.png,.webp,image/jpeg,image/png,image/webp" onChange={selectPhoto} hidden/>
    </section>
    <h2 className="edit-section-title">Personal details</h2>
    <label className="field"><span>Full name</span><div className="field-control"><input value={draft.name || ''} onChange={(e) => update('name', e.target.value)} autoComplete="name" maxLength={120} required disabled={emailVerificationRequested}/></div></label>
    <label className="field"><span>Email</span><div className="field-control"><input type="email" value={draft.email || ''} onChange={(e) => update('email', e.target.value)} autoComplete="email" maxLength={255} required readOnly={emailVerificationRequested}/></div><small className="field-hint">{emailVerificationRequested ? 'Enter the verification code sent to your new email address.' : 'A new email address must be verified before it becomes your sign-in email.'}</small></label>
    {emailVerificationRequested && <>
      <label className="field"><span>Email verification code</span><div className="field-control"><input inputMode="numeric" autoComplete="one-time-code" maxLength={6} value={verificationCode} onChange={(event) => setVerificationCode(event.target.value.replace(/\D/g, '').slice(0, 6))} aria-label="Email verification code" required disabled={busy}/></div></label>
      <button type="button" className="email-verification-resend" onClick={resendCode} disabled={busy}>Resend code</button>
    </>}
    <div className="three-inputs">
      <label className="field"><span>Age · years</span><div className="field-control"><input type="number" min="13" max="120" value={draft.age ?? ''} onChange={(e) => update('age', e.target.value)}/></div></label>
      <label className="field"><span>Height · {units.height === 'ft/in' ? 'ft / in' : 'cm'}</span><div className="field-control"><input type={units.height === 'ft/in' ? 'text' : 'number'} inputMode={units.height === 'ft/in' ? 'text' : 'decimal'} min={units.height === 'ft/in' ? undefined : '30'} max={units.height === 'ft/in' ? undefined : '280'} step={units.height === 'ft/in' ? undefined : '0.1'} placeholder={units.height === 'ft/in' ? '5 ft 8 in' : ''} value={heightInput} onChange={(e) => setHeightInput(e.target.value)}/></div></label>
      <label className="field"><span>Weight · {units.weight === 'lb' ? 'lb' : 'kg'}</span><div className="field-control"><input type="number" min="0.1" max={units.weight === 'lb' ? '1102' : '500'} step="0.1" value={weightInput} onChange={(e) => setWeightInput(e.target.value)}/></div></label>
    </div>
    {metricError && <p className="food-search-message" role="alert">{metricError}</p>}
    <label className="field"><span>Sex</span><select value={draft.sex || 'Other'} onChange={(e) => update('sex', e.target.value)}><option value="Male">Male</option><option value="Female">Female</option><option value="Other">Other / Prefer not to say</option></select></label>
    <label className="field"><span>Activity level</span><select value={draft.activity || 'Moderate'} onChange={(e) => update('activity', e.target.value)}><option value="Sedentary">Sedentary</option><option value="Light">Light</option><option value="Moderate">Moderate</option><option value="Very active">Very active</option></select></label>
    <h2 className="edit-section-title">Nutrition &amp; preferences</h2>
    <label className="field"><span>Nutrition goal</span><select value={draft.goal || 'Maintain'} onChange={(e) => update('goal', e.target.value)}><option value="Weight Loss">Lose Weight</option><option value="Maintain">Maintain Weight</option><option value="Muscle Gain">Gain Muscle</option></select></label>
    <AllergyPicker value={draft.restrictions || ''} onChange={(restrictions) => update('restrictions', restrictions)}/>
    <div className="edit-actions stacked"><PrimaryButton type="submit" disabled={busy}>{busy && <span className="profile-save-spinner" aria-hidden="true"/>}{busy ? 'Saving...' : emailVerificationRequested ? 'Verify email and save' : 'Save Changes'}</PrimaryButton><button type="button" onClick={onBack} disabled={busy}>Cancel</button></div>
  </form>;
}
