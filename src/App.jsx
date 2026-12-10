import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AppLayout } from './components/layout/AppLayout';
import { usePersistentState } from './hooks/usePersistentState';
import { api, authStorage } from './services/api/optipathApi';
import { normalizeFood } from './services/nutrition/foodLookupService';
import { sumNutrition } from './features/nutrition/mealCalculations';
import { localDateKey } from './utils/date';
import { ScreenRouter } from './pages/ScreenRouter';
import { mapNotification } from './features/notifications/notificationUtils.js';
import { ConnectionLoader } from './components/ui/ConnectionLoader.jsx';
import { UnitsProvider } from './features/settings/UnitsProvider.jsx';
import { DEFAULT_APPEARANCE_PREFERENCES, normalizeAppearancePreferences, mergeAppearancePreferences } from './features/settings/appearancePreferences.js';

const EMPTY_PROFILE = {
  id: '', name: '', email: '', age: '', sex: '', height: '', weight: '', bmi: '',
  goal: 'Maintain', diet: ['Balanced'], restrictions: '', activity: '',
  profilePhoto: '',
};
const EMPTY_GOALS = { calories: 0, protein: 0, carbs: 0, fat: 0 };
const DEFAULT_UNITS = { energy: 'kcal', weight: 'kg', height: 'cm' };
const DEFAULT_APPEARANCE = DEFAULT_APPEARANCE_PREFERENCES;
const normalizeAppearance = normalizeAppearancePreferences;
const DEFAULT_REMINDERS = { breakfast: false, lunch: false, dinner: false, activity: false, movement: false, calorie: false, hydration: false };
const DEFAULT_PRIVACY = { showEmailOnProfile: true, includeMetricsInExport: false };
const EMPTY_WELLNESS = { steps: 0, stepGoal: 8000, waterMl: 0, sleepMinutes: 0, movementBreaks: 0, movementBreakGoal: 6 };

