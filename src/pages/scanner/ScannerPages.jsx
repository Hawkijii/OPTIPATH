import { useState } from 'react';
import { number } from '../../utils/formatters';
import { sumNutrition } from '../../features/nutrition/mealCalculations';
import { BackHeader, PrimaryButton } from '../../components/ui/index.jsx';
import { Activity, Apple, ArrowLeft, ArrowRight, Bell, CalendarDays, Camera, Check, CheckCircle2, ChevronDown, ChevronLeft, ChevronRight, CircleHelp, Clock3, Download, Dumbbell, Edit2, Eye, EyeOff, Flame, Footprints, GlassWater, Goal, Heart, Home, Leaf, Lock, LogOut, Mail, Moon, MoreHorizontal, Plus, Search, Settings, ShieldCheck, SlidersHorizontal, Sparkles, Sun, Target, TrendingUp, Upload, User, Utensils, X, Trash2, ScanLine, BarChart3, Droplet, Coffee, CakeSlice, Mic, Minus, CalendarCheck, FileText, BellRing, CircleUserRound } from 'lucide-react';

export function ScannerScreen({ imageUrl, onFile, onAnalyze, onManual }) {
  const [aiConsent, setAiConsent] = useState(false);
  return <div className="main-screen scanner-screen"><div className="screen-title-row"><button className="back-button" onClick={() => onManual('home')}><ArrowLeft size={18}/></button><h1>Scan Your Meal</h1><span/></div>
    <div className={`scanner-frame ${imageUrl ? 'has-image' : ''}`}>{imageUrl ? <img src={imageUrl} alt="Selected meal"/> : <div className="scanner-placeholder"><span><Camera size={22}/></span><p>Position your food within the frame for instant tracking.</p></div>}</div>
    <h3 className="scan-instruction">Take a photo or upload an image</h3><label className="outline-upload"><Upload size={15}/> Upload Image<input type="file" accept="image/jpeg,image/png,image/webp" onChange={(e) => onFile(e.target.files?.[0], 'Upload')}/></label>
    <button className="solid-scan" onClick={() => document.getElementById('camera-upload')?.click()}><Camera size={15}/> Open Camera</button>
    <input id="camera-upload" className="hidden-file" type="file" accept="image/jpeg,image/png,image/webp" capture="environment" onChange={(e) => onFile(e.target.files?.[0], 'Camera')}/>
    {imageUrl && <div className="scan-privacy-notice"><label><input type="checkbox" checked={aiConsent} onChange={(e) => setAiConsent(e.target.checked)}/> I understand this food photo will be sent to an external AI service for analysis.</label><p>Your photo is processed by an external AI service. Upload food only; avoid faces, IDs, or personal documents. Nutrition and portion values are estimates and must be reviewed before saving.</p></div>}
    {!imageUrl && <p className="scan-disclaimer">Nutrition values are estimates. Review results before saving.</p>}
    {imageUrl && <div className="scan-action-row"><PrimaryButton disabled={!aiConsent} onClick={() => onAnalyze(aiConsent)}><Sparkles size={16}/> Analyze Meal</PrimaryButton></div>}
    {!imageUrl && <button className="manual-link" onClick={() => onManual('manual')}>Enter food manually instead</button>}
  </div>;
}

export function ScanningScreen() { return <div className="scanning-screen"><div className="scan-blur-bg"/><div className="scanning-modal"><span className="scan-spinner"><ScanLine size={22}/></span><b>Analyzing your meal...</b><p>Calculating approximate nutrition facts</p><div className="loading-dots"><i/><i/><i/></div></div></div>; }

export function ReviewScreen({ items, setItems, onCancel, onSave }) {
  const totals = sumNutrition(items);
  function update(id, diff) { setItems(items.flatMap((f) => { if (f.id !== id) return [f]; const next = f.servings + diff; if (next <= 0) return []; const servings = Math.min(5, next); return [{ ...f, servings, calories: Math.round(f.baseCalories * servings), protein: Math.round(f.baseProtein * servings), carbs: Math.round(f.baseCarbs * servings), fat: Math.round(f.baseFat * servings) }]; })); }
  return <div className="main-screen review-screen"><BackHeader title="Review & Adjust" onBack={onCancel}/><div className="small-label">DETECTED FOODS</div>{items.map((f) => <div className="detected-food" key={f.id}><div><b>{f.name}</b><small>{f.serving} · {f.category}</small><small className="nutrition-source">{f.source}</small></div><div className="serving-controls"><button onClick={() => update(f.id, -0.5)}><Minus size={13}/></button><span>{f.servings}x</span><button onClick={() => update(f.id, 0.5)}><Plus size={13}/></button></div></div>)}
    <div className="review-summary"><b>Estimated Nutrition</b><div className="nutrition-values"><span><strong>{number(totals.calories)}</strong><small>kcal</small></span><span><strong>{number(totals.protein)}g</strong><small>Protein</small></span><span><strong>{number(totals.carbs)}g</strong><small>Carbs</small></span><span><strong>{number(totals.fat)}g</strong><small>Fat</small></span></div><p>Approximate values · AI estimates may vary.</p></div>
    <div className="review-actions"><button onClick={onCancel}>Cancel</button><PrimaryButton onClick={() => onSave(totals)}><Check size={15}/> Add to Diary</PrimaryButton></div>
  </div>;
}
