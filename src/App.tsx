import { useCallback, useState } from 'react';
import type { Medication } from './domain/entries';
import { addCategory } from './domain/exerciseCategories';
import { endExercise, pauseExercise, restartExercise } from './domain/exerciseLifecycle';
import { pruneOverridesForExercise, upsertTargetHistory } from './domain/exerciseSchedule';
import type { Exercise, ExerciseInput } from './domain/exerciseTypes';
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
import { todayDateKey } from './utils/dateTime';
import styles from './App.module.css';

function App() {
  const [selectedDate, setSelectedDate] = useState(todayDateKey);
  const [medications, setMedications] = useState<Medication[]>(() => medicationRepository.list());
  const [dataVersion, setDataVersion] = useState(0);
  const [medicationDrawerOpen, setMedicationDrawerOpen] = useState(false);
  const [exerciseDrawerOpen, setExerciseDrawerOpen] = useState(false);
  const [editingExercise, setEditingExercise] = useState<Exercise | undefined>(undefined);
  const [categories, setCategories] = useState<string[]>(() => exerciseMetaStore.read().categories);
  const { status, backupNow } = useDailyBackup();
  const today = todayDateKey();

  const handleDateChange = useCallback((nextDate: string) => {
    if (!nextDate) return;
    const todayKey = todayDateKey();
    setSelectedDate(nextDate > todayKey ? todayKey : nextDate);
  }, []);

  const handleAddMedication = useCallback(() => {
    setMedicationDrawerOpen(true);
  }, []);

  const handleMedicationDrawerClose = useCallback(() => {
    setMedicationDrawerOpen(false);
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
  }, []);

  const handleAddCategory = useCallback((name: string) => {
    const meta = exerciseMetaStore.read();
    const result = addCategory(meta.categories, name);
    if (result.error) {
      return { error: result.error };
    }
    if (result.added) {
      exerciseMetaStore.write({ ...meta, categories: result.categories });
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
    });
    setDataVersion((version) => version + 1);
    setExerciseDrawerOpen(false);
    setEditingExercise(undefined);
  }, []);

  return (
    <div className={styles.app}>
      <TopNav
        selectedDate={selectedDate}
        today={today}
        onDateChange={handleDateChange}
        onAddMedication={handleAddMedication}
        onAddExercise={handleAddExercise}
        onBackup={backupNow}
        backupStatus={status}
      />

      <main className={styles.main}>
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
            onDataChanged={handleDataChanged}
          />
        </div>

        <ExerciseSection
          selectedDate={selectedDate}
          dataVersion={dataVersion}
          onSelectDate={handleDateChange}
          onAddExercise={handleAddExercise}
          onEditExercise={handleEditExercise}
          onDataChanged={handleDataChanged}
        />
      </main>

      <footer className={styles.footer}>
        <p>Data stays in this browser. A JSON backup downloads daily at noon local time.</p>
      </footer>

      {medicationDrawerOpen && (
        <MedicationDrawer onClose={handleMedicationDrawerClose} onSaved={handleMedicationSaved} />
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
    </div>
  );
}

export default App;
