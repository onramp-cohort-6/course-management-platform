'use client';

import { createContext, useContext, useState, type ReactNode } from 'react';
import { initialAcademies, type AcademyId, type AcademyState, type Course } from './demo-data';

type DemoContext = {
  academies: Record<AcademyId, AcademyState>;
  updateAcademy: (academyId: AcademyId, change: (academy: AcademyState) => AcademyState) => void;
};

const Context = createContext<DemoContext | null>(null);

export function DemoProvider({ children }: { children: ReactNode }) {
  const [academies, setAcademies] = useState(initialAcademies);

  function updateAcademy(academyId: AcademyId, change: (academy: AcademyState) => AcademyState) {
    setAcademies((current) => ({ ...current, [academyId]: change(current[academyId]) }));
  }

  return <Context.Provider value={{ academies, updateAcademy }}>{children}</Context.Provider>;
}

export function useDemo() {
  const demo = useContext(Context);
  if (!demo) throw new Error('Academy views require DemoProvider');
  return demo;
}

export function useAcademy(academyId: AcademyId) {
  const { academies, updateAcademy } = useDemo();
  return {
    ...academies[academyId],
    update: (change: (academy: AcademyState) => AcademyState) => updateAcademy(academyId, change),
  };
}

export function useUpdateCourse(academyId: AcademyId, courseId: string) {
  const { updateAcademy } = useDemo();
  return (change: (course: Course) => Course) => updateAcademy(academyId, (state) => ({
    ...state,
    courses: state.courses.map((course) => course.id === courseId ? change(course) : course),
  }));
}
