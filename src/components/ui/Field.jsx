export function Field({ label, icon: Icon, suffix, ...props }) {
  return <label className="field"><span>{label}</span><div className="field-control">{Icon && <Icon size={15}/>}<input {...props}/>{suffix && <small className="field-suffix">{suffix}</small>}</div></label>;
}
