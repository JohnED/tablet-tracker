import { useCallback, useEffect, useRef, useState } from 'react';
import type { Medication } from './domain/entries';
import { addCategory } from './domain/exerciseCategories';
import { endExercise, pauseExercise, restartExercise } from './domain/exerciseLifecycle';
import { pruneOverridesForExercise, upsertTargetHistory } from './domain/exerciseSchedule';
import { isDateKey } from './domain/exerciseTypes';
import type { Exercise, ExerciseInput } from './domain/exerciseTypes';
import { BackupRestoreDrawer } from './features/backup/BackupRestoreDrawer';
import { ExportCsvDrawer } from './features/backup/ExportCsvDrawer';
import { useDailyBackup } from './features/backup/useDailyBackup';
import { ExerciseDrawer } from './features/exercises/ExerciseDrawer';
import { ExerciseSection } from './features/exercises/ExerciseSection';
import { MedicationDrawer } from './features/medications/MedicationDrawer';
import { TopNav } from './features/navigation/TopNav';
import { PainSection } from './features/pain/PainSection';
import { TabletSection } from './features/tablets/TabletSection';
import { exerciseLogRepository } from './storage/exerciseLogRepository';
import { exerciseMetaStore } from './storage/exerciseMetaStore';
import { exerciseRepository } from './storage/exerciseRepository';
import { medicationRepository } from './storage/medicationRepository';
import { getStorageIssues, subscribeStorageIssues } from './storage/storageDiagnostics';
import type { StorageIssue } from './storage/storageDiagnostics';
import { todayDateKey } from './utils/dateTime';
import styles from './App.module.css';

function msUntilNextMidnight(now = new Date()): number {
  const next = new Date(now);
  next.setHours(24, 0, 1, 0);
  return Math.max(1000, next.getTime() - now.getTime());
}

