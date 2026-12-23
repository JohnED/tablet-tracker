import { useEffect, useRef, useState } from 'react';
import type { KeyboardEvent } from 'react';
import { isDateKey } from '../domain/exerciseTypes';
import { formatDateKey, parseDmyToDateKey } from '../utils/dateTime';
import styles from './DateField.module.css';

export type DateInputCommitMode = 'immediate' | 'on-valid';

type DateInputProps = {
  id?: string;
  className?: string;
  value: string;
  onChange: (value: string) => void;
  min?: string;
  max?: string;
  disabled?: boolean;
  required?: boolean;
  commitMode?: DateInputCommitMode;
  'aria-label'?: string;
  'aria-invalid'?: 'true' | 'false' | boolean;
  'aria-describedby'?: string;
};

function formatCanonicalDate(value: string): string {
  if (!value) return '';
  return isDateKey(value) ? formatDateKey(value) : value;
}

export function DateInput({
  id,
  className,
  value,
  onChange,
  min,
  max,
  disabled = false,
  required,
  commitMode = 'immediate',
  'aria-label': ariaLabel,
  'aria-invalid': ariaInvalid,
  'aria-describedby': ariaDescribedBy,
}: DateInputProps) {
  const [draft, setDraft] = useState(() => formatCanonicalDate(value));
  const lastEmittedRef = useRef(value);
  const textInputRef = useRef<HTMLInputElement>(null);
  const pickerRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (value !== lastEmittedRef.current) {
      lastEmittedRef.current = value;
      setDraft(formatCanonicalDate(value));
    }
  }, [value]);

  function handleTextChange(nextDraft: string) {
    setDraft(nextDraft);
    const trimmed = nextDraft.trim();
    if (!trimmed) {
      if (commitMode === 'immediate') {
        lastEmittedRef.current = '';
        onChange('');
      }
      return;
    }

    const parsed = parseDmyToDateKey(trimmed);
    if (parsed) {
      lastEmittedRef.current = parsed;
      onChange(parsed);
      return;
    }

    if (commitMode === 'immediate') {
      lastEmittedRef.current = trimmed;
      onChange(trimmed);
    }
  }

  function reconcileDraftWithValue() {
    if (commitMode !== 'on-valid') return;
    const parsed = parseDmyToDateKey(draft);
    if (!parsed || parsed !== value) {
      lastEmittedRef.current = value;
      setDraft(formatCanonicalDate(value));
    }
  }

  function handleKeyDown(event: KeyboardEvent<HTMLInputElement>) {
    if (event.key === 'Enter' && commitMode === 'on-valid') {
      reconcileDraftWithValue();
    }
  }

  function handleOpenPicker() {
    const picker = pickerRef.current;
    if (picker && typeof picker.showPicker === 'function') {
      try {
        picker.showPicker();
        return;
      } catch {
        // Fall through to focus fallback when showPicker is blocked or unsupported.
      }
    }
    textInputRef.current?.focus();
  }

  function handlePickerChange(nextKey: string) {
    if (!nextKey) {
      if (commitMode === 'immediate') {
        lastEmittedRef.current = '';
        setDraft('');
        onChange('');
      }
      return;
    }
    if (!isDateKey(nextKey)) return;
    lastEmittedRef.current = nextKey;
    setDraft(formatDateKey(nextKey));
    onChange(nextKey);
  }

  const inputClassName = className ? `${className} ${styles.input}` : styles.input;

  return (
    <div className={styles.wrapper}>
      <input
        ref={textInputRef}
        id={id}
        className={inputClassName}
        type="text"
        inputMode="text"
        autoComplete="off"
        spellCheck={false}
        placeholder="DD/MM/YYYY"
        value={draft}
        disabled={disabled}
        required={required}
        aria-label={ariaLabel}
        aria-invalid={ariaInvalid}
        aria-describedby={ariaDescribedBy}
        onChange={(event) => handleTextChange(event.target.value)}
        onBlur={reconcileDraftWithValue}
        onKeyDown={handleKeyDown}
      />
      <button
        type="button"
        className={styles.pickerButton}
        disabled={disabled}
        aria-label="Open calendar picker"
        onClick={handleOpenPicker}
      >
        <svg
          width="16"
          height="16"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden="true"
        >
          <rect x="3" y="4" width="18" height="18" rx="2" ry="2" />
          <line x1="16" y1="2" x2="16" y2="6" />
          <line x1="8" y1="2" x2="8" y2="6" />
          <line x1="3" y1="10" x2="21" y2="10" />
        </svg>
      </button>
      <input
        ref={pickerRef}
        className={styles.hiddenPicker}
        type="date"
        tabIndex={-1}
        aria-hidden="true"
        min={min && isDateKey(min) ? min : undefined}
        max={max && isDateKey(max) ? max : undefined}
        value={isDateKey(value) ? value : ''}
        disabled={disabled}
        onChange={(event) => handlePickerChange(event.target.value)}
      />
    </div>
  );
}
