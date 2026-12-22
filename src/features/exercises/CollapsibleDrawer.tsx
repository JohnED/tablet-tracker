import { useState } from 'react';
import type { ReactNode } from 'react';
import styles from './CollapsibleDrawer.module.css';

type CollapsibleDrawerProps = {
  id: string;
  title: string;
  count: number;
  defaultOpen?: boolean;
  children: ReactNode;
};

export function CollapsibleDrawer({
  id,
  title,
  count,
  defaultOpen = false,
  children,
}: CollapsibleDrawerProps) {
  const [open, setOpen] = useState(defaultOpen);
  const panelId = `${id}-panel`;

  return (
    <div className={styles.drawer}>
      <button
        type="button"
        id={`${id}-toggle`}
        className={styles.toggle}
        aria-expanded={open}
        aria-controls={panelId}
        onClick={() => setOpen((current) => !current)}
      >
        <span className={styles.toggleLeft}>
          <span className={styles.chevron} aria-hidden="true">
            {open ? '▾' : '▸'}
          </span>
          <span className={styles.title}>{title}</span>
        </span>
        <span className={styles.count}>{count}</span>
      </button>

      {open && (
        <div id={panelId} className={styles.panel} role="region" aria-labelledby={`${id}-toggle`}>
          {children}
        </div>
      )}
    </div>
  );
}
