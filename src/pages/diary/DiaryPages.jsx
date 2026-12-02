import { number, makeId } from '../../utils/formatters';
import { localDateKey } from '../../utils/date';
const today = localDateKey();
import { BackHeader, CalorieRing, PrimaryButton } from '../../components/ui/index.jsx';
import { useEffect, useState } from 'react';
import { searchNutritionFoods } from '../../services/nutrition/foodLookupService';
import { scaleFoodServing, sumNutrition } from '../../features/nutrition/mealCalculations';
import { CustomFoodForm } from '../../features/nutrition/components/CustomFoodForm.jsx';
import { Activity, Apple, ArrowLeft, ArrowRight, Bell, CalendarDays, Camera, Check, CheckCircle2, ChevronDown, ChevronLeft, ChevronRight, CircleHelp, Clock3, Download, Dumbbell, Edit2, Eye, EyeOff, Flame, Footprints, GlassWater, Goal, Heart, Home, Leaf, Lock, LogOut, Mail, Moon, MoreHorizontal, Plus, Search, Settings, ShieldCheck, SlidersHorizontal, Sparkles, Sun, Target, TrendingUp, Upload, User, Utensils, X, Trash2, ScanLine, BarChart3, Droplet, Coffee, CakeSlice, Mic, Minus, CalendarCheck, FileText, BellRing, CircleUserRound } from 'lucide-react';

export function DiaryScreen({ meals, goals, onDateChange, onAdd, onEdit, onDelete, onDetails }) {
  const [selectedDate, setSelectedDate] = useState(today);
  useEffect(() => { onDateChange?.(selectedDate); }, [selectedDate, onDateChange]);
  const days = Array.from({ length: 7 }, (_, i) => { const now = new Date(); const d = new Date(now); d.setDate(now.getDate() - ((now.getDay() + 6) % 7) + i); d.setHours(12, 0, 0, 0); return d; });
  const current = meals.filter((m) => m.date === selectedDate);
  const dailyTotals = sumNutrition(current);
  const total = dailyTotals.calories;
  const groups = ['Breakfast', 'Lunch', 'Dinner', 'Snacks'];
  return <div className="main-screen diary-screen"><div className="screen-title centered-title">Food Diary</div><div className="week-strip">{days.map((d) => { const date = localDateKey(d); const active = date === selectedDate; return <button key={date} className={active ? 'active' : ''} onClick={() => setSelectedDate(date)}><small>{d.toLocaleDateString('en-US', { weekday: 'short' })}</small><b>{d.getDate()}</b></button>; })}</div>
    <section className="diary-summary"><CalorieRing value={total} goal={goals.calories}/><div><b>Daily Calorie Tracker</b><p>{number(total)} kcal consumed</p><small>Goal: {number(goals.calories)} kcal · {number(goals.calories - total)} kcal left</small><div className="summary-lines"><span>Protein {number(dailyTotals.protein)}g</span><span>Carbs {number(dailyTotals.carbs)}g</span><span>Fat {number(dailyTotals.fat)}g</span></div></div></section>
    {groups.map((group) => { const entries = current.filter((m) => m.meal === group); const subtotal = entries.reduce((a,m)=>a+m.calories,0); return <section className="meal-group" key={group}><div className="meal-group-head"><div><b>{group}</b>{entries.length > 0 && <span>{entries.length} items</span>}</div><strong>{subtotal ? `${number(subtotal)} kcal` : '—'}</strong></div>{entries.length ? entries.map((m) => <div className="diary-entry" key={m.id}><span className="food-dot">{group === 'Breakfast' ? '🍳' : group === 'Lunch' ? '🍲' : group === 'Dinner' ? '🐟' : '🍎'}</span><button className="entry-info" onClick={() => onDetails(m)}><b>{m.name}</b><small>{m.serving} · {m.time}</small></button><strong>{number(m.calories)} <small>kcal</small></strong><button className="entry-edit" onClick={() => onEdit(m)} aria-label="Edit meal"><Edit2 size={14}/></button><button className="entry-delete" onClick={() => onDelete(m.id, m.date)} aria-label="Delete meal"><X size={14}/></button></div>) : <p className="empty-meal">No {group.toLowerCase()} logged yet.</p>}<button className="add-to-meal" onClick={() => onAdd(group, selectedDate)}><Plus size={14}/> Add {group.toLowerCase()}</button></section>; })}
    <PrimaryButton className="diary-log-button" onClick={() => onAdd('Breakfast', selectedDate)}><Plus size={16}/> Log Meal</PrimaryButton>
  </div>;
}

