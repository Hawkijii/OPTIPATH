import { useEffect, useRef, useState } from 'react';
import { number } from '../../utils/formatters';
import { sumNutrition } from '../../features/nutrition/mealCalculations';
import { prepareScanFile } from '../../utils/imageUpload.js';
import { AllergenNotice } from '../../features/allergies/AllergenNotice.jsx';
import { BackHeader, PrimaryButton } from '../../components/ui/index.jsx';
import { formatEnergy } from '../../features/settings/unitConversions.js';
import { useUnits } from '../../features/settings/useUnits.js';
import { ArrowLeft, Camera, Check, Minus, Plus, ScanLine, Sparkles, Sun, Upload, TriangleAlert } from 'lucide-react';

export function ScannerScreen({ imageUrl, onFile, onAnalyze, onManual }) {
  const [aiConsent, setAiConsent] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [preparing, setPreparing] = useState(false);
  const uploadRef = useRef(null);
  const cameraRef = useRef(null);

  async function choose(event, source) {
    const file = event.target.files?.[0];
    event.target.value = '';
    setError(''); setNotice('');
    if (!file) return;
    setPreparing(true);
    const result = await prepareScanFile(file);
    setPreparing(false);
    if (result.error) { setError(result.error); return; }
    if (result.notice) setNotice(result.notice);
    setAiConsent(false);
    onFile(result.file, source);
  }

  return <div className="main-screen scanner-screen">
    <div className="screen-title-row"><button type="button" className="back-button" onClick={() => onManual('home')} aria-label="Back to Home"><ArrowLeft size={18}/></button><h1>Scan Your Meal</h1><span/></div>
    <div className={`scanner-frame ${imageUrl ? 'has-image' : ''}`}>{imageUrl ? <img src={imageUrl} alt="Your selected meal photo"/> : <div className="scanner-placeholder"><span aria-hidden="true"><Camera size={22}/></span><p>Position your food within the frame for instant tracking.</p></div>}</div>
    <h2 className="scan-instruction">{imageUrl ? 'Photo selected' : 'Take a photo or upload an image'}</h2>
    {error && <p className="inline-note" role="alert">{error}</p>}
    {notice && <p className="inline-note" role="status">{notice}</p>}
    {preparing && <p className="scan-status" role="status">Preparing your photo…</p>}
    <button type="button" className="outline-upload" onClick={() => uploadRef.current?.click()} disabled={preparing}><Upload size={16} aria-hidden="true"/> {imageUrl ? 'Choose a different image' : 'Upload Image'}</button>
    <input ref={uploadRef} className="hidden-file" type="file" accept="image/jpeg,image/png,image/webp" tabIndex={-1} aria-hidden="true" onChange={(e) => choose(e, 'Upload')}/>
    <button type="button" className="solid-scan" onClick={() => cameraRef.current?.click()} disabled={preparing}><Camera size={16} aria-hidden="true"/> Open Camera</button>
    <input ref={cameraRef} className="hidden-file" type="file" accept="image/jpeg,image/png,image/webp" capture="environment" tabIndex={-1} aria-hidden="true" onChange={(e) => choose(e, 'Camera')}/>
    {imageUrl && <div className="scan-privacy-notice"><label><input type="checkbox" checked={aiConsent} onChange={(e) => setAiConsent(e.target.checked)}/> <span>I understand this food photo will be sent to an external AI service for analysis.</span></label><p>Upload food only; avoid faces, IDs, or personal documents. Nutrition and portion values are estimates and must be reviewed before saving.</p></div>}
    {!imageUrl && <p className="scan-disclaimer">JPG, PNG or WebP up to 8 MB. Nutrition values are estimates. Review results before saving.</p>}
    {imageUrl && <div className="scan-action-row"><PrimaryButton disabled={!aiConsent || preparing} onClick={() => onAnalyze(aiConsent)}><Sparkles size={16} aria-hidden="true"/> Analyze Meal</PrimaryButton></div>}
    {!imageUrl && <button type="button" className="manual-link" onClick={() => onManual('manual')}>Enter food manually instead</button>}
  </div>;
}

export function ScanningScreen({ imageUrl, onCancel }) {
  const [seconds, setSeconds] = useState(0);
  useEffect(() => { const started = Date.now(); const timer = setInterval(() => setSeconds(Math.floor((Date.now() - started) / 1000)), 1000); return () => clearInterval(timer); }, []);
  return <div className="scanning-screen" role="status" aria-live="polite" aria-busy="true">
    <div className="scan-blur-bg" style={imageUrl ? { backgroundImage: `url(${imageUrl})` } : undefined}/>
    <div className="scanning-modal"><span className="scan-spinner" aria-hidden="true"><ScanLine size={22}/></span><b>Analyzing your meal…</b>
      <p>Waiting for the AI service. Large photos can take up to about a minute.</p>
      <p className="scan-elapsed">{seconds}s elapsed</p><div className="loading-dots" aria-hidden="true"><i/><i/><i/></div>
      {onCancel && <button type="button" className="scan-cancel" onClick={onCancel}>Cancel</button>}</div>
  </div>;
}

