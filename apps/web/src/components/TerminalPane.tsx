'use client';

import { useEffect, useRef, useState } from 'react';
import { Terminal } from 'xterm';
import { FitAddon } from 'xterm-addon-fit';
import 'xterm/css/xterm.css';
import { io, type Socket } from 'socket.io-client';
import type {
  ClientToServerEvents,
  ServerToClientEvents,
} from '@ralph-director/socket-events';

interface Props {
  sessionId: string | null;
  runtimeUrl: string;
  onClosed?: () => void;
}

export function TerminalPane({ sessionId, runtimeUrl, onClosed }: Props) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const termRef = useRef<Terminal | null>(null);
  const fitRef = useRef<FitAddon | null>(null);
  const socketRef = useRef<Socket<ServerToClientEvents, ClientToServerEvents> | null>(null);
  const [attached, setAttached] = useState(false);

  useEffect(() => {
    if (!containerRef.current) return;
    const term = new Terminal({
      cursorBlink: true,
      fontFamily: 'ui-monospace, SFMono-Regular, Menlo, monospace',
      fontSize: 13,
      theme: { background: '#0b1020' },
      convertEol: true,
    });
    const fit = new FitAddon();
    term.loadAddon(fit);
    term.open(containerRef.current);
    fit.fit();
    termRef.current = term;
    fitRef.current = fit;

    const onResize = () => fit.fit();
    window.addEventListener('resize', onResize);
    return () => {
      window.removeEventListener('resize', onResize);
      term.dispose();
    };
  }, []);

  useEffect(() => {
    if (!sessionId) return;
    if (!termRef.current) return;

    const socket: Socket<ServerToClientEvents, ClientToServerEvents> = io(runtimeUrl, {
      transports: ['websocket'],
      withCredentials: true,
    });
    socketRef.current = socket;

    socket.on('connect', () => {
      socket.emit('session:attach', { sessionId }, (resp) => {
        if (resp.ok) {
          setAttached(true);
          if (fitRef.current && termRef.current) {
            fitRef.current.fit();
            socket.emit('terminal:resize', {
              sessionId,
              cols: termRef.current.cols,
              rows: termRef.current.rows,
            });
          }
        } else {
          termRef.current?.writeln(`\r\n[director] attach failed: ${resp.error ?? 'unknown'}`);
        }
      });
    });

    socket.on('session:output', ({ chunk }) => {
      termRef.current?.write(chunk);
    });
    socket.on('session:closed', () => {
      termRef.current?.writeln('\r\n[director] session closed.');
      setAttached(false);
      onClosed?.();
    });

    const term = termRef.current;
    const dataDisposable = term.onData((data) => {
      socket.emit('terminal:input', { sessionId, data });
    });
    const resizeDisposable = term.onResize(({ cols, rows }) => {
      socket.emit('terminal:resize', { sessionId, cols, rows });
    });

    return () => {
      dataDisposable.dispose();
      resizeDisposable.dispose();
      socket.emit('session:detach', { sessionId });
      socket.disconnect();
      socketRef.current = null;
      setAttached(false);
    };
  }, [sessionId, runtimeUrl, onClosed]);

  return (
    <div className="rounded-lg border border-ralph-border bg-black/30 overflow-hidden">
      <div className="flex items-center justify-between px-3 py-2 border-b border-ralph-border text-xs">
        <span className="text-slate-400">Terminal</span>
        <span className={attached ? 'text-ralph-ok' : 'text-slate-500'}>
          {attached ? '● attached' : '○ idle'}
        </span>
      </div>
      <div ref={containerRef} className="h-[420px] w-full" />
    </div>
  );
}
