import { ShieldCheck } from 'lucide-react';
import { Logo, PrimaryButton } from '../ui/index.jsx';

const ROLE_LABELS = {
  nutritioncoach: 'Nutrition Coach',
  administrator: 'Administrator',
};

export function RoleWorkspaceNotice({ role, onLogout }) {
  const label = ROLE_LABELS[String(role || '').toLowerCase()] || 'Assigned';
  return <section className="role-workspace-screen" aria-labelledby="role-workspace-title">
    <Logo />
    <div className="role-workspace-icon"><ShieldCheck size={27}/></div>
    <h1 id="role-workspace-title">{label} account detected</h1>
    <p>Your account is authenticated, but this build currently contains the Member experience from the approved OptiPath Figma screens. The {label.toLowerCase()} workspace must be implemented separately before this role can use it.</p>
    <p className="muted-small">Your account has not been switched to Member, and Member records are not loaded in this workspace.</p>
    <PrimaryButton onClick={onLogout}>Log out</PrimaryButton>
  </section>;
}