export function ScanErrorScreen({ message, imageUrl, onBack, onRetry, onChoose, onManual }) {
  return <div className="main-screen scan-error-screen"><BackHeader title="Scan Your Meal" onBack={onBack}/>
    <section className="scan-error-card" role="alert"><span className="scan-error-icon" aria-hidden="true"><TriangleAlert size={22}/></span><h2>Unable to analyze meal</h2>
      <p>{message || "We couldn't identify the foods clearly in this photo. Try another photo, or add your meal manually."}</p>
      {imageUrl && <img className="scan-error-photo" src={imageUrl} alt="The photo you selected"/>}</section>
    <section className="scan-tips"><h3>For a clearer scan</h3>
      <div><span aria-hidden="true"><Sun size={16}/></span><p><strong>Use better lighting</strong>Move to a well-lit spot and avoid shadows across your food.</p></div>
      <div><span aria-hidden="true"><ScanLine size={16}/></span><p><strong>Reframe your meal</strong>Keep the whole plate in view and hold the camera steady.</p></div></section>
    {imageUrl && <PrimaryButton onClick={onRetry}><Camera size={16} aria-hidden="true"/> Retry Scan</PrimaryButton>}
    <button type="button" className="secondary-full" onClick={onChoose}>{imageUrl ? 'Choose a different photo' : 'Back to scanner'}</button>
    <button type="button" className="secondary-full enter-manually" onClick={onManual}>Enter Manually</button>
    <p className="muted-tiny center">No meal has been added to your diary.</p>
  </div>;
}

export function ReviewScreen({ items, setItems, imageUrl, allergies = '', busy = false, onCancel, onSave }) {
  const units = useUnits();
  const totals = sumNutrition(items);
  const title = items.map((f) => f.name).filter(Boolean).join(', ') || 'Scanned meal';
  function update(reviewId, diff) { setItems((current) => current.flatMap((food) => { if (food.reviewId !== reviewId) return [food]; const next = food.servings + diff; if (next <= 0) return []; const servings = Math.min(5, next); return [{ ...food, servings, calories: Math.round(food.baseCalories * servings), protein: Math.round(food.baseProtein * servings), carbs: Math.round(food.baseCarbs * servings), fat: Math.round(food.baseFat * servings) }]; })); }
  function remove(reviewId) { setItems((current) => current.filter((food) => food.reviewId !== reviewId)); }
  return <div className="main-screen review-screen"><BackHeader title="Meal results" onBack={onCancel}/>
    {imageUrl && <div className="result-photo"><img src={imageUrl} alt="The meal you scanned"/><span className="result-chip"><Check size={13} aria-hidden="true"/> Analysis complete</span></div>}
    <div className="result-title"><h2>{title}</h2><p>{items.length} detected {items.length === 1 ? 'food' : 'foods'} · review before saving</p></div>
    <AllergenNotice foods={items.map((f) => f.name)} allergies={allergies}/>
    <section className="result-nutrition" aria-label="Estimated nutrition"><div className="result-total"><span><small>Estimated nutrition</small><b>Total energy</b></span><strong>{formatEnergy(totals.calories, units.energy)}</strong></div>
      <div className="result-macros"><span><strong>{number(totals.protein)} g</strong><small><i className="blue"/>Protein</small></span><span><strong>{number(totals.carbs)} g</strong><small><i className="orange"/>Carbs</small></span><span><strong>{number(totals.fat)} g</strong><small><i className="red"/>Fats</small></span></div></section>
    <p className="result-note">AI estimates may vary. Review the food and portions before adding to your diary.</p>
    <h3 className="small-label">Review &amp; adjust portions</h3>
    {items.map((f) => <div className="detected-food" key={f.reviewId}><div><b>{f.name}</b><small>{f.serving} · {f.category} · {formatEnergy(f.calories, units.energy)}</small><small className="nutrition-source">{f.source}</small></div><div className="detected-food-actions"><div className="serving-controls"><button type="button" onClick={() => update(f.reviewId, -0.5)} aria-label={`Decrease portion of ${f.name}`}><Minus size={14}/></button><span aria-label={`${f.servings} servings`}>{f.servings}x</span><button type="button" onClick={() => update(f.reviewId, 0.5)} aria-label={`Increase portion of ${f.name}`}><Plus size={14}/></button></div><button type="button" className="remove-detected-food" onClick={() => remove(f.reviewId)} aria-label={`Remove ${f.name}`} title={`Remove ${f.name}`}>×</button></div></div>)}
    <div className="review-actions"><button type="button" onClick={onCancel} disabled={busy}>Cancel</button><PrimaryButton onClick={() => onSave(totals)} disabled={!items.length || busy}><Check size={16} aria-hidden="true"/> {busy ? 'Saving…' : 'Add to Diary'}</PrimaryButton></div>
  </div>;
}
