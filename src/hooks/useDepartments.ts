import { useEffect, useState } from 'react';
import { api, apiEnabled } from '../services/api';

/** The prototype's fixed list, used only when there is no API. */
export const FALLBACK_DEPARTMENTS = [
  'Food and agriculture',
  'Ores and minerals',
  'Materials',
  'Environmental',
  'Pharmaceutical'
];

/** Departments that can receive new work: from the database when connected, otherwise the fixed list. */
export function useDepartments(): string[] {
  const [departments, setDepartments] = useState<string[]>(apiEnabled ? [] : FALLBACK_DEPARTMENTS);
  useEffect(() => {
    if (!apiEnabled) return;
    api.getDepartments().then(setDepartments).catch(() => setDepartments(FALLBACK_DEPARTMENTS));
  }, []);
  return departments;
}
