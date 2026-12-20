// Never publish local-path literals from third-party descriptions.
import { assertPublicText } from './utils.mjs';
export function publicDescription(raw) {
  const text = Array.from(
    String(raw || '')
      .replace(/\s+/g, ' ')
      .trim(),
  )
    .slice(0, 140)
    .join('');
  try {
    assertPublicText(text);
    return text;
  } catch {
    return '';
  }
}
