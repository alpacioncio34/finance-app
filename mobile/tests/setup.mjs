// Lets Node's own test runner load the app's TypeScript: resolves the "@/" alias, removes the types
// (not every Node build can do that itself), and swaps the phone's storage for one in memory.
import { readFileSync } from 'node:fs';
import { registerHooks } from 'node:module';

import ts from 'typescript';

const src = new URL('../src/', import.meta.url);

registerHooks({
  resolve(specifier, context, next) {
    if (specifier === '@react-native-async-storage/async-storage') return next(new URL('./storage.mjs', import.meta.url).href, context);
    if (specifier.startsWith('@/')) return { url: new URL(`${specifier.slice(2)}.ts`, src).href, format: 'module', shortCircuit: true };
    return next(specifier, context);
  },
  load(url, context, next) {
    if (!url.endsWith('.ts')) return next(url, context);
    const { outputText } = ts.transpileModule(readFileSync(new URL(url), 'utf8'), {
      compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ESNext },
    });
    return { format: 'module', source: outputText, shortCircuit: true };
  },
});
