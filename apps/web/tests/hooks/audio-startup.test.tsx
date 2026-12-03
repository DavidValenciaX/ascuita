import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, onTestFinished, vi } from 'vitest';
import EventEmitter from 'eventemitter3';

const mocks = vi.hoisted(() => ({
  audioContext: vi.fn(),
  prepare: vi.fn(),
  stop: vi.fn(),
  dispose: vi.fn(),
  addWorklet: vi.fn(),
  connect: vi.fn(),
  disconnect: vi.fn(),
  send: vi.fn(),
  sendToolResults: vi.fn(),
  updateInstructions: vi.fn(),
  stopPlayback: vi.fn(),
  native: false,
}));

vi.mock('@capacitor/core', () => ({ Capacitor: { isNativePlatform: () => mocks.native } }));

vi.mock('@/lib/utils', () => ({ audioContext: mocks.audioContext }));
vi.mock('@/lib/audio-recorder', () => ({ AudioRecorder: class {
  prepare = mocks.prepare;
  stop = mocks.stop;
  dispose = mocks.dispose;
} }));
vi.mock('@/lib/audio-streamer', () => ({ AudioStreamer: class {
  context: AudioContext;
  addWorklet = mocks.addWorklet;
  stop = mocks.stopPlayback;
  setOutputGain = vi.fn();
  constructor(context: AudioContext) { this.context = context; }
} }));
vi.mock('@/lib/realtime-client', () => ({ RealtimeClient: class extends EventEmitter {
  connect = mocks.connect;
  disconnect = (...args: unknown[]) => { mocks.disconnect(...args); this.emit('sessionreset'); };
  loadConfiguration = vi.fn().mockRejectedValue(new Error('Test configuration unavailable'));
  send = mocks.send;
  sendToolResults = mocks.sendToolResults;
  updateInstructions = mocks.updateInstructions;
  resumed = false;
} }));
vi.mock('@/components/avatar/basic-face/BasicFace', () => ({
  default: () => <canvas />,
}));
vi.mock('@/hooks/useUserAgents', () => ({ saveUserAgent: vi.fn() }));
vi.mock('@/hooks/useUserMemories', () => {
  const state = {
    memories: [],
    memoryEnabled: false,
    memorySettingsLoading: false,
    saveMemory: vi.fn(),
    deleteMemory: vi.fn(),
  };
  return { useUserMemories: () => state };
});

import { LiveAPIProvider, useLiveAPIContext } from '@/contexts/LiveAPIContext';
import LoadingScreen from '@/components/avatar/LoadingScreen';
import AgentAvatar from '@/components/avatar/agent-avatar/AgentAvatar';
import { useAgent, useAuthGate, useConversationResume, useUser } from '@/lib/state';
import { Ascuita } from '@/lib/presets/agents';
import { saveUserAgent } from '@/hooks/useUserAgents';
import * as memoryHandler from '@/lib/memory-tool-handler';
import { useLanguage } from '@/lib/i18n';
import type { UseLiveApiResults } from '@/hooks/media/use-live-api';

let api: UseLiveApiResults;
let root: Root;
let container: HTMLDivElement;

function CaptureAPI() {
  api = useLiveAPIContext();
  return <><LoadingScreen /><AgentAvatar /></>;
}

beforeEach(async () => {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
  vi.clearAllMocks();
  mocks.native = false;
  localStorage.clear();
  mocks.audioContext.mockResolvedValue({ state: 'running', close: vi.fn().mockResolvedValue(undefined) });
  mocks.prepare.mockResolvedValue(undefined);
  mocks.addWorklet.mockResolvedValue(undefined);
  useAuthGate.setState({ authReady: true, trialExpired: false, isAuthenticated: false, introPlaying: false });
  useConversationResume.setState({ pending: null });
  useAgent.setState({ current: Ascuita, availablePresets: [Ascuita], availablePersonal: [] });
  useUser.setState({ uid: '' });
  useLanguage.setState({ language: 'es' });
  container = document.createElement('div');
  document.body.append(container);
  await mount();
});

async function mount() {
  root = createRoot(container);
  await act(async () => { root.render(<LiveAPIProvider><CaptureAPI /></LiveAPIProvider>); });
}

async function remount() {
  await act(async () => root.unmount());
  await mount();
}

afterEach(async () => {
  await act(async () => root.unmount());
  container.remove();
  vi.unstubAllGlobals();
  vi.useRealTimers();
  vi.restoreAllMocks();
});