export function ManualEntryScreen({ onSearch, onAdd, onBack, editing, defaultMeal = 'Lunch' }) {
  const [query, setQuery] = useState(editing?.name || '');
  const [submittedQuery, setSubmittedQuery] = useState(editing?.name || '');
  const [meal, setMeal] = useState(editing?.meal || defaultMeal);
  const [servings, setServings] = useState(1);
  const [selected, setSelected] = useState(editing ? [{ ...editing, id: editing.id, servings: Number(editing.servings || 1), baseCalories: Number(editing.calories || 0) / Number(editing.servings || 1), baseProtein: Number(editing.protein || 0) / Number(editing.servings || 1), baseCarbs: Number(editing.carbs || 0) / Number(editing.servings || 1), baseFat: Number(editing.fat || 0) / Number(editing.servings || 1) }] : []);
  const [results, setResults] = useState([]);
  const [searchState, setSearchState] = useState('idle');
  const [searchMessage, setSearchMessage] = useState('');
  const [voiceState, setVoiceState] = useState('idle');
  const [showCustomFood, setShowCustomFood] = useState(false);
  useEffect(() => {
    let active = true;
    const term = submittedQuery.trim();
    if (!term) { setResults([]); setSearchState('idle'); setSearchMessage(''); return () => { active = false; }; }
    setSearchState('loading'); setSearchMessage('');
    const controller = new AbortController();
    const timer = window.setTimeout(async () => {
      try { const foods = await searchNutritionFoods(term, { signal: controller.signal }); if (active) { setResults(foods.slice(0, 8)); setSearchState('ready'); } }
      catch (error) { if (active && error.name !== 'AbortError') { setResults([]); setSearchState('error'); setSearchMessage('Food search is unavailable. Check your API connection or try again later.'); } }
    }, 450);
    return () => { active = false; controller.abort(); window.clearTimeout(timer); };
  }, [submittedQuery]);
  function submitSearch(event) { event?.preventDefault?.(); const term = query.trim(); if (term.length < 2) { setSearchMessage('Enter at least two characters to search.'); return; } setSubmittedQuery(term); }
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
    const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SpeechRecognition) { setSearchMessage('Voice input is not supported in this browser. Type the food name instead.'); onSearch?.(query); return; }
    const recognition = new SpeechRecognition(); recognition.lang = 'en-PH'; recognition.interimResults = false; recognition.maxAlternatives = 1;
    setVoiceState('listening'); setSearchMessage('Listening… say a food name.');
    recognition.onresult = (event) => { const spoken = event.results?.[0]?.[0]?.transcript || ''; if (spoken) { setQuery(spoken); setSearchMessage('Voice captured. Tap Search to look up this food.'); } setVoiceState('idle'); };
    recognition.onerror = () => { setVoiceState('idle'); setSearchMessage('Voice input could not be completed. You can type your food instead.'); };
    recognition.onend = () => setVoiceState('idle');
    try { recognition.start(); } catch { setVoiceState('idle'); setSearchMessage('Voice input is already active.'); }
  }
  const totals = sumNutrition(selected);
  return <div className="main-screen manual-screen"><BackHeader title={editing ? 'Edit Food' : 'Add Food Manually'} onBack={onBack}/><form className="food-search" onSubmit={submitSearch}><Search size={16}/><input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search foods, e.g. chicken" aria-label="Search foods"/><button className={voiceState === 'listening' ? 'listening' : ''} type="button" onClick={startVoiceSearch} aria-label="Search by voice" title="Search by voice"><Mic size={16}/></button><button type="submit" aria-label="Search foods" title="Search foods"><Search size={15}/></button></form>
    {searchMessage && <p className="food-search-message" role="status">{searchMessage}</p>}
    {submittedQuery && <div className="food-results">{searchState === 'loading' && <p>Searching foods…</p>}{searchState === 'error' && <p>{searchMessage}</p>}{searchState === 'ready' && results.map((f) => <button key={f.id} onClick={() => choose(f)}><span><b>{f.name}</b><small>{f.serving} · {f.source || f.category || 'Food database'}</small></span><strong>{f.calories} kcal</strong><Plus size={15}/></button>)}{searchState === 'ready' && results.length === 0 && <p>No matching food found. Try a different name.</p>}</div>}
    <button type="button" className="manual-custom-toggle" onClick={() => setShowCustomFood((value) => !value)}>{showCustomFood ? 'Close manual food entry' : "Can't find your food? Enter nutrition manually"}</button>
    {showCustomFood && <CustomFoodForm onAdd={addCustomFood} onCancel={() => setShowCustomFood(false)}/>}
    <div className="manual-meal-row"><label>Selected foods <span>{selected.length}</span></label><select value={meal} onChange={(e) => setMeal(e.target.value)}><option>Breakfast</option><option>Lunch</option><option>Dinner</option><option>Snacks</option></select></div>
    {selected.length > 0 ? <div className="selected-food-list">{selected.map((f) => <div className="selected-food" key={f.id}><span className="food-dot">🥗</span><div><b>{f.name}</b><small>{f.serving} · {Number(f.servings || 1)} serving(s)</small></div><strong>{number(f.calories)} kcal</strong><span className="serving-controls"><button aria-label={`Decrease ${f.name}`} onClick={() => adjustSelected(f.id, -0.5)}><Minus size={12}/></button><button aria-label={`Increase ${f.name}`} onClick={() => adjustSelected(f.id, 0.5)}><Plus size={12}/></button></span><button aria-label={`Remove ${f.name}`} onClick={() => setSelected(selected.filter((x) => x.id !== f.id))}><X size={14}/></button></div>)}</div> : <div className="manual-empty">Search and select a food to add it to your meal.</div>}
    <div className="review-summary manual-nutrition"><b>Estimated nutrition</b><div className="nutrition-values"><span><strong>{number(totals.calories)}</strong><small>kcal</small></span><span><strong>{number(totals.protein)}g</strong><small>Protein</small></span><span><strong>{number(totals.carbs)}g</strong><small>Carbs</small></span><span><strong>{number(totals.fat)}g</strong><small>Fat</small></span></div></div>
    <PrimaryButton className="wide-bottom-button" disabled={!selected.length} onClick={() => onAdd(selected, meal, totals)}><Check size={15}/> Add to Diary</PrimaryButton>
  </div>;
}

