import '@testing-library/jest-dom/vitest';
import { afterEach } from 'vitest';
import { cleanup } from '@testing-library/react';

// React Testing Library leaves mounted trees behind between tests; unmount them
// so each test starts from a clean DOM.
afterEach(() => {
  cleanup();
});