describe('conversation ownership', () => {
  const history = [{ role: 'user' as const, text: 'Private text from account A' }];
  function queueResume() {
    useConversationResume.getState().setPending({ userId: 'account-a', conversationId: 'old-chat',
      agentId: Ascuita.id, agentName: Ascuita.name, messages: history });
  }

  it('does not send the previous account history with the next account token', async () => {
    await act(async () => { useUser.setState({ uid: 'account-a' }); queueResume(); });
    await act(async () => { useUser.setState({ uid: '' }); });
    await act(async () => {
      useUser.setState({ uid: 'account-b' });
      root.render(<LiveAPIProvider authToken="token-b"><CaptureAPI /></LiveAPIProvider>);
    });
    await act(async () => api.startAudio());
    await act(async () => api.connect());
    const sent = mocks.connect.mock.calls.at(-1)!;
    expect(sent[1]).toBe('token-b');
    expect(sent[3]).toBeUndefined();
    expect(sent[4]).toBeUndefined();
    expect(useConversationResume.getState().pending).toBeNull();
  });

  it('discards pending history when another agent is selected', async () => {
    await act(async () => { useUser.setState({ uid: 'account-a' }); queueResume(); });
    await act(async () => { useAgent.setState({ current: { ...Ascuita, id: 'another-agent' } }); });
    await act(async () => api.startAudio());
    await act(async () => api.connect());
    expect(mocks.connect.mock.calls.at(-1)?.slice(3)).toEqual([undefined, undefined]);
    expect(useConversationResume.getState().pending).toBeNull();
  });

  it('resumes the matching conversation and consumes the request only after success', async () => {
    await act(async () => { useUser.setState({ uid: 'account-a' }); queueResume(); });
    await act(async () => api.startAudio());
    mocks.connect.mockResolvedValueOnce(false);
    await act(async () => api.connect());
    expect(useConversationResume.getState().pending).not.toBeNull();
    mocks.connect.mockResolvedValueOnce(true);
    await act(async () => api.connect());
    expect(mocks.connect.mock.calls.at(-1)?.slice(3)).toEqual(['old-chat', history]);
    expect(useConversationResume.getState().pending).toBeNull();
  });

  it('new chat discards an unconsumed resume request', async () => {
    await act(async () => { useUser.setState({ uid: 'account-a' }); queueResume(); });
    await act(async () => api.disconnect());
    expect(useConversationResume.getState().pending).toBeNull();
  });
});

describe('agent change confirmations', () => {
  const edits = [
    { name: 'name', field: 'name', args: { name: 'Atlas' }, value: 'Atlas' },
    { name: 'personality', field: 'personality', args: { personality: 'A gentle pirate' }, value: 'A gentle pirate' },
    { name: 'color', field: 'bodyColor', args: { color: '#ea4335' }, value: '#ea4335' },
  ] as const;
  const first = { ...Ascuita, id: 'first', name: 'First', isPreset: false };
  const second = { ...Ascuita, id: 'second', name: 'Second', isPreset: false };
  async function selectFirst() {
    await act(async () => { useAgent.setState({ current: first, availablePersonal: [first, second] }); });
  }
  async function call(name: string, args: Record<string, unknown>, callId = name) {
    await act(async () => { api.client.emit('toolcall', { calls: [{ callId, name, args }] }); });
  }

  it.each(edits)('confirms $name only within the same agent session and updates its live instructions', async edit => {
    await selectFirst();
    await call(`set_agent_${edit.name}`, edit.args);
    await call(`confirm_agent_${edit.name}`, {});
    expect(useAgent.getState().current[edit.field]).toBe(edit.value);
    expect(saveUserAgent).toHaveBeenCalledWith(expect.objectContaining({ [edit.field]: edit.value }));
    expect(mocks.updateInstructions).toHaveBeenCalledWith(expect.stringContaining(edit.name === 'color' ? 'rojo' : edit.value));
  });

  it.each(edits)('cannot confirm the previous agent $name proposal on the next agent', async edit => {
    await selectFirst();
    await call(`set_agent_${edit.name}`, edit.args);
    await act(async () => { await api.disconnect(); useAgent.setState({ current: second }); });
    await call(`confirm_agent_${edit.name}`, {});
    expect(useAgent.getState().current).toEqual(second);
    expect(saveUserAgent).not.toHaveBeenCalled();
    expect(mocks.sendToolResults).toHaveBeenLastCalledWith([expect.objectContaining({ result: expect.objectContaining({ success: false }) })]);
  });

  it.each(['sessionreset', 'close', 'open'] as const)('clears pending changes on %s', async event => {
    await selectFirst();
    await call('set_agent_name', { name: 'Atlas' });
    await act(async () => { api.client.emit(event); });
    await call('confirm_agent_name', {});
    expect(useAgent.getState().current.name).toBe('First');
    expect(saveUserAgent).not.toHaveBeenCalled();
  });

  it('invalidates the proposal when its tool call is cancelled', async () => {
    await selectFirst();
    await call('set_agent_name', { name: 'Atlas' }, 'proposal');
    await act(async () => { api.client.emit('toolcallcancellation', { callIds: ['proposal'] }); });
    await call('confirm_agent_name', {});
    expect(useAgent.getState().current.name).toBe('First');
  });

  it('discards a tool handler that finishes after disconnection', async () => {
    await selectFirst();
    let finish!: (value: null) => void;
    vi.spyOn(memoryHandler, 'executeMemoryToolCall').mockImplementationOnce(() => new Promise(resolve => { finish = resolve; }));
    await call('set_agent_name', { name: 'Atlas' });
    await act(async () => { await api.disconnect(); finish(null); });
    await call('confirm_agent_name', {});
    expect(useAgent.getState().current.name).toBe('First');
    expect(saveUserAgent).not.toHaveBeenCalled();
  });

  it('does not carry proposals to a different account', async () => {
    await selectFirst();
    await call('set_agent_name', { name: 'Atlas' });
    await act(async () => { useUser.setState({ uid: 'next-account' }); });
    await call('confirm_agent_name', {});
    expect(useAgent.getState().current.name).toBe('First');
  });
});

