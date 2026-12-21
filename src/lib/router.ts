import { useEffect, useState } from 'react';

export function getRoute(): string {
  const h = window.location.hash.replace(/^#/, '');
  return h || '/';
}

export function navigate(path: string) {
  window.location.hash = path;
  window.scrollTo(0, 0);
}

export function useRoute(): string {
  const [route, setRoute] = useState(getRoute());
  useEffect(() => {
    const on = () => setRoute(getRoute());
    window.addEventListener('hashchange', on);
    return () => window.removeEventListener('hashchange', on);
  }, []);
  return route;
}
