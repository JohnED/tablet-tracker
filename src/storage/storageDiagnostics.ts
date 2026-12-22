export type StorageIssueKind = 'read' | 'write' | 'corrupt';

export type StorageIssue = {
  key: string;
  kind: StorageIssueKind;
  message: string;
  skippedCount?: number;
  occurredAt: string;
};

type StorageIssueListener = (issues: StorageIssue[]) => void;

const issuesByKey = new Map<string, StorageIssue>();
const listeners = new Set<StorageIssueListener>();

function emit() {
  const snapshot = [...issuesByKey.values()];
  for (const listener of listeners) {
    listener(snapshot);
  }
}

export function reportStorageIssue(issue: Omit<StorageIssue, 'occurredAt'>): void {
  issuesByKey.set(`${issue.key}:${issue.kind}`, {
    ...issue,
    occurredAt: new Date().toISOString(),
  });
  emit();
}

export function clearStorageIssue(key: string, kind: StorageIssueKind): void {
  if (issuesByKey.delete(`${key}:${kind}`)) {
    emit();
  }
}

export function getStorageIssues(): StorageIssue[] {
  return [...issuesByKey.values()];
}

export function resetStorageIssues(): void {
  if (issuesByKey.size > 0) {
    issuesByKey.clear();
    emit();
  }
}

export function subscribeStorageIssues(listener: StorageIssueListener): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}
