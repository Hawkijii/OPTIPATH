export function PrimaryButton({ children, onClick, type = 'button', disabled = false, className = '' }) {
  return <button className={`primary-button ${className}`} type={type} onClick={onClick} disabled={disabled}>{children}</button>;
}
