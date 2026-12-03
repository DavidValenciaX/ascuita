import { useLiveAPIContext } from '@/contexts/LiveAPIContext';
import { useAuthGate } from '@/lib/state';
import { useTranslation } from '@/lib/i18n';
import { hasStartedAudioBefore, useMicrophonePermission } from '@/lib/microphone-permission';
import { Capacitor } from '@capacitor/core';
import { useEffect, useRef, useState } from 'react';
import MicrophoneButtonVisual from './MicrophoneButtonVisual';

export default function LoadingScreen() {
  const { connecting, fatalError, displayError, audioReady, audioStarting, audioError, startAudio } = useLiveAPIContext();
  const { authReady, trialExpired, isAuthenticated } = useAuthGate();
  const { t, language } = useTranslation();
  const micPermission = useMicrophonePermission();
  const startButtonRef = useRef<HTMLButtonElement>(null);
  // The Android WebView plays audio without a user gesture, so once the microphone
  // has worked on this device the app can start audio without asking for a tap.
  const [autoStart] = useState(() => Capacitor.isNativePlatform() && hasStartedAudioBefore());
  const autoStartAttempted = useRef(false);

  const gateOpen = authReady && !(trialExpired && !isAuthenticated) && !fatalError && !displayError && !audioReady;
  const autoStarting = autoStart && !audioError;

  useEffect(() => {
    if (!gateOpen || !autoStart || autoStartAttempted.current) return;
    autoStartAttempted.current = true;
    void startAudio();
  }, [gateOpen, autoStart, startAudio]);

  useEffect(() => {
    if (authReady && !audioReady && !audioStarting) startButtonRef.current?.focus();
  }, [authReady, audioReady, audioStarting, isAuthenticated]);

  if (trialExpired && !isAuthenticated) return null;
  if (!authReady) return null;
  if (fatalError || displayError) return null;
  if (audioReady && !connecting) return null;

  if (!audioReady && !autoStarting) {
    const granted = micPermission === 'granted';
    return (
      <section
        className="audio-welcome"
        role="dialog"
        aria-modal="true"
        aria-labelledby="audio-welcome-title"
        onKeyDown={event => {
          if (event.key !== 'Tab') return;
          const controls = event.currentTarget.querySelectorAll<HTMLElement>('button:not(:disabled), a[href]');
          const first = controls[0];
          const last = controls[controls.length - 1];
          if (event.shiftKey && document.activeElement === first) {
            event.preventDefault();
            last?.focus();
          } else if (!event.shiftKey && document.activeElement === last) {
            event.preventDefault();
            first?.focus();
          }
        }}
      >
        <div className="audio-welcome__content">
          <h1 id="audio-welcome-title" className="audio-welcome__title">
            {t(granted ? 'audioReadyTitle' : 'audioPermissionTitle')}
          </h1>
          <button
            type="button"
            ref={startButtonRef}
            className="audio-welcome__start"
            onClick={() => { void startAudio(); }}
            disabled={audioStarting}
            aria-busy={audioStarting}
            aria-describedby="audio-welcome-title"
          >
            <span className="audio-welcome__hit-area" aria-hidden="true">
              <MicrophoneButtonVisual busy={audioStarting} />
            </span>
            <span className="audio-welcome__label">{t(audioStarting ? 'audioStarting' : audioError ? 'audioRetry' : 'audioStart')}</span>
          </button>
          <div className="audio-welcome__feedback">
            {audioStarting && !granted && <p role="status">{t('audioPermissionWaiting')}</p>}
            {audioError && <p role="alert">{t(audioError)}</p>}
          </div>
        </div>
        <a className="audio-welcome__privacy" href={language === 'es' ? '/privacidad' : '/privacy'} target="_blank" rel="noopener noreferrer">{t('legalPrivacy')}</a>
      </section>
    );
  }

  return (
    <div className="loading-screen" role="status">
      <div className="loading-screen__orb" aria-hidden="true" />
      <div className="loading-screen__text">{t(audioReady ? 'connecting' : 'audioStarting')}</div>
    </div>
  );
}
