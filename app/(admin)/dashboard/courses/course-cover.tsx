'use client';

import Image from 'next/image';
import { useState } from 'react';

const colors = ['bg-indigo-100 text-indigo-800', 'bg-teal-100 text-teal-800', 'bg-amber-100 text-amber-900', 'bg-sky-100 text-sky-800', 'bg-rose-100 text-rose-800'];

export function CourseCover({ course, large }: {
  course: { title: string; coverFile: string | null };
  large?: boolean;
}) {
  const [failed, setFailed] = useState<string>();
  const words = course.title.trim().split(/\s+/);
  const initials = (words.length > 1 ? words.slice(0, 2).map(word => Array.from(word)[0]) : Array.from(words[0]).slice(0, 2)).join('').toUpperCase();
  const tone = Array.from(course.title).reduce((sum, letter) => sum + letter.charCodeAt(0), 0) % colors.length;
  const file = course.coverFile;
  const size = large ? 'h-16 w-24 rounded-xl text-xl' : 'h-10 w-14 rounded-lg text-sm';
  return (
    <span aria-hidden="true" className={`relative grid shrink-0 place-items-center overflow-hidden font-bold ${size} ${colors[tone]}`}>
      {file && failed !== file ? <Image src={'/api/course-covers/' + file} alt="" unoptimized fill
        className="object-cover" onError={() => setFailed(file)} /> : initials}
    </span>
  );
}