describe('explicit audio start', () => {
  it('greets once for a new session and stops playback on interruption', async () => {
    vi.useFakeTimers();
    await act(async () => api.startAudio());
    await act(async () => { api.client.emit('ready', {
      provider: 'gemini', model: 'test', voice: { mode: 'agent' }, resumed: false,
      audio: { inputSampleRate: 16000, outputSampleRate: 24000, channels: 1, format: 'pcm_s16le' },
      capabilities: { tools: true, webSearch: true, nativeResumption: true },
    }); });
    await act(async () => vi.advanceTimersByTimeAsync(2000));
    expect(mocks.send).toHaveBeenCalledOnce();
    expect(mocks.send.mock.calls[0].slice(1)).toEqual([true, false]);
    await act(async () => { api.client.emit('interrupted'); });
    expect(mocks.stopPlayback).toHaveBeenCalledOnce();
    expect(useAuthGate.getState().introPlaying).toBe(false);
  });

  it.each(['gemini', 'qwen'] as const)('does not repeat a greeting after recovering a %s session', async provider => {
    vi.useFakeTimers();
    await act(async () => api.startAudio());
    Object.assign(api.client, { resumed: true });
    await act(async () => { api.client.emit('ready', {
      provider, model: 'test', voice: { mode: provider === 'qwen' ? 'fixed' : 'agent' }, resumed: true,
      audio: { inputSampleRate: 16000, outputSampleRate: 24000, channels: 1, format: 'pcm_s16le' },
      capabilities: { tools: true, webSearch: true, nativeResumption: provider === 'gemini' },
    }); });
    await act(async () => vi.advanceTimersByTimeAsync(2000));
    expect(mocks.send).not.toHaveBeenCalled();
    expect(useAuthGate.getState().introPlaying).toBe(false);
  });

  it('clears resumable state when the account changes', async () => {
    mocks.disconnect.mockClear();
    await act(async () => { useUser.setState({ uid: 'another-account' }); });
    expect(mocks.disconnect).toHaveBeenCalledWith();
    expect(api.connected).toBe(false);
  });
  it('shows the start button without opening audio, requesting the mic, or connecting', async () => {
    expect(container.querySelector('button')?.textContent).toContain('Empezar a conversar');
    expect(container.textContent).toContain('micrófono');
    expect(mocks.audioContext).not.toHaveBeenCalled();
    expect(mocks.prepare).not.toHaveBeenCalled();
    await act(async () => api.connect());
    expect(mocks.connect).not.toHaveBeenCalled();
  });

  it('mounts the avatar behind the welcome screen before microphone permission', () => {
    expect(api.audioReady).toBe(false);
    expect(container.querySelector('[role="dialog"]')).not.toBeNull();
    expect(container.querySelector('.agent-avatar canvas')).not.toBeNull();
    expect(mocks.audioContext).not.toHaveBeenCalled();
    expect(mocks.prepare).not.toHaveBeenCalled();
    expect(mocks.connect).not.toHaveBeenCalled();
  });

  it('keeps keyboard focus on the start and privacy controls while the gate is open', () => {
    const button = container.querySelector('button')!;
    const privacy = container.querySelector('a')!;
    expect(document.activeElement).toBe(button);
    button.dispatchEvent(new KeyboardEvent('keydown', { key: 'Tab', shiftKey: true, bubbles: true, cancelable: true }));
    expect(document.activeElement).toBe(privacy);
    privacy.dispatchEvent(new KeyboardEvent('keydown', { key: 'Tab', bubbles: true, cancelable: true }));
    expect(document.activeElement).toBe(button);
  });

  it('unlocks both sides immediately on click and waits for permission before connecting', async () => {
    let allow!: () => void;
    mocks.prepare.mockReturnValue(new Promise<void>(resolve => { allow = resolve; }));
    await act(async () => {
      container.querySelector('button')!.click();
      expect(mocks.audioContext).toHaveBeenCalledOnce();
      expect(mocks.prepare).toHaveBeenCalledOnce();
    });
    expect(api.audioReady).toBe(false);
    expect(container.querySelector('button')?.disabled).toBe(true);
    expect(container.querySelector('[role="status"]')?.textContent).toContain('Permite el acceso');
    await act(async () => api.connect());
    expect(mocks.connect).not.toHaveBeenCalled();

    await act(async () => { allow(); });
    expect(api.audioReady).toBe(true);
    await act(async () => api.connect());
    expect(mocks.connect).toHaveBeenCalledOnce();
  });

  it('coalesces repeated clicks into one microphone request', async () => {
    let allow!: () => void;
    mocks.prepare.mockReturnValue(new Promise<void>(resolve => { allow = resolve; }));
    await act(async () => {
      const first = api.startAudio();
      const second = api.startAudio();
      expect(mocks.prepare).toHaveBeenCalledOnce();
      allow();
      await Promise.all([first, second]);
    });
    expect(api.audioReady).toBe(true);
  });

  it('explains a denied permission, stays disconnected, and offers a working retry', async () => {
    mocks.prepare.mockRejectedValueOnce(new DOMException('Denied', 'NotAllowedError'));
    await act(async () => container.querySelector('button')!.click());
    expect(api.audioReady).toBe(false);
    expect(container.querySelector('[role="alert"]')?.textContent).toContain('bloqueado');
    expect(container.querySelector('button')?.textContent).toContain('Volver a intentar');
    expect(mocks.connect).not.toHaveBeenCalled();

    await act(async () => container.querySelector('button')!.click());
    expect(api.audioReady).toBe(true);
    expect(mocks.prepare).toHaveBeenCalledTimes(2);
  });

  it('drops the permission wording when the microphone is already allowed', async () => {
    Object.defineProperty(navigator, 'permissions', { configurable: true, value: {
      query: vi.fn().mockResolvedValue({ state: 'granted', addEventListener: vi.fn(), removeEventListener: vi.fn() }),
    } });
    onTestFinished(() => { delete (navigator as { permissions?: unknown }).permissions; });
    await remount();
    expect(container.querySelector('h1')?.textContent).toBe('Todo listo para conversar con Ascuita');
    let allow!: () => void;
    mocks.prepare.mockReturnValue(new Promise<void>(resolve => { allow = resolve; }));
    await act(async () => container.querySelector('button')!.click());
    expect(container.textContent).not.toContain('Permite el acceso');
    await act(async () => { allow(); });
    expect(api.audioReady).toBe(true);
  });

  it('starts audio without a tap on Android after it worked once', async () => {
    await act(async () => container.querySelector('button')!.click());
    expect(localStorage.getItem('ascuita.audioStartedBefore')).toBe('1');
    mocks.native = true;
    mocks.prepare.mockClear();
    await remount();
    expect(mocks.prepare).toHaveBeenCalledOnce();
    expect(api.audioReady).toBe(true);
    expect(container.querySelector('.audio-welcome')).toBeNull();
  });

  it('does not auto-start on Android the first time', async () => {
    mocks.native = true;
    await remount();
    expect(mocks.prepare).not.toHaveBeenCalled();
    expect(container.querySelector('.audio-welcome')).not.toBeNull();
  });

  it('does not auto-start on the web even after audio worked once', async () => {
    localStorage.setItem('ascuita.audioStartedBefore', '1');
    await remount();
    expect(mocks.prepare).not.toHaveBeenCalled();
    expect(container.querySelector('.audio-welcome')).not.toBeNull();
  });

  it('falls back to the button on Android when the remembered permission was revoked', async () => {
    localStorage.setItem('ascuita.audioStartedBefore', '1');
    mocks.native = true;
    mocks.prepare.mockRejectedValueOnce(new DOMException('Denied', 'NotAllowedError'));
    await remount();
    expect(container.querySelector('[role="alert"]')?.textContent).toContain('bloqueado');
    expect(container.querySelector('button')?.textContent).toContain('Volver a intentar');
    expect(localStorage.getItem('ascuita.audioStartedBefore')).toBeNull();
  });
});
