import { useEffect, useMemo, useRef, useState } from 'react';
import { Terminal } from '@xterm/xterm';
import { FitAddon } from '@xterm/addon-fit';
import { RotateCcw } from 'lucide-react';
import { useApplyTheme } from './ui/useApplyTheme';
import { xtermThemeFromCss, watchThemeFor } from './ui/xtermTheme';
import { WindowFrame, WindowStatusBar } from '@grove/ui';
const FrameNoDrag = (WindowFrame as unknown as { NoDrag?: React.ComponentType<React.PropsWithChildren> }).NoDrag ?? (({ children }: React.PropsWithChildren) => <>{children}</>);

function createTerminal(): Terminal {
  return new Terminal({
    allowProposedApi: true,
    theme: xtermThemeFromCss(),
    fontFamily: 'JetBrains Mono, Cascadia Code, Fira Code, ui-monospace, monospace',
    fontSize: 13,
    lineHeight: 1.45,
    cursorBlink: true,
    scrollback: 20000,
  });
}

export function OpenClaudeWindowView() {
  useApplyTheme();

  const params = useMemo(() => new URLSearchParams(window.location.search), []);
  const initialCwd = params.get('cwd') || undefined;
  const command = params.get('command') || 'openclaude';

  const containerRef = useRef<HTMLDivElement>(null);
  const termRef = useRef<Terminal | null>(null);
  const fitRef = useRef<FitAddon | null>(null);
  const [homeDir, setHomeDir] = useState('');
  const [sessionKey, setSessionKey] = useState(0);
  const tabId = useMemo(() => `openclaude-${sessionKey}`, [sessionKey]);

  useEffect(() => {
    window.grove.openClaude
      .getHome()
      .then(setHomeDir)
      .catch(() => {});
  }, []);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    const term = createTerminal();
    const fit = new FitAddon();
    let cancelled = false;

    term.loadAddon(fit);
    term.open(container);
    term.focus();
    termRef.current = term;
    fitRef.current = fit;

    term.onData((data) => window.grove.openClaude.ptyWrite(tabId, data));
    window.grove.openClaude.onPtyData(tabId, (data) => term.write(data));
    window.grove.openClaude.onPtyExit(tabId, () => {
      term.writeln('');
      term.writeln('\x1b[90m[OpenClaude session ended]\x1b[0m');
    });

    const ro = new ResizeObserver(() => {
      try {
        fit.fit();
        window.grove.openClaude.ptyResize(tabId, term.cols, term.rows);
      } catch {}
    });
    ro.observe(container);

    const unwatchTheme = watchThemeFor(term);

    requestAnimationFrame(async () => {
      if (cancelled) return;
      fit.fit();
      const result = await window.grove.openClaude.ptyStart(tabId, {
        cols: term.cols,
        rows: term.rows,
        cwd: initialCwd || homeDir || undefined,
        command,
      });
      if (!result.ok) {
        term.writeln(`\x1b[31m${result.error || 'Could not start OpenClaude'}\x1b[0m`);
      }
    });

    return () => {
      cancelled = true;
      ro.disconnect();
      unwatchTheme();
      window.grove.openClaude.offPtyData(tabId);
      window.grove.openClaude.offPtyExit(tabId);
      window.grove.openClaude.cleanup(tabId).catch(() => {});
      term.dispose();
      termRef.current = null;
      fitRef.current = null;
    };
  }, [command, homeDir, initialCwd, tabId]);

  const restartAction = (
    <FrameNoDrag>
      <button
        onClick={() => setSessionKey((v) => v + 1)}
        title="Restart session"
        aria-label="Restart session"
        className={
          'flex h-6 w-6 flex-shrink-0 items-center justify-center rounded-mg ' +
          'border border-[var(--ds-border-subtle)] bg-[var(--ds-copy-bg)] ' +
          'text-[var(--ds-copy-color)] cursor-pointer ' +
          'transition-colors hover:bg-[var(--secondary)] hover:text-[var(--c-t1)]'
        }
      >
        <RotateCcw size={12} />
      </button>
    </FrameNoDrag>
  );

  return (
    <WindowFrame
      title="OpenClaude"
      active
      variant="terminal"
      animated
      footer={
        <WindowStatusBar
          left={<span>Session {sessionKey > 0 ? `#${sessionKey + 1}` : '#1'}</span>}
          right={
            <>
              <span>OpenClaude</span>
              {restartAction}
            </>
          }
        />
      }
    >
      <div
        ref={containerRef}
        style={{
          flex: 1,
          minHeight: 0,
          overflow: 'hidden',
          padding: '10px 12px',
        }}
      />
    </WindowFrame>
  );
}
