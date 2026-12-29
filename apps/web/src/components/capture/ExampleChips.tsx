const EXAMPLES = [
  'Не люблю файлы длиннее 100 строк',
  'В проекте Дача — всё без покраски',
  'На рыбалке не люблю вставать раньше пяти',
];

export function ExampleChips({ onPick }: { onPick: (text: string) => void }) {
  return (
    <div className="assist__examples" role="group" aria-label="Примеры фраз">
      {EXAMPLES.map((t) => (
        <button key={t} type="button" className="chip chip--example" onClick={() => onPick(t)}>
          {t}
        </button>
      ))}
    </div>
  );
}
