import { useId } from 'react';
import { ALLERGY_OPTIONS, parseAllergies, serializeAllergies } from '../../features/allergies/allergies.js';

/** Multi-select allergy chooser. `value` and `onChange` use the existing free-text allergies string. */
export function AllergyPicker({ value, onChange }) {
  const uid = useId();
  const state = parseAllergies(value);
  const none = state.selected.length === 0 && !state.otherSelected;
  const update = (next) => onChange(serializeAllergies({ ...state, ...next }));
  const toggle = (id) => update({ selected: state.selected.includes(id) ? state.selected.filter((x) => x !== id) : [...state.selected, id] });
  return <fieldset className="allergy-picker">
    <legend>Known allergies</legend>
    <p className="allergy-help" id={`${uid}-help`}>Select any that apply. Skip this if you have no known allergies. You can change it later in Profile.</p>
    <div className="allergy-grid" role="group" aria-describedby={`${uid}-help`}>
      {ALLERGY_OPTIONS.map((o) => <label key={o.id} className={`allergy-chip ${state.selected.includes(o.id) ? 'on' : ''}`}><input type="checkbox" checked={state.selected.includes(o.id)} onChange={() => toggle(o.id)}/><span>{o.label}</span></label>)}
      <label className={`allergy-chip ${state.otherSelected ? 'on' : ''}`}><input type="checkbox" checked={state.otherSelected} onChange={(e) => update({ otherSelected: e.target.checked, other: e.target.checked ? state.other : '' })}/><span>Other</span></label>
    </div>
    {state.otherSelected && <label className="field allergy-other"><span>Other allergy</span><div className="field-control"><input value={state.other} onChange={(e) => update({ other: e.target.value, otherSelected: true })} placeholder="e.g. kiwi" autoComplete="off" maxLength={80}/></div></label>}
    <label className="allergy-none"><input type="checkbox" checked={none} onChange={(e) => { if (e.target.checked) onChange(''); }} disabled={none}/><span>I have no known allergies</span></label>
  </fieldset>;
}
