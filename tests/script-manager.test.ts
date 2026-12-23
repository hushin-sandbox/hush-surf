import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import vm from 'node:vm';
import {
  buildFinalizeCode,
  wrapUserConfigCode,
} from '../src/background/script-manager.ts';

function runInjectionSequence(rawCode: string, expectUserConfig: boolean) {
  let configExecuted = false;
  const reportedErrors: unknown[] = [];
  let userRan = false;

  const sandbox = vm.createContext({
    __hushSurfBootstrap: {
      getApi: () => ({
        notify: () => {
          userRan = true;
        },
      }),
      markConfigExecuted: () => {
        configExecuted = true;
      },
      reportConfigError: (err: unknown) => {
        reportedErrors.push(err);
      },
      finalize: (opts?: { expectUserConfig?: boolean }) => {
        if (opts?.expectUserConfig && !configExecuted) {
          reportedErrors.push(new SyntaxError('parse failed'));
        }
      },
    },
  });

  if (expectUserConfig) {
    try {
      new vm.Script(wrapUserConfigCode(rawCode)).runInContext(sandbox);
    } catch {
      // Simulates Chrome rejecting the user config script on parse-time SyntaxError
    }
  }
  new vm.Script(buildFinalizeCode(expectUserConfig)).runInContext(sandbox);

  return { configExecuted, reportedErrors, userRan };
}

describe('user config script wrapping and SyntaxError detection', () => {
  it('marks valid config as executed and runs without errors', () => {
    const res = runInjectionSequence('api.notify("ok");', true);
    assert.equal(res.configExecuted, true);
    assert.equal(res.userRan, true);
    assert.equal(res.reportedErrors.length, 0);
  });

  it('reports runtime errors inside wrapped user config', () => {
    const res = runInjectionSequence('throw new Error("boom");', true);
    assert.equal(res.configExecuted, true);
    assert.equal(res.reportedErrors.length, 1);
    assert.match(String(res.reportedErrors[0]), /boom/);
  });

  it('detects parse-time SyntaxError via missing markConfigExecuted before finalize', () => {
    const res = runInjectionSequence('const broken = ;', true);
    assert.equal(res.configExecuted, false);
    assert.equal(res.reportedErrors.length, 1);
    assert.ok(res.reportedErrors[0] instanceof SyntaxError);
  });

  it('does not report error when no user config is expected', () => {
    const res = runInjectionSequence('', false);
    assert.equal(res.configExecuted, false);
    assert.equal(res.reportedErrors.length, 0);
  });
});
