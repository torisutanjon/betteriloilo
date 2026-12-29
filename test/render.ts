// Node strips types but not JSX: import this to load a .tsx module in a test.
import { readFileSync } from 'node:fs';
import { registerHooks } from 'node:module';
import ts from 'typescript';

registerHooks({
  resolve: (specifier, context, next) => next(specifier === 'next/link' ? 'next/link.js' : specifier, context),
  load: (url, context, next) => {
    // A stylesheet means nothing to a test.
    if (url.endsWith('.css')) return { format: 'module', source: '', shortCircuit: true };
    if (!url.endsWith('.tsx')) return next(url, context);
    const { outputText } = ts.transpileModule(readFileSync(new URL(url), 'utf8'), {
      compilerOptions: { jsx: ts.JsxEmit.ReactJSX, module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ESNext },
    });
    return { format: 'module', source: outputText, shortCircuit: true };
  },
});

// path is relative to test/.
export const load = async <Module>(path: string): Promise<Module> => (await import(path)) as Module;
