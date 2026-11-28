import { useCallback, useEffect, useMemo, useState } from 'react';
import { AppLayout } from './components/layout/AppLayout';
import { usePersistentState } from './hooks/usePersistentState';
import { api, authStorage } from './services/api/optipathApi';
import { normalizeFood } from './services/nutrition/foodLookupService';
import { sumNutrition } from './features/nutrition/mealCalculations';
import { localDateKey } from './utils/date';
import { ScreenRouter } from './pages/ScreenRouter';

const EMPTY_PROFILE = {
  id: '', name: '', email: '', role: '', age: '', sex: '', height: '', weight: '', bmi: '',
  goal: 'Maintain', diet: ['Balanced'], restrictions: '', activity: '',
};
const EMPTY_GOALS = { calories: 0, protein: 0, carbs: 0, fat: 0 };
const DEFAULT_UNITS = { energy: 'kcal', weight: 'kg', height: 'cm' };
const DEFAULT_APPEARANCE = { theme: 'Light', text: 'Default', contrast: false, reduced: true };
const DEFAULT_REMINDERS = { breakfast: false, lunch: false, dinner: false, activity: false, movement: false, calorie: false };

function mapProfile(data = {}, identity = {}) {
  const firstName = data.firstName ?? identity.firstName ?? '';
  const lastName = data.lastName ?? identity.lastName ?? '';
  return {
    ...EMPTY_PROFILE,
    id: data.id ?? data.userId ?? identity.id ?? identity.userId ?? '',
    name: data.fullName ?? data.name ?? identity.fullName ?? identity.name ?? ([firstName, lastName].filter(Boolean).join(' ') || ''),
    email: data.email ?? identity.email ?? '',
    role: data.role ?? data.roleName ?? identity.role ?? identity.roleName ?? '',
    age: data.age ?? '',
    sex: data.sex ?? '',
    height: data.heightCm ?? data.height ?? '',
    weight: data.weightKg ?? data.weight ?? '',
    bmi: data.bmi == null ? '' : String(data.bmi),
    goal: data.goal ?? data.goalType ?? EMPTY_PROFILE.goal,
    diet: Array.isArray(data.dietPreferences ?? data.diet) ? (data.dietPreferences ?? data.diet) : ((data.dietPreferences ?? data.diet) ? [data.dietPreferences ?? data.diet] : EMPTY_PROFILE.diet),
    restrictions: data.allergies ?? data.restrictions ?? '',
    activity: data.activityLevel ?? data.activity ?? '',
  };
}

function mapGoals(data = {}) {
  return {
    calories: Number(data.dailyCalorieTarget ?? data.calories ?? 0),
    protein: Number(data.proteinTargetGrams ?? data.protein ?? 0),
    carbs: Number(data.carbohydrateTargetGrams ?? data.carbs ?? 0),
    fat: Number(data.fatTargetGrams ?? data.fat ?? 0),
  };
}

function mapMeal(entry = {}) {
  return {
    id: String(entry.id ?? entry.mealEntryItemId ?? entry.mealItemId ?? ''),
    date: entry.date ?? entry.loggedDate ?? '',
    meal: entry.meal ?? entry.mealType ?? 'Snacks',
    name: entry.name ?? entry.foodName ?? '',
    foodId: entry.foodId ?? null,
    provider: entry.provider ?? entry.source ?? '',
    providerFoodId: entry.providerFoodId ?? null,
    serving: entry.serving ?? entry.servingDescription ?? '',
    servingGrams: Number(entry.servingGrams ?? 100),
    servings: Number(entry.servings ?? entry.quantity ?? 1),
    calories: Number(entry.calories ?? entry.energyKcal ?? 0),
    protein: Number(entry.protein ?? entry.proteinGrams ?? 0),
    carbs: Number(entry.carbs ?? entry.carbohydrateGrams ?? 0),
    fat: Number(entry.fat ?? entry.fatGrams ?? 0),
    time: entry.time ?? entry.loggedAtLabel ?? '',
    source: entry.source ?? entry.dataSource ?? '',
  };
}

function mapNotification(item = {}) {
  return {
    id: String(item.id ?? item.notificationId ?? ''),
    kind: item.kind ?? item.type ?? 'good',
    title: item.title ?? '',
    body: item.body ?? item.message ?? '',
    time: item.time ?? item.createdAtLabel ?? '',
    unread: Boolean(item.unread ?? (item.isRead === false)),
  };
}

