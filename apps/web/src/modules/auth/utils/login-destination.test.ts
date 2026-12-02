import { describe, expect, it } from 'vitest';
import { loginDestination } from './login-destination';

describe('loginDestination', () => {
  it('preserves a relative URL including the database view', () => {
    const path = '/workspaces/w/databases/d?view=selected%20view#column';
    expect(loginDestination(path)).toBe(path);
  });

  it.each([null, 'https://other.example/', '//[', '/\\other.example', '/.//other.example'])(
    'falls back to the homepage for %s',
    (destination) => {
      expect(loginDestination(destination)).toBe('/');
    },
  );
});
