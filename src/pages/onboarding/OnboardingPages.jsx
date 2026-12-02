import { BackHeader, Field, PrimaryButton, TagSmall } from '../../components/ui/index.jsx';
import { useState } from 'react';
import { Activity, Apple, ArrowLeft, ArrowRight, Bell, CalendarDays, Camera, Check, CheckCircle2, ChevronDown, ChevronLeft, ChevronRight, CircleHelp, Clock3, Download, Dumbbell, Edit2, Eye, EyeOff, Flame, Footprints, GlassWater, Goal, Heart, Home, Leaf, Lock, LogOut, Mail, Moon, MoreHorizontal, Plus, Search, Settings, ShieldCheck, SlidersHorizontal, Sparkles, Sun, Target, TrendingUp, Upload, User, Utensils, X, Trash2, ScanLine, BarChart3, Droplet, Coffee, CakeSlice, Mic, Minus, CalendarCheck, FileText, BellRing, CircleUserRound } from 'lucide-react';

export function BmiScreen({ profile, setProfile, onContinue, onBack }) {
  const [sex, setSex] = useState(profile.sex || '');
  const [age, setAge] = useState(profile.age || '');
  const [height, setHeight] = useState(profile.height || '');
  const [weight, setWeight] = useState(profile.weight || '');
  const validName = String(profile.name || '').trim().length >= 2;
  const validMetrics = Number(age) > 0 && Number(height) > 0 && Number(weight) > 0 && Boolean(sex);
  const bmi = validMetrics ? (Number(weight) / ((Number(height) / 100) ** 2)) : 0;
  const adultAge = Number(age) >= 18;
  const bmiLabel = bmi <= 0 ? '—' : !adultAge ? 'BMI-for-age needed' : bmi < 18.5 ? 'Underweight' : bmi < 25 ? 'Normal' : bmi < 30 ? 'Overweight' : 'Obesity range';
  const activityFactor = { Sedentary: 1.2, Light: 1.375, Moderate: 1.55, 'Very active': 1.725 }[profile.activity || 'Moderate'];
  const adultEstimateRange = Number(age) >= 18 && Number(age) <= 78 && ['Male', 'Female'].includes(sex);
  const bmr = validMetrics && adultEstimateRange ? (10 * Number(weight) + 6.25 * Number(height) - 5 * Number(age) + (sex === 'Male' ? 5 : -161)) : null;
  const tdee = bmr == null ? null : Math.round(bmr * activityFactor);
  return <div className="flow-screen"><BackHeader title="" onBack={onBack}/><div className="flow-content"><span className="step-dots"><i className="selected"/><i/><i/></span><h1>Your Body Metrics</h1><p className="screen-intro">Tell us about yourself to tailor your daily plan.</p>
    <div className="two-fields"><Field label="Full name" icon={User} value={profile.name} onChange={(e) => setProfile({ ...profile, name: e.target.value })} autoComplete="name" maxLength={120}/><Field label="Age" icon={CalendarDays} type="number" value={age} onChange={(e) => setAge(e.target.value)}/></div>
    <div className="choice-segment">{['Male', 'Female', 'Other'].map((v) => <button key={v} className={sex === v ? 'selected' : ''} onClick={() => setSex(v)}>{v}</button>)}</div>
    <div className="two-fields"><Field label="Height" icon={SlidersHorizontal} type="number" value={height} onChange={(e) => setHeight(e.target.value)}/><Field label="Weight" icon={Activity} type="number" value={weight} onChange={(e) => setWeight(e.target.value)}/></div>
    <div className="metric-summary"><div className="summary-head"><span>▣</span><b>CALCULATED ESTIMATES</b></div><div className="summary-values"><div><small>{adultAge ? 'BMI - adult screening estimate' : 'BMI - age-specific assessment'}</small><strong>{validMetrics && adultAge ? bmi.toFixed(1) : '—'} <TagSmall>{bmiLabel}</TagSmall></strong></div><div><small>Daily Energy Expenditure</small><strong>{tdee ? tdee.toLocaleString() : '—'} <em>kcal/day</em></strong><small className="green-tiny">✦ {tdee ? `${profile.activity || 'Moderate'} activity estimate` : 'Personalized adult estimate unavailable; set a target with qualified guidance.'}</small></div></div></div>
    <div className="flow-bottom"><PrimaryButton disabled={!validName || !validMetrics} onClick={() => onContinue({ sex, age, height, weight, bmi: bmi.toFixed(1), activity: profile.activity || 'Moderate' })}>Calculate & Continue</PrimaryButton></div>
  </div><div className="home-indicator"/></div>;
}

export function GoalScreen({ goal, setGoal, onContinue, onBack }) {
  const options = [{ id: 'Weight Loss', icon: '🔥', title: 'Weight Loss', desc: 'Burn fat and slim down' }, { id: 'Maintain', icon: '⚖️', title: 'Maintain', desc: 'Stay on track' }, { id: 'Muscle Gain', icon: '💪', title: 'Muscle Gain', desc: 'Build strength and muscle' }];
  return <div className="flow-screen"><BackHeader title="" onBack={onBack}/><div className="flow-content"><span className="step-dots"><i className="done"/><i className="selected"/><i/></span><h1>What's your goal?</h1><p className="screen-intro">Choose the goal that fits your lifestyle.</p><div className="goal-options">{options.map((o) => <button key={o.id} className={`goal-option ${goal === o.id ? 'chosen' : ''}`} onClick={() => setGoal(o.id)}><span className="goal-emoji">{o.icon}</span><span><b>{o.title}</b><small>{o.desc}</small></span><i className="radio-dot"/></button>)}</div><div className="flow-bottom"><PrimaryButton onClick={onContinue}>Continue</PrimaryButton></div></div><div className="home-indicator"/></div>;
}

export function DietScreen({ diet, setDiet, restrictions, setRestrictions, onContinue, onBack, busy = false }) {
  const diets = ['Keto', 'Vegan', 'Vegetarian', 'Balanced', 'Paleo', 'Mediterranean', 'Custom'];
  return <div className="flow-screen"><BackHeader title="" onBack={onBack}/><div className="flow-content"><span className="step-dots"><i className="done"/><i className="done"/><i className="selected"/></span><h1>Choose your diet style</h1><p className="screen-intro">Select one or more preferences.</p><div className="diet-chips">{diets.map((d) => <button key={d} className={diet.includes(d) ? 'selected' : ''} onClick={() => setDiet(diet.includes(d) ? diet.filter((x) => x !== d) : [...diet, d])}>{d}</button>)}</div><label className="field restriction-field"><span>Allergies & Restrictions</span><div className="field-control"><Leaf size={15}/><input value={restrictions} onChange={(e) => setRestrictions(e.target.value)} placeholder="Any allergies or restrictions?"/></div></label><div className="flow-bottom"><PrimaryButton onClick={onContinue} disabled={busy}>{busy ? 'Creating account…' : 'Get Started'}</PrimaryButton><p>You can change these later in settings.</p></div></div><div className="home-indicator"/></div>;
}
