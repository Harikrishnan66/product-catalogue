import type { ReactNode } from 'react';
import type { AsyncState } from '../hooks/useAsync';
import { ApiError } from '../api/client';

interface Props<T> {
  state: AsyncState<T>;
  children: (data: T) => ReactNode;
}

/** Shared loading / error rendering so every page behaves the same way. */
export function AsyncView<T>({ state, children }: Props<T>) {
  if (state.status === 'loading') {
    return (
      <p role="status" className="muted">
        Loading…
      </p>
    );
  }
  if (state.status === 'error') {
    const notFound = state.error instanceof ApiError && state.error.status === 404;
    return (
      <p role="alert" className="error">
        {notFound ? 'We could not find that page.' : state.error.message}
      </p>
    );
  }
  return <>{children(state.data)}</>;
}
