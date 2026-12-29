export function ContentFields({ kind, initial }: {
  kind: 'module' | 'lesson';
  initial?: { title: string; minutes?: number; content?: string };
}) {
  return (
    <>
    <label className="field-label">{kind === 'module' ? 'Module title' : 'Lesson title'}<input className="field" required name="title" defaultValue={initial?.title} maxLength={90} pattern=".*\S.*" /></label>
    {kind === 'lesson' && <>
      <label className="field-label">Duration in minutes<input className="field" name="minutes" type="number" min={1} max={240} defaultValue={initial?.minutes ?? 10} required /></label>
      <label className="field-label">Lesson text
        <textarea className="field" name="body" defaultValue={initial?.content} rows={5} maxLength={5000} required />
      </label>
    </>}
    </>
  );
}
