/** Browser and desktop version of files.ts. */

import { isIOS } from '@/lib/ios';

export async function saveTextFile(name: string, text: string, mimeType: string): Promise<boolean> {
  // An app on the iPhone's Home Screen has no downloads list, so use the share sheet there ("Save to Files")
  if (isIOS()) {
    const file = new File([text], name, { type: mimeType });
    if (navigator.canShare?.({ files: [file] })) {
      try {
        await navigator.share({ files: [file] });
        return true;
      } catch (e) {
        if (e instanceof DOMException && e.name === 'AbortError') throw new Error('Nothing was saved: the share sheet was closed.');
        // Anything else: fall through to a normal download
      }
    }
  }
  const url = URL.createObjectURL(new Blob([text], { type: mimeType }));
  const link = document.createElement('a');
  link.href = url;
  link.download = name;
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 60_000);
  return true;
}

export function pickTextFile(): Promise<string | null> {
  return new Promise((resolve, reject) => {
    const input = document.createElement('input');
    input.type = 'file';
    // Safari on the iPhone can lose the answer of an input that isn't part of the page
    input.style.display = 'none';
    document.body.appendChild(input);
    input.onchange = () => {
      const file = input.files?.[0];
      input.remove();
      if (file) file.text().then(resolve, reject);
      else resolve(null);
    };
    input.oncancel = () => {
      input.remove();
      resolve(null);
    };
    input.click();
  });
}
