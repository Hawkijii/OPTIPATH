import { number, makeId } from '../../utils/formatters';
import { localDateKey } from '../../utils/date';
const today = localDateKey();
import { BackHeader, CalorieRing, PrimaryButton } from '../../components/ui/index.jsx';
import { useEffect, useRef, useState } from 'react';
import { AllergenBadge, AllergenNotice } from '../../features/allergies/AllergenNotice.jsx';
import { buildWarningMessage } from '../../features/allergies/allergyMessages.js';
import { findPossibleAllergens, hasSavedAllergies } from '../../features/allergies/allergies.js';
import { searchNutritionFoods } from '../../services/nutrition/foodLookupService';
import { scaleFoodServing, sumNutrition } from '../../features/nutrition/mealCalculations';
import { CustomFoodForm } from '../../features/nutrition/components/CustomFoodForm.jsx';
import { energyToDisplay, formatEnergy } from '../../features/settings/unitConversions.js';
import { useUnits } from '../../features/settings/useUnits.js';
import { ArrowLeft, CalendarDays, Check, ChevronLeft, ChevronRight, Plus, Search, TriangleAlert, X, Mic, Minus } from 'lucide-react';

const MEAL_ICONS = { Breakfast: '🍳', Lunch: '🍲', Dinner: '🐟', Snacks: '🍎' };
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const parseKey = (key) => new Date(`${key}T12:00:00`);
const shiftKey = (key, days) => { const d = parseKey(key); d.setDate(d.getDate() + days); return localDateKey(d); };

