import { useEffect, useState } from 'react';

export type MicrophonePermission = 'granted' | 'denied' | 'prompt' | 'unknown';

const AUDIO_STARTED_KEY = 'ascuita.audioStartedBefore';

/** Reads the browser's stored microphone decision without prompting the user. */
export function useMicrophonePermission(): MicrophonePermission {
  const [permission, setPermission] = useState<MicrophonePermission>('unknown');

  useEffect(() => {
    let status: PermissionStatus | undefined;
    let cancelled = false;
    const update = () => {
      if (!cancelled && status) setPermission(status.state as MicrophonePermission);
    };
    // Some browsers (older Firefox, Safari) reject the 'microphone' name.
    navigator.permissions?.query({ name: 'microphone' as PermissionName })
      .then(value => {
        status = value;
        update();
        status.addEventListener('change', update);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
      status?.removeEventListener('change', update);
    };
  }, []);

  return permission;
}

/** Whether audio (microphone included) started successfully on this device before. */
export function hasStartedAudioBefore(): boolean {
  try { return localStorage.getItem(AUDIO_STARTED_KEY) === '1'; } catch { return false; }
}

export function rememberAudioStarted(started: boolean) {
  try {
    if (started) localStorage.setItem(AUDIO_STARTED_KEY, '1');
    else localStorage.removeItem(AUDIO_STARTED_KEY);
  } catch { /* storage unavailable */ }
}