function App() {
  const [today, setToday] = useState(todayDateKey);
  const [selectedDate, setSelectedDate] = useState(todayDateKey);
  const previousTodayRef = useRef(today);
  const [medications, setMedications] = useState<Medication[]>(() => medicationRepository.list());
  const [dataVersion, setDataVersion] = useState(0);
  const [medicationDrawerOpen, setMedicationDrawerOpen] = useState(false);
  const [editingMedication, setEditingMedication] = useState<Medication | undefined>(undefined);
  const [exerciseDrawerOpen, setExerciseDrawerOpen] = useState(false);
  const [editingExercise, setEditingExercise] = useState<Exercise | undefined>(undefined);
  const [restoreDrawerOpen, setRestoreDrawerOpen] = useState(false);
  const [exportCsvDrawerOpen, setExportCsvDrawerOpen] = useState(false);
  const [restoreNotice, setRestoreNotice] = useState<string | null>(null);
  const [categories, setCategories] = useState<string[]>(() => exerciseMetaStore.read().categories);
  const [storageIssues, setStorageIssues] = useState<StorageIssue[]>(getStorageIssues);
  const { status, lastBackupAt, backupNow, refreshLastBackupAt } = useDailyBackup();

  useEffect(() => {
    return subscribeStorageIssues(setStorageIssues);
  }, []);

  useEffect(() => {
    let timer: number | null = null;

    function syncToday() {
      const nextToday = todayDateKey();
      const prevToday = previousTodayRef.current;
      if (nextToday !== prevToday) {
        previousTodayRef.current = nextToday;
        setToday(nextToday);
        setSelectedDate((current) => (current === prevToday ? nextToday : current));
      }
    }

    function scheduleMidnight() {
      if (timer !== null) window.clearTimeout(timer);
      timer = window.setTimeout(() => {
        syncToday();
        scheduleMidnight();
      }, msUntilNextMidnight());
    }

    function handleVisibility() {
      if (document.visibilityState === 'visible') {
        syncToday();
        scheduleMidnight();
      }
    }

    scheduleMidnight();
    window.addEventListener('focus', syncToday);
    document.addEventListener('visibilitychange', handleVisibility);

    return () => {
      if (timer !== null) window.clearTimeout(timer);
      window.removeEventListener('focus', syncToday);
      document.removeEventListener('visibilitychange', handleVisibility);
    };
  }, []);

  const handleDateChange = useCallback((nextDate: string) => {
    if (!nextDate || !isDateKey(nextDate)) return;
    const todayKey = todayDateKey();
    setToday(todayKey);
    previousTodayRef.current = todayKey;
    setSelectedDate(nextDate > todayKey ? todayKey : nextDate);
  }, []);

  const handleAddMedication = useCallback(() => {
    setEditingMedication(undefined);
    setMedicationDrawerOpen(true);
  }, []);

  const handleEditMedication = useCallback((medication: Medication) => {
    setEditingMedication(medication);
    setMedicationDrawerOpen(true);
  }, []);

  const handleMedicationDrawerClose = useCallback(() => {
    setMedicationDrawerOpen(false);
    setEditingMedication(undefined);
  }, []);

  const handleDeleteMedication = useCallback((medication: Medication) => {
    medicationRepository.remove(medication.id);
    setMedications(medicationRepository.list());
    setDataVersion((version) => version + 1);
    setMedicationDrawerOpen(false);
    setEditingMedication(undefined);
  }, []);

  const handleAddExercise = useCallback(() => {
    setCategories(exerciseMetaStore.read().categories);
    setEditingExercise(undefined);
    setExerciseDrawerOpen(true);
  }, []);

  const handleEditExercise = useCallback((exercise: Exercise) => {
    setCategories(exerciseMetaStore.read().categories);
    setEditingExercise(exercise);
    setExerciseDrawerOpen(true);
  }, []);

  const handleExerciseDrawerClose = useCallback(() => {
    setExerciseDrawerOpen(false);
    setEditingExercise(undefined);
  }, []);

  const handleDataChanged = useCallback(() => {
    setDataVersion((version) => version + 1);
  }, []);

  const handleMedicationSaved = useCallback(() => {
    setMedications(medicationRepository.list());
    setDataVersion((version) => version + 1);
    setMedicationDrawerOpen(false);
    setEditingMedication(undefined);
  }, []);

  const handleOpenRestore = useCallback(() => {
    setRestoreNotice(null);
    setRestoreDrawerOpen(true);
  }, []);

  const handleOpenExportCsv = useCallback(() => {
    setRestoreNotice(null);
    setExportCsvDrawerOpen(true);
  }, []);

  const handleCsvExported = useCallback((summary: string) => {
    setExportCsvDrawerOpen(false);
    setRestoreNotice(summary);
  }, []);

  const handleRestored = useCallback(
    (summary: string) => {
      setMedications(medicationRepository.list());
      setCategories(exerciseMetaStore.read().categories);
      refreshLastBackupAt();
      setDataVersion((version) => version + 1);
      setRestoreDrawerOpen(false);
      setRestoreNotice(summary);
    },
    [refreshLastBackupAt],
  );

  const handleAddCategory = useCallback((name: string) => {
    const meta = exerciseMetaStore.read();
    const result = addCategory(meta.categories, name);
    if (result.error) {
      return { error: result.error };
    }
    if (result.added) {
      exerciseMetaStore.write({
        ...meta,
        categories: result.categories,
        updatedAt: new Date().toISOString(),
      });
      setCategories(result.categories);
      setDataVersion((version) => version + 1);
      return { added: result.added };
    }
    return {};
  }, []);

  const handleSaveExercise = useCallback((input: ExerciseInput, existing?: Exercise) => {
    const nowIso = new Date().toISOString();
    const todayKey = todayDateKey();

    if (existing) {
      const targetHistory = upsertTargetHistory(
        existing.targetHistory,
        existing.targetPerDay,
        input.targetPerDay,
        todayKey,
        existing.startDate,
      );
      exerciseRepository.update(existing.id, {
        name: input.name,
        targetPerDay: input.targetPerDay,
        weekdays: input.weekdays,
        category: input.category,
        note: input.note,
        sets: input.sets,
        repetitions: input.repetitions,
        durationSeconds: input.durationSeconds,
        durationUnit: input.durationUnit,
        restSeconds: input.restSeconds,
        resistance: input.resistance,
        targetHistory,
        updatedAt: nowIso,
      });
    } else {
      exerciseRepository.add({
        name: input.name,
        targetPerDay: input.targetPerDay,
        weekdays: input.weekdays,
        startDate: todayKey,
        category: input.category,
        note: input.note,
        sets: input.sets,
        repetitions: input.repetitions,
        durationSeconds: input.durationSeconds,
        durationUnit: input.durationUnit,
        restSeconds: input.restSeconds,
        resistance: input.resistance,
        createdAt: nowIso,
        updatedAt: nowIso,
      });
    }

    setDataVersion((version) => version + 1);
    setExerciseDrawerOpen(false);
    setEditingExercise(undefined);
  }, []);

  const handlePauseExercise = useCallback((exercise: Exercise, resumeDate?: string) => {
    const result = pauseExercise(exercise, todayDateKey(), resumeDate);
    if (result.error || !result.exercise) {
      return result.error ?? 'Could not pause exercise.';
    }
    const saved = exerciseRepository.update(exercise.id, {
      inactivePeriods: result.exercise.inactivePeriods,
      updatedAt: result.exercise.updatedAt,
    });
    if (saved) setEditingExercise(saved);
    setDataVersion((version) => version + 1);
    return undefined;
  }, []);

  const handleEndExercise = useCallback((exercise: Exercise) => {
    const ended = endExercise(exercise, todayDateKey());
    const saved = exerciseRepository.update(exercise.id, {
      inactivePeriods: ended.inactivePeriods,
      updatedAt: ended.updatedAt,
    });
    if (saved) setEditingExercise(saved);
    setDataVersion((version) => version + 1);
  }, []);

  const handleRestartExercise = useCallback((exercise: Exercise) => {
    const restarted = restartExercise(exercise, todayDateKey());
    const saved = exerciseRepository.update(exercise.id, {
      inactivePeriods: restarted.inactivePeriods,
      updatedAt: restarted.updatedAt,
    });
    if (saved) setEditingExercise(saved);
    setDataVersion((version) => version + 1);
  }, []);

  const handleDeleteExercise = useCallback((exercise: Exercise) => {
    exerciseRepository.remove(exercise.id);
    const remainingLogs = exerciseLogRepository
      .list()
      .filter((log) => log.exerciseId !== exercise.id);
    exerciseLogRepository.replaceAll(remainingLogs);
    const meta = exerciseMetaStore.read();
    exerciseMetaStore.write({
      ...meta,
      overrides: pruneOverridesForExercise(meta.overrides, exercise.id),
      updatedAt: new Date().toISOString(),
    });
    setDataVersion((version) => version + 1);
    setExerciseDrawerOpen(false);
    setEditingExercise(undefined);
  }, []);

  const mergedBackupStatus = restoreNotice
    ? { kind: 'success' as const, message: restoreNotice }
    : status;

  return (
    <div className={styles.app}>
      <TopNav
        selectedDate={selectedDate}
        today={today}
        lastBackupAt={lastBackupAt}
        onDateChange={handleDateChange}
        onAddMedication={handleAddMedication}
        onAddExercise={handleAddExercise}
        onExportCsv={handleOpenExportCsv}
        onOpenRestore={handleOpenRestore}
        onBackup={backupNow}
        backupStatus={mergedBackupStatus}
      />

      <main className={styles.main}>
        {storageIssues.length > 0 && (
          <section className={styles.storageAlert} role="alert" aria-label="Storage warnings">
            <strong>Browser storage notice:</strong>
            <ul>
              {storageIssues.map((issue) => (
                <li key={`${issue.key}:${issue.kind}`}>{issue.message}</li>
              ))}
            </ul>
          </section>
        )}

        <div className={styles.topGrid}>
          <PainSection
            selectedDate={selectedDate}
            dataVersion={dataVersion}
            onDataChanged={handleDataChanged}
          />
          <TabletSection
            selectedDate={selectedDate}
            medications={medications}
            dataVersion={dataVersion}
            onEditMedication={handleEditMedication}
            onDataChanged={handleDataChanged}
          />
        </div>

        <ExerciseSection
          selectedDate={selectedDate}
          today={today}
          dataVersion={dataVersion}
          onSelectDate={handleDateChange}
          onAddExercise={handleAddExercise}
          onEditExercise={handleEditExercise}
          onDataChanged={handleDataChanged}
        />
      </main>

      <footer className={styles.footer}>
        <p>
          Data stays in this browser. A JSON backup is attempted daily at noon local time (allow
          automatic downloads for this site, or use <strong>Back up now</strong>). Last backup
          reflects when the download started, not browser confirmation.
        </p>
      </footer>

      {medicationDrawerOpen && (
        <MedicationDrawer
          medication={editingMedication}
          onClose={handleMedicationDrawerClose}
          onSaved={handleMedicationSaved}
          onDelete={handleDeleteMedication}
        />
      )}

      {exerciseDrawerOpen && (
        <ExerciseDrawer
          exercise={editingExercise}
          categories={categories}
          today={today}
          onAddCategory={handleAddCategory}
          onSave={handleSaveExercise}
          onPause={handlePauseExercise}
          onEnd={handleEndExercise}
          onRestart={handleRestartExercise}
          onDelete={handleDeleteExercise}
          onClose={handleExerciseDrawerClose}
        />
      )}

      {restoreDrawerOpen && (
        <BackupRestoreDrawer
          onClose={() => setRestoreDrawerOpen(false)}
          onRestored={handleRestored}
        />
      )}

      {exportCsvDrawerOpen && (
        <ExportCsvDrawer
          onClose={() => setExportCsvDrawerOpen(false)}
          onExported={handleCsvExported}
        />
      )}
    </div>
  );
}

export default App;
