import { AuthScreen } from './auth/AuthPages.jsx';
import { BmiScreen, GoalScreen, DietScreen } from './onboarding/OnboardingPages.jsx';
import { HomeScreen, NotificationsScreen, AlertScreen, ActivityScreen } from './dashboard/DashboardPages.jsx';
import { DiaryScreen, ManualEntryScreen, SavedScreen } from './diary/DiaryPages.jsx';
import { ScannerScreen, ScanningScreen, ReviewScreen } from './scanner/ScannerPages.jsx';
import { ProgressScreen } from './progress/ProgressPages.jsx';
import { ProfileScreen, EditProfileScreen } from './profile/ProfilePages.jsx';
import { SettingsScreen, GoalsSettings, RemindersScreen, UnitsScreen, AppearanceScreen, PrivacyScreen, HelpScreen, LogoutScreen } from './settings/SettingsPages.jsx';
import { BackHeader, PrimaryButton } from '../components/ui/index.jsx';

/** Maps screen state to page-level components. Business state stays in App. */
export function ScreenRouter(props) {
  const { screen, setScreen, profile, setProfile, goals, setGoals, meals, notifications, prefs, setPrefs, units, setUnits, appearance, setAppearance, scanImage, onFile, onAnalyze, reviewItems, setReviewItems, savedMeal, editingMeal, manualDefaultMeal, previousScreen, settingsReturn, setToast, navigate, login, beginSignup, forgotPassword, verifyResetCode, resetPassword, verifyEmailCode, resendEmailVerification, completeBmi, finishOnboarding, openManual, saveNewMeal, saveScanMeal, deleteMeal, updateMeal, markRead, exportDiary, activity, progressData, loadProgress } = props;

  if (['login', 'signup', 'verify-email', 'email-verified', 'forgot-password', 'verify-code', 'reset-password'].includes(screen)) {
    return <AuthScreen screen={screen} setScreen={setScreen} initialEmail={props.pendingRegistration?.email || profile?.email || ''} onLogin={login} onBeginSignup={beginSignup} onForgotPassword={forgotPassword} onVerifyCode={verifyResetCode} onResetPassword={resetPassword} onVerifyEmail={verifyEmailCode} onResendVerification={resendEmailVerification} onContinueAfterVerification={props.continueAfterVerification} verificationNotice={props.verificationNotice} />;
  }
  if (screen === 'bmi') return <BmiScreen profile={profile} setProfile={setProfile} onContinue={completeBmi} onBack={() => setScreen('signup')} />;
  if (screen === 'goal-selection') return <GoalScreen goal={profile.goal} setGoal={(goal) => setProfile((p) => ({ ...p, goal }))} onContinue={() => setScreen('diet-preference')} onBack={() => setScreen('bmi')} />;
  if (screen === 'diet-preference') return <DietScreen diet={profile.diet || ['Balanced']} setDiet={(diet) => setProfile((p) => ({ ...p, diet }))} restrictions={profile.restrictions || ''} setRestrictions={(restrictions) => setProfile((p) => ({ ...p, restrictions }))} onContinue={finishOnboarding} onBack={() => setScreen('goal-selection')} busy={props.busy} />;
  if (screen === 'home') return <HomeScreen profile={profile} goals={goals} meals={meals} notifications={notifications} activity={activity} onNavigate={navigate} onOpenAlert={() => setScreen('alert')} onOpenNotifications={() => { props.setPreviousScreen('home'); setScreen('notifications'); }} onQuickAdd={() => openManual('Lunch')} onOpenActivity={() => setScreen('activity')} />;
  if (screen === 'diary') return <DiaryScreen meals={meals} goals={goals} onDateChange={props.loadMealsForDate} onAdd={(meal, date) => openManual(meal, null, date)} onEdit={(meal) => { props.setEditingMeal(meal); props.setPreviousScreen('diary'); setScreen('manual-entry'); }} onDelete={(id, date) => deleteMeal(id, date)} onDetails={(meal) => setToast(`${meal.name} · ${meal.calories} kcal · Estimated values`)} />;
  if (screen === 'scan') return <ScannerScreen imageUrl={scanImage} onFile={onFile} onAnalyze={onAnalyze} onManual={(mode) => mode === 'home' ? navigate('home') : openManual('Lunch')} />;
  if (screen === 'scanning') return <ScanningScreen />;
  if (screen === 'review') return <ReviewScreen items={reviewItems} setItems={setReviewItems} onCancel={() => setScreen('scan')} onSave={saveScanMeal} />;
  if (screen === 'manual-entry') return <ManualEntryScreen onSearch={() => setToast('Use the food search field to find a matching item. Voice input can be connected later.')} onAdd={(items, meal, totals) => editingMeal ? updateMeal({ name: items[0]?.name || editingMeal.name, meal, calories: totals.calories, protein: totals.protein, carbs: totals.carbs, fat: totals.fat, serving: items[0]?.serving || editingMeal.serving, servings: items[0]?.servings ?? editingMeal.servings, servingGrams: items[0]?.servingGrams ?? editingMeal.servingGrams, foodId: items[0]?.foodId ?? editingMeal.foodId, provider: items[0]?.provider ?? editingMeal.provider, providerFoodId: items[0]?.providerFoodId ?? editingMeal.providerFoodId }) : saveNewMeal(items, meal, totals)} onBack={() => setScreen(previousScreen || 'diary')} editing={editingMeal} defaultMeal={manualDefaultMeal} />;
  if (screen === 'saved') return <SavedScreen savedMeal={savedMeal} onDiary={() => setScreen('diary')} onHome={() => navigate('home')} />;
  if (screen === 'progress') return <ProgressScreen goals={goals} progressData={progressData} onLoadProgress={loadProgress} />;
  if (screen === 'profile') return <ProfileScreen profile={profile} goals={goals} privacy={props.privacy} progressData={progressData} onNavigate={(id) => { if (['goals-settings', 'privacy'].includes(id)) props.setSettingsReturn('profile'); setScreen(id); }} onSettings={() => setScreen('settings')} onAlerts={() => { props.setPreviousScreen('profile'); setScreen('notifications'); }} />;
  if (screen === 'notifications') return <NotificationsScreen items={notifications} onBack={() => setScreen(previousScreen === 'profile' ? 'profile' : 'home')} onRead={markRead} />;
  if (screen === 'alert') return <AlertScreen meals={meals} goals={goals} onBack={() => setScreen('home')} onDiary={() => setScreen('diary')} />;
  if (screen === 'activity') return <ActivityScreen activity={activity} wellness={props.wellness} onBack={() => setScreen('home')} onAdd={props.addActivity} onUpdateWellness={props.onUpdateWellness} />;
  if (screen === 'settings') return <SettingsScreen onBack={() => setScreen('profile')} onOpen={(id) => { if (id === 'goals-settings') props.setSettingsReturn('settings'); setScreen(id); }} />;
  if (screen === 'goals-settings') return <GoalsSettings profile={profile} setProfile={setProfile} goals={goals} setGoals={setGoals} onBack={() => setScreen(settingsReturn)} onSave={props.saveGoals} />;
  if (screen === 'reminders') return <RemindersScreen prefs={prefs} setPrefs={setPrefs} onBack={() => setScreen('settings')} onSave={props.savePreferences} />;
  if (screen === 'units') return <UnitsScreen units={units} setUnits={setUnits} goals={goals} setGoals={setGoals} onBack={() => setScreen('settings')} onSave={props.saveGoalsOnly} />;
  if (screen === 'appearance') return <AppearanceScreen appearance={appearance} setAppearance={setAppearance} onBack={() => setScreen('settings')} onSave={props.saveAppearance} />;
  if (screen === 'privacy') return <PrivacyScreen profile={profile} privacy={props.privacy} setPrivacy={props.setPrivacy} requests={props.privacyRequests || []} onBack={() => setScreen(settingsReturn || 'settings')} onExport={exportDiary} onRequestDeletion={props.requestDeletion} onSave={props.savePrivacy} />;
  if (screen === 'help') return <HelpScreen onBack={() => setScreen('settings')} onSubmitFeedback={props.submitFeedback} />;
  if (screen === 'edit-profile') return <EditProfileScreen profile={profile} onBack={() => setScreen('profile')} onSave={props.saveProfile} />;
  if (screen === 'logout') return <LogoutScreen profile={profile} onStay={() => setScreen('settings')} onLogout={props.logout} />;
  if (screen === 'scan-error') return <div className="main-screen"><BackHeader title="Scan Your Meal" onBack={() => setScreen('scan')} /><div className="scan-error-box"><span>!</span><h2>Unable to analyze meal</h2><p>We couldn't identify the foods clearly in this photo. Try another photo, or enter your meal manually.</p></div><section className="settings-card"><b>For a clearer scan</b><p>Use better lighting and place the food on a flat surface. Keep the whole plate in view and avoid shadows.</p></section><PrimaryButton onClick={() => setScreen('scan')}>Retry Scan</PrimaryButton><button className="secondary-full" onClick={() => openManual('Lunch')}>Enter Manually</button><p className="muted-tiny center">No meal has been added to your diary.</p></div>;

  return <HomeScreen profile={profile} goals={goals} meals={meals} notifications={notifications} onNavigate={navigate} onOpenAlert={() => setScreen('alert')} onOpenNotifications={() => { props.setPreviousScreen('home'); setScreen('notifications'); }} onQuickAdd={() => openManual('Lunch')} onOpenActivity={() => setScreen('activity')} />;
}
