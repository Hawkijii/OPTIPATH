from pathlib import Path
import re, sys

ROOT = Path(__file__).resolve().parents[1]
errors = []
SRC_ROOT = ROOT / 'frontend' / 'src'
if not SRC_ROOT.exists():
    SRC_ROOT = ROOT / 'src'

# Check required T-SQL structure and absence of MySQL-only syntax.
sql = (ROOT / 'database' / '00-create-database.sql').read_text(encoding='utf-8')
table_count = len(re.findall(r'CREATE\s+TABLE\s+dbo\.', sql, re.I))
foreign_key_count = len(re.findall(r'FOREIGN\s+KEY', sql, re.I))
for token in ('AUTO_INCREMENT', 'ENGINE=InnoDB', 'DROP DATABASE IF EXISTS', 'BOOLEAN'):
    if token.lower() in sql.lower():
        errors.append(f'MySQL/unsafe token found in SQL script: {token}')
if table_count != 24:
    errors.append(f'Expected 24 CREATE TABLE statements, found {table_count}')
if foreign_key_count != 25:
    errors.append(f'Expected 25 foreign keys, found {foreign_key_count}')

# Check local JS/JSX/CSS relative imports after removing the legacy Admin/Guest screens.
for file in SRC_ROOT.rglob('*'):
    if file.suffix not in {'.js', '.jsx', '.css'}:
        continue
    content = file.read_text(encoding='utf-8')
    refs = []
    refs += re.findall(r'from\s+[\'\"](\.[^\'\"]+)[\'\"]', content)
    refs += re.findall(r'@import\s+[\'\"](\.[^\'\"]+)[\'\"]', content)
    for ref in refs:
        target = (file.parent / ref)
        candidates = [target, *[Path(str(target) + ext) for ext in ('.js', '.jsx', '.ts', '.tsx', '.css', '.json')], target / 'index.js', target / 'index.jsx']
        if not any(candidate.exists() for candidate in candidates):
            errors.append(f'Unresolved local import: {file.relative_to(ROOT)} -> {ref}')

# Check App.jsx API/auth calls against the API client surface.
app_file = SRC_ROOT / 'App.jsx'
api_file = SRC_ROOT / 'services' / 'api' / 'optipathApi.js'
app_text = app_file.read_text(encoding='utf-8')
api_text = api_file.read_text(encoding='utf-8')
api_surface = {
    'auth': {'register', 'login', 'me', 'logout', 'forgotPassword', 'verifyResetCode', 'verifyCode', 'resetPassword'},
    'profile': {'get', 'update'}, 'goals': {'get', 'update'},
    'meals': {'list', 'create', 'update', 'remove', 'scan'},
    'nutrition': {'searchFoods', 'lookupBarcode'}, 'activity': {'list', 'create'},
    'wellness': {'get', 'update'}, 'notifications': {'list', 'markRead'},
    'preferences': {'get', 'update'}, 'progress': {'get'}, 'feedback': {'submit'},
    'privacy': {'exportData', 'export', 'requestDeletion', 'deletionRequests'}, 'system': {'health'},
}
for group, method in re.findall(r"\bapi\.([A-Za-z0-9_]+)\.([A-Za-z0-9_]+)\s*\(", app_text):
    if group not in api_surface or method not in api_surface[group]:
        errors.append(f'Unknown API client call in App.jsx: api.{group}.{method}')
auth_storage_surface = {'getToken', 'get', 'setToken', 'getExpiresAt', 'setExpiresAt', 'hasValidSession', 'getUser', 'setUser', 'clear'}
for method in set(re.findall(r"\bauthStorage\.([A-Za-z0-9_]+)\s*\(", app_text)):
    if method not in auth_storage_surface or not re.search(rf"\b{re.escape(method)}\s*\(", api_text):
        errors.append(f'Unknown or missing authStorage method: {method}')
if "form.append('aiConsent', String(aiConsent))" not in api_text:
    errors.append('Scanner API client must forward the explicit AI consent value.')

# Check deleted role workspaces are not still referenced by the frontend source.
source_text = '\n'.join(p.read_text(encoding='utf-8') for p in SRC_ROOT.rglob('*') if p.is_file() and p.suffix in {'.js', '.jsx', '.css'})
for legacy in ('AdminWorkspace', 'GuestWorkspace', 'RoleWorkspaceNotice', 'Explore as guest', 'Apple sign-in'):
    if legacy in source_text:
        errors.append(f'Legacy UI reference remains: {legacy}')

report = [
    'OptiPath static validation',
    f'SQL CREATE TABLE count: {table_count}',
    f'SQL foreign-key count: {foreign_key_count}',
    'SQL dialect check: passed' if not any('SQL' in e or 'MySQL' in e for e in errors) else 'SQL dialect check: failed',
    'Frontend relative-import / user-only workspace scan: ' + ('passed' if not any('import' in e or 'Legacy' in e for e in errors) else 'failed'),
    'Frontend API/auth contract scan: ' + ('passed' if not any('API client call' in e or 'authStorage' in e or 'AI consent' in e for e in errors) else 'failed'),
    '',
]
report += errors or ['No static validation errors found.']
(ROOT / 'docs' / 'STATIC-VALIDATION-REPORT.txt').write_text('\n'.join(report) + '\n', encoding='utf-8')
print('\n'.join(report))
if errors:
    sys.exit(1)
