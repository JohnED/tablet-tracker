import { Component } from 'react';
import type { ErrorInfo, ReactNode } from 'react';
import styles from './ErrorBoundary.module.css';

type ErrorBoundaryProps = {
  children: ReactNode;
};

type ErrorBoundaryState = {
  hasError: boolean;
};

export class ErrorBoundary extends Component<ErrorBoundaryProps, ErrorBoundaryState> {
  state: ErrorBoundaryState = { hasError: false };

  static getDerivedStateFromError(): ErrorBoundaryState {
    return { hasError: true };
  }

  componentDidCatch(_error: Error, _info: ErrorInfo): void {
    // Error details are intentionally suppressed from production UI to keep recovery calm and clean.
  }

  render() {
    if (this.state.hasError) {
      return (
        <main className={styles.wrapper}>
          <section className={styles.card} role="alert">
            <h1 className={styles.title}>Something went wrong</h1>
            <p className={styles.message}>
              An unexpected display error occurred. Your saved records remain in this browser&apos;s
              local storage. Reload the page to continue.
            </p>
            <button
              type="button"
              className={styles.button}
              onClick={() => window.location.reload()}
            >
              Reload app
            </button>
          </section>
        </main>
      );
    }

    return this.props.children;
  }
}