function mapProfile(data = {}, identity = {}) {
  const firstName = data.firstName ?? identity.firstName ?? '';
  const lastName = data.lastName ?? identity.lastName ?? '';
  return {
    ...EMPTY_PROFILE,
    id: data.id ?? data.userId ?? identity.id ?? identity.userId ?? '',
    name: data.fullName ?? data.name ?? identity.fullName ?? identity.name ?? ([firstName, lastName].filter(Boolean).join(' ') || ''),
    email: data.email ?? identity.email ?? '',
    age: data.age ?? '',
    sex: data.sex ?? '',
    height: data.heightCm ?? data.height ?? '',
    weight: data.weightKg ?? data.weight ?? '',
    bmi: data.bmi == null ? '' : String(data.bmi),
    goal: data.goal ?? data.goalType ?? EMPTY_PROFILE.goal,
    diet: Array.isArray(data.dietPreferences ?? data.diet) ? (data.dietPreferences ?? data.diet) : ((data.dietPreferences ?? data.diet) ? [data.dietPreferences ?? data.diet] : EMPTY_PROFILE.diet),
    restrictions: data.allergies ?? data.restrictions ?? '',
    activity: data.activityLevel ?? data.activity ?? '',
    profilePhoto: data.profilePhoto ?? identity.profilePhoto ?? '',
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

function mapActivity(item = {}) {
  return {
    id: String(item.id ?? ''),
    activityType: item.type ?? item.activityType ?? 'Activity',
    customActivityName: item.customActivityName ?? null,
    type: item.customActivityName || item.type || item.activityType || 'Activity',
    durationMinutes: Number(item.durationMinutes ?? 0),
    estimatedCalories: item.estimatedCalories == null ? null : Number(item.estimatedCalories),
    intensity: item.intensity ?? null,
    metValue: item.metValue == null ? null : Number(item.metValue),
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
  const [notificationsError, setNotificationsError] = useState('');
  const [notificationsLoading, setNotificationsLoading] = useState(false);
  const [activity, setActivity] = useState([]);
  const [wellness, setWellness] = useState(EMPTY_WELLNESS);
  const [privacy, setPrivacy] = useState(DEFAULT_PRIVACY);
  const [progressData, setProgressData] = useState(null);
  const [prefs, setPrefs] = useState(DEFAULT_REMINDERS);
  const [units, setUnits] = useState(DEFAULT_UNITS);
  const [appearance, setAppearanceState] = usePersistentState('opti_appearance', DEFAULT_APPEARANCE);
  const setAppearance = useCallback((nextAppearance) => {
    setAppearanceState((current) => normalizeAppearance(typeof nextAppearance === 'function' ? nextAppearance(current) : nextAppearance));
  }, []);
  const appearanceRef = useRef(appearance);
  useEffect(() => { appearanceRef.current = appearance; }, [appearance]);
  const [pendingRegistration, setPendingRegistration] = useState(null);
  const [verificationNotice, setVerificationNotice] = useState('Check your inbox for the 6-digit verification code.');
  const [passwordResetToken, setPasswordResetToken] = useState('');
  const [scanImage, setScanImage] = useState('');
  const [scanFile, setScanFile] = useState(null);
  const [pendingScanId, setPendingScanId] = useState(null);
  const [scanError, setScanError] = useState('');
  const scanAbortRef = useRef(null);
  const [scanSource, setScanSource] = useState('Upload');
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
    const safeAppearance = normalizeAppearance(appearance);
    document.documentElement.dataset.theme = safeAppearance.theme.toLowerCase();
    document.documentElement.dataset.text = safeAppearance.text.toLowerCase();
    const themeColor = document.querySelector('meta[name="theme-color"]');
    if (themeColor) themeColor.setAttribute('content', safeAppearance.theme === 'Dark' ? '#0b130f' : '#f3f7f2');
    if (safeAppearance.contrast) document.documentElement.dataset.contrast = 'true';
    else delete document.documentElement.dataset.contrast;
    if (safeAppearance.theme !== appearance.theme) setAppearance(safeAppearance);
  }, [appearance, setAppearance]);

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
      setWellness(EMPTY_WELLNESS);
      setScreen('login');
      setActiveTab('home');
      setToast('Your session has expired. Please sign in again.');
    };
    window.addEventListener('optipath:unauthorized', handleUnauthorized);
    return () => window.removeEventListener('optipath:unauthorized', handleUnauthorized);
  }, []);

  const loadWorkspace = useCallback(async (identity = {}) => {
    const todayKey = localDateKey();
    const workspaceRequests = [
      () => api.profile.get(),
      () => api.goals.get(),
      () => api.meals.list(todayKey),
      () => api.notifications.list(Intl.DateTimeFormat().resolvedOptions().timeZone),
      () => api.activity.list(todayKey),
      () => api.preferences.get(),
      () => api.progress.get('week', Intl.DateTimeFormat().resolvedOptions().timeZone),
      () => api.wellness.get(todayKey),
    ];
    const requests = [];
    for (let index = 0; index < workspaceRequests.length; index += 3) {
      const batch = await Promise.allSettled(workspaceRequests.slice(index, index + 3).map((request) => request()));
      requests.push(...batch);
    }
    const warningMessages = [];
    const [profileResult, goalsResult, mealsResult, notificationsResult, activityResult, preferencesResult, progressResult, wellnessResult] = requests;

    if (profileResult.status === 'fulfilled') setProfile(mapProfile(profileResult.value, identity));
    else { setProfile(mapProfile(identity)); warningMessages.push(`Profile: ${profileResult.reason.message}`); }

    if (goalsResult.status === 'fulfilled') setGoals(mapGoals(goalsResult.value));
    else { setGoals(EMPTY_GOALS); warningMessages.push(`Goals: ${goalsResult.reason.message}`); }

    if (mealsResult.status === 'fulfilled') setMeals(mealsResult.value.map(mapMeal));
    else { setMeals([]); warningMessages.push(`Meal diary: ${mealsResult.reason.message}`); }

    if (notificationsResult.status === 'fulfilled') {
      setNotifications(notificationsResult.value.map(mapNotification));
      setNotificationsError('');
    } else {
      setNotificationsError(notificationsResult.reason.message || 'Unable to load notifications.');
      warningMessages.push(`Notifications: ${notificationsResult.reason.message}`);
    }

    if (activityResult.status === 'fulfilled') setActivity(activityResult.value.map(mapActivity));
    else { setActivity([]); warningMessages.push(`Activity: ${activityResult.reason.message}`); }

    if (preferencesResult.status === 'fulfilled') {
      const value = preferencesResult.value || {};
      setPrefs({ ...DEFAULT_REMINDERS, ...(value.reminders || {}) });
      setUnits({ ...DEFAULT_UNITS, ...(value.units || {}) });
      const serverAppearance = value.appearance && typeof value.appearance === 'object' ? value.appearance : {};
      setAppearance(mergeAppearancePreferences(appearanceRef.current, serverAppearance));
      setPrivacy({ ...DEFAULT_PRIVACY, ...(value.privacy || {}) });
    } else {
      setPrefs(DEFAULT_REMINDERS);
      setUnits(DEFAULT_UNITS);
      setAppearance(normalizeAppearance(appearanceRef.current));
      setPrivacy(DEFAULT_PRIVACY);
      warningMessages.push(`Preferences: ${preferencesResult.reason.message}`);
    }

    if (progressResult.status === 'fulfilled') setProgressData(progressResult.value);
    else { setProgressData(null); warningMessages.push(`Progress: ${progressResult.reason.message}`); }

    if (wellnessResult.status === 'fulfilled') setWellness({ ...EMPTY_WELLNESS, ...(wellnessResult.value || {}) });
    else { setWellness(EMPTY_WELLNESS); warningMessages.push(`Daily wellness: ${wellnessResult.reason.message}`); }

    setWorkspaceWarnings(warningMessages);
    if (warningMessages.length) setToast('Signed in, but some account data could not be loaded. Check that the backend API is running and review its logs.');
  }, [setAppearance]);

  useEffect(() => {
    let active = true;
    async function restoreSession() {
      if (!authStorage.hasValidSession()) return;
      setBusy(true);
      let identity;
      try {
        identity = await api.auth.me();
      } catch (error) {
        if (!active) return;
        if (error?.status === 401) {
          authStorage.clear();
          setScreen('login');
          return;
        }
        identity = authStorage.getUser() || {};
        setProfile(mapProfile(identity));
        setToast('Could not verify your saved session because the API is temporarily unavailable. You remain signed in; retry when the backend is available.');
      }

      if (!active) return;
      if (identity) setProfile(mapProfile(identity));
      try {
        await loadWorkspace(identity || {});
      } catch (error) {
        if (active) {
          setWorkspaceWarnings([`Workspace: ${error?.message || 'Account data could not be loaded.'}`]);
          setToast('You remain signed in, but account data could not be loaded. Check the backend API and retry.');
        }
      }
      if (!authStorage.hasValidSession()) return;
      if (active) { setScreen('home'); setActiveTab('home'); }
    }
    restoreSession().finally(() => {
      if (active) setBusy(false);
    });
    return () => { active = false; };
  }, [loadWorkspace]);

  async function login(email, password) {
    setBusy(true);
    try {
      const result = await api.auth.login({ email, password });
      setProfile(mapProfile(result.user));
      await loadWorkspace(result.user);
      setScreen('home');
      setActiveTab('home');
      setToast(result.message || 'Welcome back to OptiPath.');
    } catch (error) {
      if (error?.code === 'INVALID_CREDENTIALS' || error?.status === 401) {
        setToast('The email or password is incorrect. Please try again.');
        return null;
      }
      throw error;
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
    const fullName = String(profile.name || '').trim().replace(/\s+/g, ' ');
    if (fullName.length < 2 || fullName.length > 120) {
      setToast('Please enter a name between 2 and 120 characters.');
      setScreen('bmi');
      return;
    }

    setBusy(true);
    try {
      const registrationResult = await api.auth.register({
        fullName,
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
      setVerificationNotice(registrationResult?.message || `Check ${pendingRegistration.email} for your verification code.`);
      setScreen('verify-email');
      setToast(registrationResult?.deliveryStatus === 'pending' ? 'Your account was created, but email delivery needs attention.' : 'Your account was created. Continue with email verification.');
    } catch (error) {
      setToast(error.message || 'Unable to create your account.');
      setScreen('diet-preference');
    } finally {
      setBusy(false);
    }
  }

  async function verifyEmailCode(payload) {
    await api.auth.verifyEmailCode(payload);
    return { verified: true };
  }

  async function continueAfterVerification(email, password) {
    const pendingEmail = String(pendingRegistration?.email || '').trim().toLowerCase();
    const verifiedEmail = String(email || '').trim().toLowerCase();
    const credentials = pendingRegistration && pendingEmail === verifiedEmail
      ? pendingRegistration
      : { email, password };

    if (!credentials?.email || !credentials?.password) {
      setScreen('login');
      setToast('Your email is verified. Sign in to continue.');
      return;
    }

    await login(credentials.email, credentials.password);
    setPendingRegistration(null);
    setToast('Your email is verified and your OptiPath account is ready.');
  }

  async function resendEmailVerification(email) {
    return api.auth.resendEmailVerification(email);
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
      setProfile(EMPTY_PROFILE); setGoals(EMPTY_GOALS); setMeals([]); setNotifications([]); setActivity([]); setWellness(EMPTY_WELLNESS);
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
    setPendingScanId(null);
    setManualDefaultMeal(meal);
    setManualEntryDate(date || localDateKey());
    setEditingMeal(item);
    setPreviousScreen(screen);
    setScreen('manual-entry');
  }

  function handleFile(file, source = 'Upload') {
    if (!file) return;
    if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) { setToast('Choose a JPG, PNG, or WebP image.'); return; }
    if (file.size > 8 * 1024 * 1024) { setToast('Choose an image smaller than 8 MB.'); return; }
    setScanFile(file);
    setScanSource(source === 'Camera' ? 'Camera' : 'Upload');
    setScanError('');
    setScanImage((previous) => { if (previous) URL.revokeObjectURL(previous); return URL.createObjectURL(file); });
  }

  // Lets the member stop waiting. This is a user action, not a timeout: the request is otherwise
  // allowed to run for as long as the server takes to answer.
  function cancelScan() { scanAbortRef.current?.abort(); }

  async function startScan(aiConsent = false) {
    if (aiConsent !== true) { setToast('Please review and accept the food-image analysis notice before scanning.'); return; }
    if (!scanFile) { setScreen('scan'); setToast('Take a photo or upload an image first.'); return; }
    setScanError('');
    setPendingScanId(null);
    setScreen('scanning');
    const controller = new AbortController();
    scanAbortRef.current = controller;
    try {
      const result = await api.meals.scan(scanFile, scanSource, { aiConsent, signal: controller.signal });
      const detected = Array.isArray(result?.items) ? result.items : [];
      setPendingScanId(result?.scanId ?? null);
      if (!detected.length) throw new Error('No foods were identified. Try another photo or add the food manually.');
      const reviewSessionId = result?.scanId ?? `scan-${Date.now()}`;
      setReviewItems(detected.map((food, index) => {
        const normalized = normalizeFood(food);
        return {
          ...normalized,
          reviewId: `${reviewSessionId}-${index}`,
          servings: Number(food.servings ?? 1),
          baseCalories: normalized.calories,
          baseProtein: normalized.protein,
          baseCarbs: normalized.carbs,
          baseFat: normalized.fat,
        };
      }));
      setScreen('review');
    } catch (error) {
      setPendingScanId(null);
      if (error?.name === 'AbortError') { setScreen('scan'); setToast('Scan cancelled. Your photo is still selected.'); return; }
      let msg = error.message || 'The meal scanner is temporarily unavailable.';
      if (error.status === 429) {
        msg = 'You have scanned too many meals in a short time. Wait a few minutes and try again.';
      } else if (error.status === 501) {
        msg = 'Meal scanning is not available yet. You can add your meal manually instead.';
      } else if (error.status === 502 || error.status === 504) {
        msg = "Oops! We're having trouble scanning right now. Your meal wasn't added. Please try again or add it manually.";
      }
      setScanError(msg);
      setScreen('scan-error');
    } finally {
      scanAbortRef.current = null;
    }
  }

  const loadProgress = useCallback(async (range = 'week') => {
    const value = await api.progress.get(range, Intl.DateTimeFormat().resolvedOptions().timeZone);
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
        timeZone: Intl.DateTimeFormat().resolvedOptions().timeZone,
        meal,
        scanId: pendingScanId,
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
      setSavedMeal({ meal, items, totals, date: payload.date, id: persisted?.id ?? persisted?.mealId ?? null });
      setPendingScanId(null);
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
      setPendingScanId(null);
    }
  }

  async function deleteMeal(id, date = localDateKey()) {
    if (!window.confirm('Delete this food entry from your diary?')) return false;
    try {
      await api.meals.remove(id);
      try { await refreshMeals(date); setToast('Food entry deleted.'); }
      catch (refreshError) { setToast(`Food entry was deleted, but the diary could not refresh: ${refreshError.message}`); }
      return true;
    } catch (error) { setToast(error.message || 'Unable to delete this food entry.'); return false; }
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

  async function saveProfile(nextProfile = profile, photoChanges = {}) {
    try {
      const firstName = String(nextProfile.name || '').trim().split(/\s+/)[0] || '';
      const lastName = String(nextProfile.name || '').trim().split(/\s+/).slice(1).join(' ');
      const result = await api.profile.update({
        firstName, lastName, age: Number(nextProfile.age) || null, sex: nextProfile.sex,
        heightCm: Number(nextProfile.height) || null, weightKg: Number(nextProfile.weight) || null,
        activityLevel: nextProfile.activity, goalType: nextProfile.goal,
        dietPreferences: nextProfile.diet || [], allergies: nextProfile.restrictions || '',
      });
      let profileData = result;
      if (photoChanges.photoFile) {
        const savedPhoto = await api.profile.uploadPhoto(photoChanges.photoFile);
        profileData = { ...result, profilePhoto: savedPhoto?.profilePhoto ?? result.profilePhoto };
      } else if (photoChanges.removePhoto) {
        await api.profile.removePhoto();
        profileData = { ...result, profilePhoto: '' };
      }
      setProfile(mapProfile(profileData, nextProfile));
      setToast('Profile updated.');
      setScreen('profile');
      return true;
    } catch (error) {
      setToast(error.message || 'Unable to update your profile.');
      return false;
    }
  }

  async function requestEmailChange(email) {
    try {
      const result = await api.auth.requestEmailChange(email);
      setToast(result.message || 'Check the new email address for a verification code.');
      return true;
    } catch (error) {
      setToast(error.message || 'Unable to request an email change.');
      return false;
    }
  }

  async function verifyEmailChange(email, code) {
    try {
      const result = await api.auth.verifyEmailChange(email, code);
      const user = authStorage.getUser() || {};
      authStorage.setUser({ ...user, email: result.email });
      setProfile((current) => ({ ...current, email: result.email }));
      setToast(result.message || 'Email updated and verified.');
      return true;
    } catch (error) {
      setToast(error.message || 'Unable to verify the new email address.');
      return false;
    }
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
      await api.preferences.update({ reminders: prefs, units, appearance, privacy });
      setToast('Preferences saved.'); setScreen('settings');
    } catch (error) { setToast(error.message || 'Unable to save preferences.'); }
  }

  async function saveGoalsOnly(nextUnits = units, nextGoals = goals) {
    const changedUnits = Object.fromEntries(Object.entries(nextUnits).filter(([key, value]) => value !== units[key]));
    const targetsChanged = ['calories', 'protein', 'carbs', 'fat'].some((key) => Number(nextGoals[key]) !== Number(goals[key]));
    if (!Object.keys(changedUnits).length && !targetsChanged) {
      setToast('No changes to apply.');
      setScreen('settings');
      return;
    }

    const targetPayload = {
      dailyCalorieTarget: Number(nextGoals.calories),
      proteinTargetGrams: Number(nextGoals.protein),
      carbohydrateTargetGrams: Number(nextGoals.carbs),
      fatTargetGrams: Number(nextGoals.fat),
    };
    const [savedPreferences, savedTargets] = await Promise.all([
      Object.keys(changedUnits).length
        ? api.preferences.update({ units: changedUnits })
        : Promise.resolve(null),
      targetsChanged ? api.goals.update(targetPayload) : Promise.resolve(null),
    ]);

    if (Object.keys(changedUnits).length) {
      const savedUnits = savedPreferences?.units || (await api.preferences.get())?.units;
      if (!savedUnits || Object.entries(changedUnits).some(([key, value]) => savedUnits[key] !== value)) {
        throw new Error('The server did not confirm saving your unit preferences. Please try again.');
      }
      setUnits({ ...units, ...savedUnits });
    }

    if (targetsChanged) {
      const confirmedGoals = mapGoals(savedTargets);
      if (['calories', 'protein', 'carbs', 'fat'].some((key) => confirmedGoals[key] !== Number(nextGoals[key]))) {
        throw new Error('The server did not confirm saving all nutrition targets. Please try again.');
      }
      setGoals(confirmedGoals);
    }

    setToast('Units and nutrition targets saved.');
    setScreen('settings');
  }

  async function saveAppearance() {
    try {
      const nextAppearance = normalizeAppearance(appearance);
      const saved = await api.preferences.update({ appearance: nextAppearance, privacy });
      setAppearance(normalizeAppearance(saved?.appearance || nextAppearance));
      if (saved?.privacy) setPrivacy({ ...DEFAULT_PRIVACY, ...saved.privacy });
      setToast('Appearance and accessibility preferences saved.');
      setScreen('settings');
    } catch (error) { setToast(error.message || 'Unable to save appearance preferences.'); }
  }

  async function savePrivacy(nextPrivacy = privacy) {
    const savedPrivacy = { ...DEFAULT_PRIVACY, ...nextPrivacy };
    try {
      await api.preferences.update({ privacy: savedPrivacy, appearance, units, reminders: prefs });
      setPrivacy(savedPrivacy);
      setToast('Privacy preferences saved.');
      setScreen(settingsReturn || 'settings');
    } catch (error) { setToast(error.message || 'Unable to save privacy preferences.'); }
  }

  async function updateWellness(payload) {
    try {
      const result = await api.wellness.update({ date: localDateKey(), timeZone: Intl.DateTimeFormat().resolvedOptions().timeZone, ...payload });
      setWellness({ ...EMPTY_WELLNESS, ...result });
      setToast('Daily activity and wellness updated.');
      return true;
    } catch (error) {
      setToast(error.message || 'Unable to update daily wellness.');
      return false;
    }
  }

  async function refreshNotifications() {
    setNotificationsLoading(true);
    setNotificationsError('');
    try {
      const rows = await api.notifications.list(Intl.DateTimeFormat().resolvedOptions().timeZone);
      setNotifications(rows.map(mapNotification));
    } catch (error) {
      setNotificationsError(error.message || 'Unable to load notifications.');
    } finally {
      setNotificationsLoading(false);
    }
  }

  function openNotifications(from = 'home') {
    setPreviousScreen(from);
    setScreen('notifications');
    void refreshNotifications();
  }

  async function markRead(id, notification) {
    const wasUnread = notifications.find((item) => item.id === id)?.unread;
    setNotifications((current) => current.map((item) => item.id === id ? { ...item, unread: false } : item));
    try {
      await api.notifications.markRead(id);
    } catch (error) {
      if (wasUnread) setNotifications((current) => current.map((item) => item.id === id ? { ...item, unread: true } : item));
      setToast(error.message || 'Unable to update notification.');
      return;
    }
    if (notification?.kind === 'alert' || notification?.title?.startsWith('Time for ')) setScreen('diary');
    else if (notification?.title?.toLowerCase().includes('move') || notification?.kind === 'water') setScreen('activity');
  }

  async function dismissNotification(id) {
    const index = notifications.findIndex((item) => item.id === id);
    const dismissed = notifications[index];
    setNotifications((current) => current.filter((item) => item.id !== id));
    try {
      await api.notifications.dismiss(id);
    } catch (error) {
      if (dismissed) setNotifications((current) => {
        if (current.some((item) => item.id === id)) return current;
        const restored = [...current];
        restored.splice(Math.min(index, restored.length), 0, dismissed);
        return restored;
      });
      setToast(error.message || 'Unable to dismiss notification.');
    }
  }

  async function exportDiary(nextPrivacy = privacy) {
    const exportPrivacy = { ...DEFAULT_PRIVACY, ...nextPrivacy };
    try {
      // Persist the current export preference first so the downloaded file reflects the visible toggle state.
      await api.preferences.update({ privacy: exportPrivacy, appearance, units, reminders: prefs });
      setPrivacy(exportPrivacy);
      const blob = await api.privacy.exportData();
      const url = URL.createObjectURL(blob);
      const anchor = document.createElement('a');
      anchor.href = url;
      anchor.download = `optipath-personal-data-${today}.json`;
      anchor.style.display = 'none';
      document.body.appendChild(anchor);
      anchor.click();
      anchor.remove();
      window.setTimeout(() => URL.revokeObjectURL(url), 1000);
      setToast('Your OptiPath data export has been downloaded.');
    } catch (error) { setToast(error.message || 'Unable to export your diary.'); }
  }

  async function deleteAccount(payload) {
    await api.privacy.deleteAccount(payload);

    // The API has deleted this authenticated account. Clear its browser session and
    // account-scoped UI state immediately; never try to call the normal logout route.
    scanAbortRef.current?.abort();
    scanAbortRef.current = null;
    if (typeof scanImage === 'string' && scanImage.startsWith('blob:')) {
      URL.revokeObjectURL(scanImage);
    }
    authStorage.clear();

    setProfile(EMPTY_PROFILE);
    setGoals(EMPTY_GOALS);
    setMeals([]);
    setNotifications([]);
    setNotificationsError('');
    setActivity([]);
    setWellness(EMPTY_WELLNESS);
    setPrivacy(DEFAULT_PRIVACY);
    setPrefs(DEFAULT_REMINDERS);
    setUnits(DEFAULT_UNITS);
    setAppearance(DEFAULT_APPEARANCE);
    setProgressData(null);
    setWorkspaceWarnings([]);
    setScanImage('');
    setScanFile(null);
    setPendingScanId(null);
    setScanError('');
    setReviewItems([]);
    setSavedMeal(null);
    setEditingMeal(null);
    setPendingRegistration(null);
    setPasswordResetToken('');
    setScreen('login');
    setActiveTab('home');
    setToast('Your OptiPath account and personal data have been permanently deleted.');
  }

  async function refreshTodayActivity() {
    const rows = await api.activity.list(localDateKey());
    setActivity(rows.map(mapActivity));
  }

  async function addActivity(payload) {
    try {
      await api.activity.create({ ...payload, date: localDateKey(), timeZone: Intl.DateTimeFormat().resolvedOptions().timeZone });
      try {
        await refreshTodayActivity();
        setToast('Exercise saved.');
      } catch (refreshError) {
        setToast(`Exercise was saved, but the list could not refresh: ${refreshError.message}`);
      }
      return true;
    } catch (error) {
      setToast(error.message || 'Unable to save exercise.');
      return false;
    }
  }

  async function updateActivity(id, payload) {
    try {
      await api.activity.update(id, payload);
      try {
        await refreshTodayActivity();
        setToast('Workout updated.');
      } catch (refreshError) {
        setToast(`Workout was updated, but the list could not refresh: ${refreshError.message}`);
      }
      return true;
    } catch (error) {
      setToast(error.message || 'Unable to update workout.');
      return false;
    }
  }

  async function deleteActivity(id) {
    try {
      await api.activity.delete(id);
      try {
        await refreshTodayActivity();
        setToast('Workout deleted.');
      } catch (refreshError) {
        setToast(`Workout was deleted, but the list could not refresh: ${refreshError.message}`);
      }
      return true;
    } catch (error) {
      setToast(error.message || 'Unable to delete workout.');
      return false;
    }
  }

  const isAuth = ['login', 'signup', 'verify-email', 'email-verified', 'forgot-password', 'verify-code', 'reset-password'].includes(screen);
  const isStandaloneWorkspace = false;
  const isOnboarding = ['bmi', 'goal-selection', 'diet-preference'].includes(screen);
  const noBottom = isAuth || isOnboarding || screen === 'notifications';

  const page = <UnitsProvider value={units}><ScreenRouter
    screen={screen} setScreen={setScreen} profile={profile} setProfile={setProfile} pendingRegistration={pendingRegistration} busy={busy}
    requestEmailChange={requestEmailChange} verifyEmailChange={verifyEmailChange}
    goals={goals} setGoals={setGoals} meals={meals} notifications={notifications} prefs={prefs} setPrefs={setPrefs}
    notificationsError={notificationsError} notificationsLoading={notificationsLoading} refreshNotifications={refreshNotifications}
    dismissNotification={dismissNotification} openNotifications={openNotifications}
    units={units} setUnits={setUnits} appearance={appearance} setAppearance={setAppearance}
    scanImage={scanImage} onFile={handleFile} onAnalyze={startScan} scanError={scanError} onCancelScan={cancelScan}
    reviewItems={reviewItems} setReviewItems={setReviewItems} savedMeal={savedMeal}
    editingMeal={editingMeal} setEditingMeal={setEditingMeal} manualDefaultMeal={manualDefaultMeal}
    previousScreen={previousScreen} setPreviousScreen={setPreviousScreen}
    settingsReturn={settingsReturn} setSettingsReturn={setSettingsReturn}
    toast={toast} setToast={setToast} navigate={navigate} login={login} beginSignup={beginSignup}
    forgotPassword={forgotPassword} verifyResetCode={verifyResetCode} resetPassword={resetPassword}
    verifyEmailCode={verifyEmailCode} resendEmailVerification={resendEmailVerification} continueAfterVerification={continueAfterVerification} verificationNotice={verificationNotice}
    completeBmi={completeBmi} finishOnboarding={finishOnboarding}
    openManual={openManual} saveNewMeal={saveNewMeal} saveScanMeal={saveScanMeal}
    deleteMeal={deleteMeal} updateMeal={updateMeal} markRead={markRead} exportDiary={exportDiary} loadMealsForDate={refreshMeals}
    saveProfile={saveProfile} saveGoals={saveGoals} saveGoalsOnly={saveGoalsOnly} savePreferences={savePreferences}
    logout={logout} activity={activity} addActivity={addActivity} updateActivity={updateActivity} deleteActivity={deleteActivity} workspaceWarnings={workspaceWarnings}
    progressData={progressData} loadProgress={loadProgress}
    deleteAccount={deleteAccount}
    privacy={privacy} setPrivacy={setPrivacy} saveAppearance={saveAppearance} savePrivacy={savePrivacy}
    wellness={wellness} onUpdateWellness={updateWellness}
  /></UnitsProvider>;

  const tabForScreen = ['home', 'diary', 'scan', 'progress', 'profile'].includes(screen) ? screen
    : (['review', 'scanning', 'scan-error'].includes(screen) ? 'scan' : screen === 'manual-entry' ? 'diary'
      : ['notifications', 'alert', 'activity'].includes(screen) ? 'home'
        : ['settings', 'goals-settings', 'reminders', 'units', 'appearance', 'privacy', 'help', 'edit-profile', 'logout'].includes(screen) ? 'profile' : activeTab);

  return <AppLayout screen={screen} noBottom={noBottom || isStandaloneWorkspace} showDesktopNav={!isAuth && !isOnboarding} theme={appearance.theme} contrast={appearance.contrast} textSize={appearance.text} reducedMotion={appearance.reduced}
    activeTab={tabForScreen} onNavigate={navigate} isScanning={screen === 'scanning'} toast={toast}
    >
    {busy && isAuth ? <ConnectionLoader message="Connecting to OptiPath" /> : page}
  </AppLayout>;
}
