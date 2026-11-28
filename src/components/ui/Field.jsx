export function Field({ label, icon: Icon, ...props }) {
  return <label className="field"><span>{label}</span><div className="field-control">{Icon && <Icon size={15}/>}<input {...props}/></div></label>;
}