function mapActivity(item = {}) {
  return {
    id: String(item.id ?? ''),
    type: item.type ?? item.activityType ?? 'Activity',
    durationMinutes: Number(item.durationMinutes ?? 0),
    estimatedCalories: Number(item.estimatedCalories ?? 0),
    steps: Number(item.steps ?? 0),
    date: item.date ?? '',
    notes: item.notes ?? '',
  };
}

export default function App() {
  const [screen, setScreen] = useState('login');
  const [activeTab, setActiveTab] = useState('home');
  const [profile, setProfile] = useState(EMPTY_PROFILE);
  const [goals, setGoals] = useState(EMPTY_GOALS);
  const [meals, setMeals] = useState([]);
  const [notifications, setNotifications] = useState([]);
  const [activity, setActivity] = useState([]);
  const [progressData, setProgressData] = useState(null);
  const [prefs, setPrefs] = useState(DEFAULT_REMINDERS);
  const [units, setUnits] = useState(DEFAULT_UNITS);
  const [appearance, setAppearance] = usePersistentState('opti_appearance', DEFAULT_APPEARANCE);
  const [pendingRegistration, setPendingRegistration] = useState(null);
  const [passwordResetToken, setPasswordResetToken] = useState('');
  const [scanImage, setScanImage] = useState('');
  const [scanFile, setScanFile] = useState(null);
  const [reviewItems, setReviewItems] = useState([]);
  const [savedMeal, setSavedMeal] = useState(null);
  const [editingMeal, setEditingMeal] = useState(null);
  const [manualDefaultMeal, setManualDefaultMeal] = useState('Lunch');
  const [manualEntryDate, setManualEntryDate] = useState(() => localDateKey());
  const [previousScreen, setPreviousScreen] = useState('home');
  const [settingsReturn, setSettingsReturn] = useState('settings');
  const [toast, setToast] = useState('');
  const [busy, setBusy] = useState(false);
  const [workspaceWarnings, setWorkspaceWarnings] = useState([]);

  const today = useMemo(() => localDateKey(), []);

  useEffect(() => {
    document.documentElement.dataset.theme = appearance.theme.toLowerCase();
    document.documentElement.dataset.text = appearance.text.toLowerCase();
    if (appearance.contrast) document.documentElement.dataset.contrast = 'true';
    else delete document.documentElement.dataset.contrast;
  }, [appearance]);

  useEffect(() => {
    if (!toast) return undefined;
    const timer = window.setTimeout(() => setToast(''), 3200);
    return () => window.clearTimeout(timer);
  }, [toast]);

  useEffect(() => {
    const handleUnauthorized = () => {
      setProfile(EMPTY_PROFILE);
      setGoals(EMPTY_GOALS);
      setMeals([]);
      setNotifications([]);
      setActivity([]);
      setScreen('login');
      setActiveTab('home');
      setToast('Your session has expired. Please sign in again.');
    };
    window.addEventListener('optipath:unauthorized', handleUnauthorized);
    return () => window.removeEventListener('optipath:unauthorized', handleUnauthorized);
  }, []);

  useEffect(() => {
    let active = true;
    async function restoreSession() {
      if (!authStorage.hasValidSession()) return;
      setBusy(true);
      try {
        const identity = await api.auth.me();
        if (!active) return;
        setProfile(mapProfile(identity));
        if (String(identity.role).toLowerCase() === 'member') {
          await loadWorkspace(identity);
          if (active) setScreen('home');
        } else if (active) {
          setScreen('role-workspace');
        }
      } catch {
        authStorage.clear();
        if (active) setScreen('login');
      } finally {
        if (active) setBusy(false);
      }
    }
    restoreSession();
    return () => { active = false; };
  }, []);

  async function loadWorkspace(identity = {}) {
    const todayKey = localDateKey();
    const requests = await Promise.allSettled([
      api.profile.get(),
      api.goals.get(),
      api.meals.list(todayKey),
      api.notifications.list(),
      api.activity.list(todayKey),
      api.preferences.get(),
      api.progress('week'),
    ]);
    const warningMessages = [];
    const [profileResult, goalsResult, mealsResult, notificationsResult, activityResult, preferencesResult, progressResult] = requests;

    if (profileResult.status === 'fulfilled') setProfile(mapProfile(profileResult.value, identity));
    else { setProfile(mapProfile(identity)); warningMessages.push(`Profile: ${profileResult.reason.message}`); }

    if (goalsResult.status === 'fulfilled') setGoals(mapGoals(goalsResult.value));
    else { setGoals(EMPTY_GOALS); warningMessages.push(`Goals: ${goalsResult.reason.message}`); }

    if (mealsResult.status === 'fulfilled') setMeals(mealsResult.value.map(mapMeal));
    else { setMeals([]); warningMessages.push(`Meal diary: ${mealsResult.reason.message}`); }

    if (notificationsResult.status === 'fulfilled') setNotifications(notificationsResult.value.map(mapNotification));
    else { setNotifications([]); warningMessages.push(`Notifications: ${notificationsResult.reason.message}`); }

    if (activityResult.status === 'fulfilled') setActivity(activityResult.value.map(mapActivity));
    else { setActivity([]); warningMessages.push(`Activity: ${activityResult.reason.message}`); }

    if (preferencesResult.status === 'fulfilled') {
      const value = preferencesResult.value || {};
      setPrefs({ ...DEFAULT_REMINDERS, ...(value.reminders || {}) });
      setUnits({ ...DEFAULT_UNITS, ...(value.units || {}) });
    } else {
      setPrefs(DEFAULT_REMINDERS);
      setUnits(DEFAULT_UNITS);
      warningMessages.push(`Preferences: ${preferencesResult.reason.message}`);
    }

    if (progressResult.status === 'fulfilled') setProgressData(progressResult.value);
    else { setProgressData(null); warningMessages.push(`Progress: ${progressResult.reason.message}`); }

    setWorkspaceWarnings(warningMessages);
    if (warningMessages.length) setToast('Signed in, but some account data could not be loaded. Check the API endpoints with your backend teammate.');
  }

  async function login(email, password) {
    setBusy(true);
    try {
      const result = await api.auth.login({ email, password });
      setProfile(mapProfile(result.user));
      if (String(result.user.role).toLowerCase() === 'member') {
        await loadWorkspace(result.user);
        setScreen('home');
        setActiveTab('home');
      } else {
        setScreen('role-workspace');
      }
      setToast(result.message || 'Welcome back to OptiPath.');
    } finally {
      setBusy(false);
    }
  }

  function beginSignup(credentials) {
    setPendingRegistration(credentials);
    setProfile({ ...EMPTY_PROFILE, email: credentials.email });
    setScreen('bmi');
  }

  function completeBmi(values) {
    setProfile((current) => ({ ...current, ...values }));
    setScreen('goal-selection');
  }

  async function finishOnboarding() {
    if (!pendingRegistration) {
      setToast('Your sign-up session is missing. Please start account creation again.');
      setScreen('signup');
      return;
    }
    const nameParts = String(profile.name || '').trim().split(/\s+/).filter(Boolean);
    if (nameParts.length < 2) {
      setToast('Please enter your first and last name.');
      setScreen('bmi');
      return;
    }
    setBusy(true);
    try {
      await api.auth.register({
        firstName: nameParts[0],
        lastName: nameParts.slice(1).join(' '),
        email: pendingRegistration.email,
        password: pendingRegistration.password,
        age: Number(profile.age),
        sex: profile.sex,
        heightCm: Number(profile.height),
        weightKg: Number(profile.weight),
        goalType: profile.goal,
        dietPreferences: profile.diet || [],
        allergies: profile.restrictions || '',
        activityLevel: profile.activity || 'Moderate',
        acceptedTerms: true,
      });
      // Registration creates the Member account; login is the token-issuing step shown in the lesson.
      const auth = await api.auth.login({ email: pendingRegistration.email, password: pendingRegistration.password });
      setPendingRegistration(null);
      await loadWorkspace(auth.user);
      setScreen('home');
      setActiveTab('home');
      setToast('Your OptiPath account has been created.');
    } catch (error) {
      setToast(error.message || 'Unable to create your account.');
      setScreen('diet-preference');
    } finally {
      setBusy(false);
    }
  }

  async function forgotPassword(email) {
    return api.auth.forgotPassword(email);
  }

  async function verifyResetCode(payload) {
    const result = await api.auth.verifyResetCode(payload);
    if (!result?.resetToken) throw new Error('The API did not return a password reset token. Check the VerifyResetCodeResponseDto contract.');
    setPasswordResetToken(result.resetToken);
  }

  async function resetPassword(newPassword) {
    if (!passwordResetToken) throw new Error('The password reset session has expired. Request a new code.');
    await api.auth.resetPassword({ resetToken: passwordResetToken, newPassword });
    setPasswordResetToken('');
  }

  async function logout() {
    setBusy(true);
    try { await api.auth.logout(); }
    catch (error) { setToast(error.message || 'Signed out locally.'); authStorage.clear(); }
    finally {
      setProfile(EMPTY_PROFILE); setGoals(EMPTY_GOALS); setMeals([]); setNotifications([]); setActivity([]);
      setScreen('login'); setActiveTab('home'); setBusy(false); setToast('You have been signed out.');
    }
  }

  function navigate(tab) {
    if (tab === 'scan') setManualEntryDate(localDateKey());
    setActiveTab(tab);
    setScreen(tab);
    setEditingMeal(null);
  }

  function openManual(meal = 'Lunch', item = null, date = localDateKey()) {
    setManualDefaultMeal(meal);
    setManualEntryDate(date || localDateKey());
    setEditingMeal(item);
    setPreviousScreen(screen);
    setScreen('manual-entry');
  }

  function handleFile(file) {
    if (!file) return;
    if (!file.type.startsWith('image/')) { setToast('Choose an image file to scan.'); return; }
    if (file.size > 10 * 1024 * 1024) { setToast('Choose an image smaller than 10 MB.'); return; }
    setScanFile(file);
    setScanImage(URL.createObjectURL(file));
  }

  async function startScan() {
    if (!scanFile) { setScreen('scan'); setToast('Take a photo or upload an image first.'); return; }
    setScreen('scanning');
    try {
      const result = await api.meals.scan(scanFile);
      const detected = Array.isArray(result?.items) ? result.items : [];
      if (!detected.length) throw new Error('No foods were identified. Try another photo or add the food manually.');
      setReviewItems(detected.map((food) => {
        const normalized = normalizeFood(food);
        return {
          ...normalized,
          servings: Number(food.servings ?? 1),
          baseCalories: normalized.calories,
          baseProtein: normalized.protein,
          baseCarbs: normalized.carbs,
          baseFat: normalized.fat,
        };
      }));
      setScreen('review');
    } catch (error) {
      setScreen('scan-error');
      setToast(error.message || 'The meal scanner is temporarily unavailable.');
    }
  }

  const loadProgress = useCallback(async (range = 'week') => {
    const value = await api.progress(range);
    setProgressData(value);
    return value;
  }, []);

  const refreshMeals = useCallback(async (date = localDateKey()) => {
    const entries = await api.meals.list(date);
    setMeals(entries.map(mapMeal));
  }, []);

  async function saveNewMeal(items, meal, totals) {
    setBusy(true);
    try {
      const payload = {
        date: manualEntryDate || localDateKey(),
        meal,
        items: items.map((food) => ({
          foodId: food.foodId ?? food.nutritionFoodId ?? null,
          provider: food.provider ?? food.source ?? 'Member-entered',
          providerFoodId: food.providerFoodId ?? null,
          barcode: food.barcode ?? null,
          servingGrams: Number(food.servingGrams ?? 100),
          name: food.name,
          serving: food.serving,
          servings: Number(food.servings ?? 1),
          calories: Number(food.calories ?? 0),
          protein: Number(food.protein ?? 0),
          carbs: Number(food.carbs ?? 0),
          fat: Number(food.fat ?? 0),
          source: food.source || 'Nutrition database',
          reviewedByMember: true,
        })),
      };
      const persisted = await api.meals.create(payload);
      // POST success means the server committed the meal. A later GET failure must not
      // tell the member to retry and accidentally create a duplicate entry.
      setSavedMeal({ meal, items, totals, date: payload.date, id: persisted?.id ?? persisted?.mealEntryId ?? null });
      setScreen('saved');
      setActiveTab('diary');
      try {
        await refreshMeals(payload.date);
        setToast('Meal saved to your OptiPath diary.');
      } catch (refreshError) {
        setToast(`Meal was saved, but the diary could not refresh: ${refreshError.message}`);
      }
      return true;
    } catch (error) { setToast(error.message || 'Unable to save this meal.'); return false; }
    finally { setBusy(false); }
  }

  async function saveScanMeal() {
    const totals = sumNutrition(reviewItems);
    const saved = await saveNewMeal(reviewItems, manualDefaultMeal || 'Lunch', totals);
    if (saved) {
      setScanFile(null);
      setScanImage('');
    }
  }

  async function deleteMeal(id, date = localDateKey()) {
    if (!window.confirm('Delete this food entry from your diary?')) return;
    try {
      await api.meals.remove(id);
      try { await refreshMeals(date); setToast('Food entry deleted.'); }
      catch (refreshError) { setToast(`Food entry was deleted, but the diary could not refresh: ${refreshError.message}`); }
    } catch (error) { setToast(error.message || 'Unable to delete this food entry.'); }
  }

  async function updateMeal(values) {
    if (!editingMeal?.id) return;
    try {
      await api.meals.update(editingMeal.id, {
        name: values.name,
        meal: values.meal,
        serving: values.serving,
        servings: Number(values.servings ?? editingMeal.servings ?? 1),
        servingGrams: Number(values.servingGrams ?? editingMeal.servingGrams ?? 100),
        foodId: values.foodId ?? editingMeal.foodId ?? null,
        provider: values.provider ?? editingMeal.provider ?? '',
        providerFoodId: values.providerFoodId ?? editingMeal.providerFoodId ?? null,
        calories: Number(values.calories),
        protein: Number(values.protein),
        carbs: Number(values.carbs),
        fat: Number(values.fat),
      });
      setEditingMeal(null);
      setScreen('diary');
      try { await refreshMeals(editingMeal.date || localDateKey()); setToast('Food entry updated.'); }
      catch (refreshError) { setToast(`Food entry was updated, but the diary could not refresh: ${refreshError.message}`); }
    } catch (error) { setToast(error.message || 'Unable to update this food entry.'); }
  }

  async function saveProfile() {
    try {
      const firstName = String(profile.name || '').trim().split(/\s+/)[0] || '';
      const lastName = String(profile.name || '').trim().split(/\s+/).slice(1).join(' ');
      const result = await api.profile.update({
        firstName, lastName, age: Number(profile.age) || null, sex: profile.sex,
        heightCm: Number(profile.height) || null, weightKg: Number(profile.weight) || null,
        activityLevel: profile.activity, goalType: profile.goal,
        dietPreferences: profile.diet || [], allergies: profile.restrictions || '',
      });
      setProfile(mapProfile(result, profile));
      setToast('Profile updated.');
      setScreen('profile');
    } catch (error) { setToast(error.message || 'Unable to update your profile.'); }
  }

  async function saveGoals() {
    try {
      const [goalResult, profileResult] = await Promise.all([
        api.goals.update({
          dailyCalorieTarget: Number(goals.calories),
          proteinTargetGrams: Number(goals.protein),
          carbohydrateTargetGrams: Number(goals.carbs),
          fatTargetGrams: Number(goals.fat),
        }),
        api.profile.update({ goalType: profile.goal, dietPreferences: profile.diet || [], allergies: profile.restrictions || '' }),
      ]);
      setGoals(mapGoals(goalResult)); setProfile(mapProfile(profileResult, profile));
      setToast('Nutrition goals saved.'); setScreen(settingsReturn);
    } catch (error) { setToast(error.message || 'Unable to save your nutrition goals.'); }
  }

  async function savePreferences() {
    try {
      await api.preferences.update({ reminders: prefs, units });
      setToast('Preferences saved.'); setScreen('settings');
    } catch (error) { setToast(error.message || 'Unable to save preferences.'); }
  }

  async function saveGoalsOnly() {
    try {
      const [goalResult] = await Promise.all([
        api.goals.update({ dailyCalorieTarget: Number(goals.calories), proteinTargetGrams: Number(goals.protein), carbohydrateTargetGrams: Number(goals.carbs), fatTargetGrams: Number(goals.fat) }),
        api.preferences.update({ units }),
      ]);
      setGoals(mapGoals(goalResult)); setToast('Nutrition targets and units saved.'); setScreen('settings');
    } catch (error) { setToast(error.message || 'Unable to save nutrition targets.'); }
  }

  async function markRead(id) {
    try {
      await api.notifications.markRead(id);
      setNotifications((current) => current.map((item) => item.id === id ? { ...item, unread: false } : item));
    } catch (error) { setToast(error.message || 'Unable to update notification.'); }
  }

  async function exportDiary() {
    try {
      const blob = await api.reports.exportDiary(`?from=${today}&to=${today}`);
      const url = URL.createObjectURL(blob);
      const anchor = document.createElement('a'); anchor.href = url; anchor.download = `optipath-food-diary-${today}.csv`; anchor.click();
      URL.revokeObjectURL(url);
      setToast('Your diary export has been downloaded.');
    } catch (error) { setToast(error.message || 'Unable to export your diary.'); }
  }

  async function submitFeedback(payload) {
    await api.feedback(payload);
    setToast('Thank you. Your feedback has been submitted.');
  }

  async function requestDeletion() {
    const confirmed = window.confirm('Submit a request to delete your OptiPath account data? This request will be reviewed by the application administrator.');
    if (!confirmed) return;
    try { await api.privacy.requestDeletion({ reason: 'Member requested account data deletion.' }); setToast('Your data deletion request has been submitted.'); }
    catch (error) { setToast(error.message || 'Unable to submit the deletion request.'); }
  }

  async function addActivity(payload) {
    try {
      await api.activity.create({ ...payload, date: localDateKey() });
      try {
        const rows = await api.activity.list(localDateKey());
        setActivity(rows.map(mapActivity));
        setToast('Activity saved.');
      } catch (refreshError) {
        setToast(`Activity was saved, but the activity list could not refresh: ${refreshError.message}`);
      }
    } catch (error) { setToast(error.message || 'Unable to save activity.'); }
  }

  const isAuth = ['login', 'signup', 'forgot-password', 'verify-code', 'reset-password', 'role-workspace'].includes(screen);
  const isOnboarding = ['bmi', 'goal-selection', 'diet-preference'].includes(screen);
  const noBottom = isAuth || isOnboarding || screen === 'notifications';

  const page = <ScreenRouter
    screen={screen} setScreen={setScreen} profile={profile} setProfile={setProfile}
    goals={goals} setGoals={setGoals} meals={meals} notifications={notifications} prefs={prefs} setPrefs={setPrefs}
    units={units} setUnits={setUnits} appearance={appearance} setAppearance={setAppearance}
    scanImage={scanImage} onFile={handleFile} onAnalyze={startScan}
    reviewItems={reviewItems} setReviewItems={setReviewItems} savedMeal={savedMeal}
    editingMeal={editingMeal} setEditingMeal={setEditingMeal} manualDefaultMeal={manualDefaultMeal}
    previousScreen={previousScreen} setPreviousScreen={setPreviousScreen}
    settingsReturn={settingsReturn} setSettingsReturn={setSettingsReturn}
    toast={toast} setToast={setToast} navigate={navigate} login={login} beginSignup={beginSignup}
    forgotPassword={forgotPassword} verifyResetCode={verifyResetCode} resetPassword={resetPassword}
    completeBmi={completeBmi} finishOnboarding={finishOnboarding}
    openManual={openManual} saveNewMeal={saveNewMeal} saveScanMeal={saveScanMeal}
    deleteMeal={deleteMeal} updateMeal={updateMeal} markRead={markRead} exportDiary={exportDiary} loadMealsForDate={refreshMeals}
    saveProfile={saveProfile} saveGoals={saveGoals} saveGoalsOnly={saveGoalsOnly} savePreferences={savePreferences}
    logout={logout} activity={activity} addActivity={addActivity} workspaceWarnings={workspaceWarnings}
    progressData={progressData} loadProgress={loadProgress}
    submitFeedback={submitFeedback} requestDeletion={requestDeletion}
  />;

  const tabForScreen = ['home', 'diary', 'scan', 'progress', 'profile'].includes(screen) ? screen
    : (['review', 'scanning', 'scan-error'].includes(screen) ? 'scan' : screen === 'manual-entry' ? 'diary'
      : ['notifications', 'alert', 'activity'].includes(screen) ? 'home'
        : ['settings', 'goals-settings', 'reminders', 'units', 'appearance', 'privacy', 'help', 'edit-profile', 'logout'].includes(screen) ? 'profile' : activeTab);

  return <AppLayout noBottom={noBottom} theme={appearance.theme} contrast={appearance.contrast} textSize={appearance.text}
    activeTab={tabForScreen} onNavigate={navigate} isScanning={screen === 'scanning'} toast={toast}>
    {busy && isAuth ? <div className="main-screen auth-loading" aria-live="polite">Connecting securely to OptiPath…</div> : page}
  </AppLayout>;
}
