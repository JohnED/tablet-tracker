import { useEffect, useRef, useState } from 'react';
import {
  dateTimeInputToDmy,
  isDateTimeInputValid,
  parseDmyDateTimeToInput,
} from '../utils/dateTime';
import type { DateInputCommitMode } from './DateInput';
import styles from './DateField.module.css';

type DateTimeInputProps = {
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

export function DateTimeInput({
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
}: DateTimeInputProps) {
  const [draft, setDraft] = useState(() => dateTimeInputToDmy(value));
  const lastEmittedRef = useRef(value);
  const textInputRef = useRef<HTMLInputElement>(null);
  const pickerRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (value !== lastEmittedRef.current) {
      lastEmittedRef.current = value;
      setDraft(dateTimeInputToDmy(value));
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

    const parsed = parseDmyDateTimeToInput(trimmed);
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

  function handleBlur() {
    if (commitMode !== 'on-valid') return;
    const parsed = parseDmyDateTimeToInput(draft);
    if (!parsed || parsed !== value) {
      lastEmittedRef.current = value;
      setDraft(dateTimeInputToDmy(value));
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

  function handlePickerChange(nextValue: string) {
    if (!nextValue) {
      if (commitMode === 'immediate') {
        lastEmittedRef.current = '';
        setDraft('');
        onChange('');
      }
      return;
    }
    if (!isDateTimeInputValid(nextValue)) return;
    lastEmittedRef.current = nextValue;
    setDraft(dateTimeInputToDmy(nextValue));
    onChange(nextValue);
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
        placeholder="DD/MM/YYYY HH:MM"
        value={draft}
        disabled={disabled}
        required={required}
        aria-label={ariaLabel}
        aria-invalid={ariaInvalid}
        aria-describedby={ariaDescribedBy}
        onChange={(event) => handleTextChange(event.target.value)}
        onBlur={handleBlur}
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
        type="datetime-local"
        tabIndex={-1}
        aria-hidden="true"
        min={min && isDateTimeInputValid(min) ? min : undefined}
        max={max && isDateTimeInputValid(max) ? max : undefined}
        value={isDateTimeInputValid(value) ? value : ''}
        disabled={disabled}
        onChange={(event) => handlePickerChange(event.target.value)}
      />
    </div>
  );
}
