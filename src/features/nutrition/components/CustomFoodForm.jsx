import { useState } from 'react';
import { PrimaryButton } from '../../../components/ui/index.jsx';
import { energyToKcal } from '../../settings/unitConversions.js';
import { useUnits } from '../../settings/useUnits.js';

const EMPTY = { name: '', serving: '1 serving', servingGrams: '', calories: '', protein: '', carbs: '', fat: '' };

export function CustomFoodForm({ onAdd, onCancel }) {
  const units = useUnits();
  const [form, setForm] = useState(EMPTY);
  const [error, setError] = useState('');
  const update = (key) => (event) => setForm((current) => ({ ...current, [key]: event.target.value }));

  function submit(event) {
    event.preventDefault();
    const requiredNumbers = ['servingGrams', 'calories', 'protein', 'carbs', 'fat'];
    if (!form.name.trim() || requiredNumbers.some((key) => form[key] === '' || !Number.isFinite(Number(form[key])) || Number(form[key]) < 0) || Number(form.servingGrams) <= 0) {
      setError('Enter a food name, a serving size greater than zero, and valid nutrition values.');
      return;
    }
    onAdd({
      id: `manual:${Date.now()}`,
      foodId: null,
      provider: 'Member-entered',
      providerFoodId: null,
      name: form.name.trim(),
      serving: form.serving.trim() || `${form.servingGrams} g`,
      servingGrams: Number(form.servingGrams),
      servings: 1,
      calories: energyToKcal(form.calories, units.energy),
      protein: Number(form.protein),
      carbs: Number(form.carbs),
      fat: Number(form.fat),
      source: 'Member-entered',
      dataQuality: 'Entered by member; not verified by a food provider',
    });
    setForm(EMPTY);
    setError('');
  }

  return <form className="custom-food-form" onSubmit={submit}>
    <div className="custom-food-title"><b>Enter nutrition manually</b><small>Use values from a food label or a reliable source.</small></div>
    <label className="field"><span>Food name *</span><input value={form.name} onChange={update('name')} placeholder="e.g. Homemade vegetable soup" required maxLength={100}/></label>
    <div className="two-fields">
      <label className="field"><span>Serving description</span><input value={form.serving} onChange={update('serving')} placeholder="1 bowl" maxLength={60}/></label>
      <label className="field"><span>Serving weight (g) *</span><input type="number" min="0.1" step="0.1" value={form.servingGrams} onChange={update('servingGrams')} required/></label>
    </div>
    <div className="custom-food-macros">
      {[[ 'calories', `Calories (${units.energy}) *` ], [ 'protein', 'Protein (g)' ], [ 'carbs', 'Carbs (g)' ], [ 'fat', 'Fat (g)' ]].map(([key, label]) => <label className="field" key={key}><span>{label}</span><input type="number" min="0" step="0.1" value={form[key]} onChange={update(key)} required/></label>)}
    </div>
    <small className="required-note">* Required fields</small>
    {error && <p className="food-search-message" role="alert">{error}</p>}
    <div className="custom-food-actions"><button type="button" className="secondary-full" onClick={onCancel}>Cancel</button><PrimaryButton type="submit">Add food</PrimaryButton></div>
  </form>;
}
