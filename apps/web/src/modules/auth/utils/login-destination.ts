const BASE_URL = 'https://app.invalid';

export function loginDestination(value: string | null): string {
  if (!value?.startsWith('/') || value.startsWith('//') || /[\\\s]/u.test(value)) {
    return '/';
  }

  const url = new URL(value, BASE_URL);
  if (url.origin !== BASE_URL || url.pathname.startsWith('//')) {
    return '/';
  }

  return `${url.pathname}${url.search}${url.hash}`;
}