export function SavedScreen({ savedMeal, onDiary, onHome }) {
  return <div className="saved-screen"><BackHeader title="Meal Saved" onBack={onDiary}/><div className="saved-check"><Check size={26}/></div><h1>Your {savedMeal?.meal || 'meal'} is saved</h1><p>Added to your diary for {savedMeal?.date ? new Date(`${savedMeal.date}T12:00:00`).toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' }) : 'the selected date'}.</p><section className="saved-card"><div className="saved-card-head"><b>{savedMeal?.meal || 'Lunch'}</b><span>{savedMeal?.date ? new Date(`${savedMeal.date}T12:00:00`).toLocaleDateString('en-US', { month: 'short', day: 'numeric' }) : 'Saved'}</span></div>{(savedMeal?.items || []).map((f) => <div className="saved-food-row" key={f.id}><span>{f.name}</span><span>{f.serving}</span></div>)}<div className="saved-total"><strong>{number(savedMeal?.totals?.calories || 0)}</strong><span>kcal</span></div><div className="saved-macros"><b>{number(savedMeal?.totals?.protein || 0)}g <small>Protein</small></b><b>{number(savedMeal?.totals?.carbs || 0)}g <small>Carbs</small></b><b>{number(savedMeal?.totals?.fat || 0)}g <small>Fat</small></b></div><p>Nutrition values are estimates and may vary.</p></section><PrimaryButton onClick={onDiary}>View Diary</PrimaryButton><button className="secondary-full saved-home" onClick={onHome}>Home</button></div>;
}
