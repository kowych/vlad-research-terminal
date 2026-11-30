// Presentation only. Save reads this same editable field; accounting never
// infers a result from the execution reason or prices.
export function suggestCloseResult(form: HTMLFormElement, remaining: number, edited = false) {
 const value = (name: string) => {
  const field = form.elements.namedItem(name);
  return field && 'value' in field ? field as {value: string} : null;
 };
 const result = value('resultR'), source = value('_closeRSource');
 if (!result || !source) return;
 if (edited || (source.value === 'automatic' && result.value !== '-1')) source.value = 'manual';
 const fullOriginalSL = remaining === 100 && Number(value('percent')?.value) === 100 && value('reason')?.value === 'stop-loss';
 if (source.value === 'automatic' && !fullOriginalSL) { result.value = ''; source.value = ''; }
 if (fullOriginalSL && result.value === '' && source.value !== 'manual') { result.value = '-1'; source.value = 'automatic'; }
}