function DiaryCalendar({ selectedDate, loggedDates, onPick, onClose }) {
  const picked = parseKey(selectedDate);
  const [view, setView] = useState({ year: picked.getFullYear(), month: picked.getMonth() });
  const first = new Date(view.year, view.month, 1, 12);
  const offset = (first.getDay() + 6) % 7;
  const daysInMonth = new Date(view.year, view.month + 1, 0).getDate();
  const cells = [...Array(offset).fill(null), ...Array.from({ length: daysInMonth }, (_, i) => i + 1)];
  const monthName = first.toLocaleDateString('en-US', { month: 'long' });
  const step = (delta) => setView((v) => { const d = new Date(v.year, v.month + delta, 1, 12); return { year: d.getFullYear(), month: d.getMonth() }; });
  return <div className="main-screen diary-calendar-screen">
    <header className="diary-head"><button type="button" className="back-button" onClick={onClose} aria-label="Back to food diary"><ChevronLeft size={18}/></button><strong>Calendar</strong><button type="button" className="today-pill" onClick={() => onPick(localDateKey())}>{new Date().toLocaleDateString('en-US', { day: 'numeric', month: 'short' })}</button></header>
    <div className="calendar-year"><b>{view.year}</b><small>Choose a month</small></div>
    <div className="month-chips">{MONTHS.map((m, i) => <button type="button" key={m} className={view.month === i ? 'active' : ''} onClick={() => setView((v) => ({ ...v, month: i }))}>{m}</button>)}</div>
    <section className="calendar-card"><div className="calendar-nav"><button type="button" onClick={() => step(-1)} aria-label="Previous month"><ChevronLeft size={15}/></button><b>{monthName}</b><button type="button" onClick={() => step(1)} aria-label="Next month"><ChevronRight size={15}/></button></div>
      <div className="calendar-grid" role="grid" aria-label={`${monthName} ${view.year}`}>{['M', 'T', 'W', 'T', 'F', 'S', 'S'].map((d, i) => <span className="dow" key={i}>{d}</span>)}
        {cells.map((day, i) => { if (!day) return <span key={`e${i}`}/>; const key = localDateKey(new Date(view.year, view.month, day, 12)); return <button type="button" key={key} className={`${key === selectedDate ? 'selected' : ''} ${key === localDateKey() ? 'today' : ''}`} onClick={() => onPick(key)} aria-label={parseKey(key).toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric' })} aria-pressed={key === selectedDate}>{day}{loggedDates.has(key) && <i/>}</button>; })}
      </div></section>
    <p className="calendar-legend"><i/> Day with logged food</p>
    <p className="calendar-help"><b>Tap any date to open its food diary.</b><br/>Use the arrows or month names to browse.</p>
    <PrimaryButton onClick={onClose}>Back to food diary</PrimaryButton>
  </div>;
}

export function DiaryScreen({ meals, goals, onDateChange, onAdd, onEdit, onDelete, onDetails, onBack }) {
  const units = useUnits();
  const [selectedDate, setSelectedDate] = useState(today);
  const [calendarOpen, setCalendarOpen] = useState(false);
  useEffect(() => { onDateChange?.(selectedDate); }, [selectedDate, onDateChange]);
  const current = meals.filter((m) => m.date === selectedDate);
  const dailyTotals = sumNutrition(current);
  const total = dailyTotals.calories;
  const goal = Number(goals.calories) || 0;
  const remaining = goal - total;
  const groups = ['Breakfast', 'Lunch', 'Dinner', 'Snacks'];
  const loggedDates = new Set(meals.map((m) => m.date));
  const dateLong = parseKey(selectedDate).toLocaleDateString('en-US', { day: 'numeric', month: 'long', year: 'numeric' });
  const macro = (label, value, target, cls) => <span key={label}><i className={cls}/>{label}: {number(value)}g{target > 0 ? ` / ${number(target)}g` : ''}</span>;
  if (calendarOpen) return <DiaryCalendar selectedDate={selectedDate} loggedDates={loggedDates} onClose={() => setCalendarOpen(false)} onPick={(key) => { setSelectedDate(key); setCalendarOpen(false); }}/>;
  return <div className="main-screen diary-screen">
    <header className="diary-head"><button type="button" className="back-button" onClick={onBack} aria-label="Go back"><ArrowLeft size={18}/></button><strong>Food Diary</strong><button type="button" className="calendar-button" onClick={() => setCalendarOpen(true)} aria-label="Open calendar"><CalendarDays size={16}/></button></header>
    <div className="date-nav"><button type="button" onClick={() => setSelectedDate(shiftKey(selectedDate, -1))} aria-label="Previous day"><ChevronLeft size={16}/></button><b>{dateLong}</b><button type="button" onClick={() => setSelectedDate(shiftKey(selectedDate, 1))} aria-label="Next day"><ChevronRight size={16}/></button></div>
    <section className="diary-summary"><CalorieRing value={total} goal={goals.calories}/><div><b>Daily Calorie Tracker</b><p>{goal > 0 ? (remaining >= 0 ? `${formatEnergy(remaining, units.energy)} remaining` : `${formatEnergy(Math.abs(remaining), units.energy)} over target`) : `${formatEnergy(total, units.energy)} consumed`}</p><small>{parseKey(selectedDate).toLocaleDateString('en-US', { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' })}</small><div className="summary-lines">{macro('Protein', dailyTotals.protein, goals.protein, 'blue')}{macro('Carbs', dailyTotals.carbs, goals.carbs, 'orange')}{macro('Fat', dailyTotals.fat, goals.fat, 'red')}</div></div></section>
    {groups.map((group) => { const entries = current.filter((m) => m.meal === group); const subtotal = entries.reduce((a, m) => a + m.calories, 0); return <section className="meal-group" key={group}><div className="meal-group-head"><div><span className="meal-glyph">{MEAL_ICONS[group]}</span><b>{group}</b></div><strong>{subtotal ? formatEnergy(subtotal, units.energy) : '—'}</strong></div>
      {entries.length ? <ul className="meal-items">{entries.map((m) => <li className="diary-entry" key={m.id}><button className="entry-info" onClick={() => onDetails(m)}><b>{m.name}</b><small>{m.serving}{m.time ? ` · ${m.time}` : ''}</small></button><strong>{formatEnergy(m.calories, units.energy)}</strong><button className="entry-edit" onClick={() => onEdit(m)} aria-label={`Edit ${m.name}`}>Edit</button><button className="entry-delete" onClick={() => onDelete(m.id, m.date)} aria-label={`Delete ${m.name}`}><X size={13}/></button></li>)}</ul> : <p className="empty-meal">No {group.toLowerCase()} logged yet.</p>}
      <button className="add-to-meal" onClick={() => onAdd(group, selectedDate)}><Plus size={14}/> Add {group.toLowerCase()}</button></section>; })}
  </div>;
}

export function EditMealScreen({ meal: entry, onBack, onSave, onDelete }) {
  const units = useUnits();
  const [meal, setMeal] = useState(entry.meal || 'Lunch');
  const [servings, setServings] = useState(Number(entry.servings || 1));
  const [busy, setBusy] = useState(false);
  const item = scaleFoodServing({ ...entry, baseCalories: Number(entry.calories || 0) / Number(entry.servings || 1), baseProtein: Number(entry.protein || 0) / Number(entry.servings || 1), baseCarbs: Number(entry.carbs || 0) / Number(entry.servings || 1), baseFat: Number(entry.fat || 0) / Number(entry.servings || 1) }, servings, entry.id);
  const dateLabel = entry.date ? parseKey(entry.date).toLocaleDateString('en-US', { day: 'numeric', month: 'long', year: 'numeric' }) : '';
  const adjust = (diff) => setServings((v) => Math.max(0.5, Math.min(10, Math.round((v + diff) * 10) / 10)));
  async function save() { setBusy(true); try { await onSave({ name: item.name, meal, calories: item.calories, protein: item.protein, carbs: item.carbs, fat: item.fat, serving: item.serving, servings: item.servings, servingGrams: item.servingGrams, foodId: item.foodId, provider: item.provider, providerFoodId: item.providerFoodId }); } finally { setBusy(false); } }
  return <div className="main-screen edit-meal-screen"><BackHeader title="Edit Meal" onBack={onBack}/>
    <p className="edit-meal-intro">Update your logged meal.</p>
    <div className="two-fields"><label className="field"><span>Meal</span><select value={meal} onChange={(e) => setMeal(e.target.value)}><option>Breakfast</option><option>Lunch</option><option>Dinner</option><option>Snacks</option></select></label><label className="field"><span>Date</span><input value={dateLabel} readOnly aria-readonly="true"/></label></div>
    <section className="meal-total-card"><div><small>Meal total</small><strong>{formatEnergy(item.calories, units.energy)}</strong></div><span><b>{number(item.protein)} g</b><small>Protein</small></span><span><b>{number(item.carbs)} g</b><small>Carbs</small></span><span><b>{number(item.fat)} g</b><small>Fat</small></span></section>
    <div className="foods-head"><b>Foods</b><small>1 item</small></div>
    <section className="edit-food-card"><div className="edit-food-head"><div><b>{item.name}</b><small>{formatEnergy(item.calories, units.energy)}</small></div></div><div className="edit-food-controls"><div className="stepper-controls"><button type="button" onClick={() => adjust(-0.5)} aria-label={`Decrease ${item.name}`}><Minus size={12}/></button><output>{servings}</output><button type="button" onClick={() => adjust(0.5)} aria-label={`Increase ${item.name}`}><Plus size={12}/></button></div><span className="unit-chip">{item.serving || 'serving'}</span></div></section>
    <p className="sync-note">Changes will update your diary.</p>
    <PrimaryButton onClick={save} disabled={busy}>{busy ? 'Saving…' : 'Save Changes'}</PrimaryButton>
    <button type="button" className="delete-meal" onClick={() => onDelete(entry.id, entry.date)}>Delete Meal</button>
  </div>;
}

export function ManualEntryScreen({ onAdd, onBack, editing, defaultMeal = 'Lunch', allergies = '' }) {
  const units = useUnits();
  const [query, setQuery] = useState(editing?.name || '');
  const [submittedQuery, setSubmittedQuery] = useState(editing?.name || '');
  const [searchRequest, setSearchRequest] = useState(0);
  const [meal, setMeal] = useState(editing?.meal || defaultMeal);
  const [servings, setServings] = useState(1);
  const [selected, setSelected] = useState(editing ? [{ ...editing, id: editing.id, servings: Number(editing.servings || 1), baseCalories: Number(editing.calories || 0) / Number(editing.servings || 1), baseProtein: Number(editing.protein || 0) / Number(editing.servings || 1), baseCarbs: Number(editing.carbs || 0) / Number(editing.servings || 1), baseFat: Number(editing.fat || 0) / Number(editing.servings || 1) }] : []);
  const [results, setResults] = useState([]);
  const [searchState, setSearchState] = useState(() => submittedQuery.trim().length >= 2 ? 'loading' : 'idle');
  const [searchMessage, setSearchMessage] = useState('');
  const [voiceState, setVoiceState] = useState('idle');
  const recognitionRef = useRef(null);
  const voiceSupported = typeof window !== 'undefined' && Boolean(window.SpeechRecognition || window.webkitSpeechRecognition);
  useEffect(() => () => recognitionRef.current?.abort?.(), []);
  const [showCustomFood, setShowCustomFood] = useState(false);
  useEffect(() => {
    let active = true;
    const term = submittedQuery.trim();
    if (!term) return () => { active = false; };
    const controller = new AbortController();
    const timer = window.setTimeout(async () => {
      try {
        const result = await searchNutritionFoods(term, { signal: controller.signal });
        if (active) {
          setResults(result.items.slice(0, 8));
          setSearchState('ready');
          setSearchMessage(result.warning);
        }
      } catch (error) {
        if (active && error.name !== 'AbortError') {
          setResults([]);
          setSearchState('error');
          setSearchMessage(error.message || 'Food search is unavailable. Try again or enter the food manually.');
        }
      }
    }, 450);
    return () => { active = false; controller.abort(); window.clearTimeout(timer); };
  }, [submittedQuery, searchRequest]);
  function requestSearch(term) {
    setResults([]);
    setSearchMessage('');
    setSearchState('loading');
    setSubmittedQuery(term);
    setSearchRequest((request) => request + 1);
  }
  function submitSearch(event) { event?.preventDefault?.(); const term = query.trim(); if (term.length < 2) { setSearchMessage('Enter at least two characters to search.'); return; } requestSearch(term); }
  function choose(food) { const item = scaleFoodServing(food, servings, makeId()); setSelected((current) => [...current, item]); setQuery(''); setServings(1); setSearchMessage(''); setShowCustomFood(false); }
  function addCustomFood(food) { setSelected((current) => [...current, scaleFoodServing(food, 1, makeId())]); setQuery(''); setShowCustomFood(false); setSearchMessage(''); }
  function adjustSelected(id, diff) {
    setSelected((current) => current.flatMap((food) => {
      if (food.id !== id) return [food];
      const next = Math.max(0, Math.min(10, Number(food.servings || 1) + diff));
      if (next <= 0) return [];
      return [scaleFoodServing(food, next, food.id)];
    }));
  }
  function startVoiceSearch() {
    if (voiceState === 'listening') { recognitionRef.current?.abort?.(); setVoiceState('idle'); setSearchMessage('Voice search cancelled. You can type your food instead.'); return; }
    if (window.isSecureContext === false) {
      setSearchMessage('Voice input requires HTTPS. This phone is opening OptiPath over HTTP, so microphone permission alone is not enough. Use an HTTPS address or your keyboard microphone.');
      return;
    }
    const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SpeechRecognition) return;
    const recognition = new SpeechRecognition();
    recognition.lang = 'en-PH'; recognition.interimResults = false; recognition.maxAlternatives = 1;
    recognitionRef.current = recognition;
    setVoiceState('listening'); setSearchMessage('Listening… say a food name. Tap the microphone again to cancel.');
    recognition.onresult = (event) => {
      const spoken = (event.results?.[0]?.[0]?.transcript || '').trim();
      if (spoken) { setQuery(spoken); requestSearch(spoken); setSearchMessage(`Searching for "${spoken}".`); }
      else setSearchMessage('We did not catch that. Try again or type the food name.');
    };
    recognition.onerror = (event) => {
      setVoiceState('idle');
      if (event?.error === 'aborted') return;
      setSearchMessage(event?.error === 'not-allowed' || event?.error === 'service-not-allowed' ? "The browser did not grant voice access. Check this site's microphone permission and your device microphone settings, or type the food name." : event?.error === 'no-speech' ? 'No speech was heard. Try again or type the food name.' : 'Voice input could not be completed. You can type your food instead.');
    };
    recognition.onend = () => setVoiceState('idle');
    try { recognition.start(); } catch { setVoiceState('idle'); setSearchMessage('Voice input could not start. You can type your food instead.'); }
  }
  const totals = sumNutrition(selected);
  return <div className="main-screen manual-screen"><BackHeader title={editing ? 'Edit Food' : 'Add Food Manually'} onBack={onBack}/><form className="food-search" onSubmit={submitSearch} role="search"><Search size={16} aria-hidden="true"/><input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search foods, e.g. chicken" aria-label="Search foods"/>{voiceSupported && <button className={voiceState === 'listening' ? 'listening' : ''} type="button" onClick={startVoiceSearch} aria-label={voiceState === 'listening' ? 'Stop listening' : 'Search by voice'} aria-pressed={voiceState === 'listening'} title={voiceState === 'listening' ? 'Stop listening' : 'Search by voice'}><Mic size={16}/></button>}<button type="submit" aria-label="Search foods" title="Search foods"><Search size={15}/></button></form>
    {searchMessage && <p className="food-search-message" role="status">{searchMessage}</p>}
    {submittedQuery && <div className="food-results">{searchState === 'loading' && <p>Searching foods…</p>}{searchState === 'error' && <p>{searchMessage}</p>}{searchState === 'ready' && results.map((f) => {
      const sourceLabel = (f.source && f.source !== 'RapidAPI' && f.source !== 'Food database') ? f.source : ((f.category && f.category !== 'RapidAPI') ? f.category : null);
      const allergenHits = hasSavedAllergies(allergies) ? findPossibleAllergens(f.name, allergies, f.ingredients ?? null, f.commonAllergens ?? null) : [];
      const hasIngredients = Boolean(f.ingredients || f.commonAllergens);
      return <button key={f.id} className={allergenHits.length ? 'has-allergen' : ''} onClick={() => choose(f)}>
        <span>
          <b>{f.name}</b>
          <small>{f.serving}{sourceLabel ? ` · ${sourceLabel}` : ''}</small>
          {allergenHits.length > 0 && <span className="result-allergen-warn" role="alert">
            <TriangleAlert size={13} aria-hidden="true"/>
            <span>{buildWarningMessage(allergenHits, hasIngredients)}</span>
          </span>}        </span>
        <strong>{formatEnergy(f.calories, units.energy)}</strong><Plus size={15}/>
      </button>;
    })}{searchState === 'ready' && results.length === 0 && <p>No matching food found. Try a different name.</p>}</div>}
    <button type="button" className="manual-custom-toggle" onClick={() => setShowCustomFood((value) => !value)}>{showCustomFood ? 'Close manual food entry' : "Can't find your food? Enter nutrition manually"}</button>
    {showCustomFood && <CustomFoodForm onAdd={addCustomFood} onCancel={() => setShowCustomFood(false)}/>}
    <div className="manual-meal-row"><label>Selected foods <span>{selected.length}</span></label><select aria-label="Meal" value={meal} onChange={(e) => setMeal(e.target.value)}><option>Breakfast</option><option>Lunch</option><option>Dinner</option><option>Snacks</option></select></div>
    {selected.length > 0 ? <div className="selected-food-list">{selected.map((f) => <div className="selected-food" key={f.id}><span className="food-dot">🥗</span><div><b>{f.name}</b><small>{f.serving} · {Number(f.servings || 1)} serving(s)</small><AllergenBadge name={f.name} allergies={allergies} ingredients={f.ingredients ?? null} commonAllergens={f.commonAllergens ?? null}/></div><strong>{formatEnergy(f.calories, units.energy)}</strong><span className="serving-controls"><button aria-label={`Decrease ${f.name}`} onClick={() => adjustSelected(f.id, -0.5)}><Minus size={12}/></button><button aria-label={`Increase ${f.name}`} onClick={() => adjustSelected(f.id, 0.5)}><Plus size={12}/></button></span><button aria-label={`Remove ${f.name}`} onClick={() => setSelected(selected.filter((x) => x.id !== f.id))}><X size={14}/></button></div>)}</div> : <div className="manual-empty">Search and select a food to add it to your meal.</div>}
    {selected.length > 0 && <AllergenNotice foods={selected.map((f) => ({ name: f.name, ingredients: f.ingredients ?? null, commonAllergens: f.commonAllergens ?? null }))} allergies={allergies}/>}
    <div className="review-summary manual-nutrition"><b>Estimated nutrition</b><div className="nutrition-values"><span><strong>{number(Math.round(energyToDisplay(totals.calories, units.energy)))}</strong><small>{units.energy}</small></span><span><strong>{number(totals.protein)}g</strong><small>Protein</small></span><span><strong>{number(totals.carbs)}g</strong><small>Carbs</small></span><span><strong>{number(totals.fat)}g</strong><small>Fat</small></span></div></div>
    <PrimaryButton className="wide-bottom-button" disabled={!selected.length} onClick={() => onAdd(selected, meal, totals)}><Check size={15}/> Add to Diary</PrimaryButton>
  </div>;
}

export function SavedScreen({ savedMeal, onDiary, onHome, onAddAnother }) {
  const units = useUnits();
  const items = savedMeal?.items || [];
  const totals = savedMeal?.totals || {};
  const meal = savedMeal?.meal || 'meal';
  const dateKey = savedMeal?.date;
  const isToday = dateKey === today;
  const dateLabel = dateKey ? new Date(`${dateKey}T12:00:00`).toLocaleDateString('en-US', { month: 'short', day: 'numeric' }) : '';
  return <div className="main-screen saved-screen"><BackHeader title="Food added" onBack={onDiary}/>
    <div className="saved-check"><span><Check size={30} strokeWidth={3}/></span></div>
    <h1>Added to your diary!</h1>
    <p className="saved-copy">Your food has been logged for {String(meal).toLowerCase()}.<br/>Every entry helps you stay on track.</p>
    <section className="saved-card"><small className="saved-label">{String(meal).toUpperCase()} · {isToday ? 'TODAY' : dateLabel.toUpperCase()}</small>
      {items.length === 1 ? <><b>{items[0].name}</b><span className="saved-serving">{items[0].serving}</span></> : <><b>{items.length} foods</b><span className="saved-serving">{items.map((f) => f.name).join(', ')}</span></>}
      <div className="saved-macros"><span><strong className="green">{number(energyToDisplay(totals.calories || 0, units.energy))}</strong><small>{units.energy}</small></span><span><strong>{number(totals.protein || 0)} g</strong><small>Protein</small></span><span><strong>{number(totals.carbs || 0)} g</strong><small>Carbs</small></span><span><strong>{number(totals.fat || 0)} g</strong><small>Fat</small></span></div>
    </section>
    <p className="saved-note">Saved with your exact serving and nutrition.</p>
    <PrimaryButton onClick={onDiary}>View Diary</PrimaryButton>
    <button type="button" className="add-another" onClick={onAddAnother}><Plus size={13}/> Add another food</button>
    <button type="button" className="text-link saved-home" onClick={onHome}>Back to Home</button>
  </div>;
}
