export function ContentFields({ kind }: { kind: 'module' | 'lesson' }) {
  return (
    <>
    <label className="field-label">{kind === 'module' ? 'Module title' : 'Lesson title'}<input className="field" required name="title" maxLength={90} pattern=".*\S.*" /></label>
    {kind === 'lesson' && <>
      <label className="field-label">Duration in minutes<input className="field" name="minutes" type="number" min={1} max={240} defaultValue={10} required /></label>
      <label className="field-label">Lesson text<textarea className="field" name="body" rows={5} maxLength={5000} required /></label>
    </>}
    </>
  );
}
