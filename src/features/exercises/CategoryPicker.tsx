import { useState } from 'react';
import type { KeyboardEvent } from 'react';
import styles from './CategoryPicker.module.css';

type CategoryPickerProps = {
  id: string;
  categories: readonly string[];
  value: string;
  onChange: (category: string) => void;
  onAddCategory: (name: string) => { added?: string; error?: string };
};

export function CategoryPicker({
  id,
  categories,
  value,
  onChange,
  onAddCategory,
}: CategoryPickerProps) {
  const [newCategory, setNewCategory] = useState('');
  const [error, setError] = useState<string | null>(null);

  function handleAdd() {
    const result = onAddCategory(newCategory);
    if (result.error) {
      setError(result.error);
      return;
    }
    if (result.added) {
      onChange(result.added);
      setNewCategory('');
      setError(null);
    }
  }

  function handleKeyDown(event: KeyboardEvent<HTMLInputElement>) {
    if (event.key === 'Enter') {
      event.preventDefault();
      handleAdd();
    }
  }

  return (
    <div className={styles.wrapper}>
      <label className={styles.label} htmlFor={id}>
        Category (optional)
      </label>
      <select
        id={id}
        className={styles.select}
        value={value}
        onChange={(event) => onChange(event.target.value)}
      >
        <option value="">Uncategorized</option>
        {categories.map((category) => (
          <option key={category} value={category}>
            {category}
          </option>
        ))}
      </select>

      <div className={styles.addRow}>
        <label className="visually-hidden" htmlFor={`${id}-new`}>
          Add custom category
        </label>
        <input
          id={`${id}-new`}
          className={styles.input}
          type="text"
          value={newCategory}
          onChange={(event) => {
            setNewCategory(event.target.value);
            if (error) setError(null);
          }}
          onKeyDown={handleKeyDown}
          placeholder="Add custom category (e.g. Balance)"
          aria-invalid={error ? 'true' : 'false'}
          aria-describedby={error ? `${id}-new-error` : undefined}
        />
        <button type="button" className={styles.addButton} onClick={handleAdd}>
          Add
        </button>
      </div>
      {error && (
        <p id={`${id}-new-error`} className={styles.error} role="alert">
          {error}
        </p>
      )}
    </div>
  );
}
