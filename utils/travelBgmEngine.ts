// =============================================================================
// [5가지 감성 여행 배경음악(BGM) Web Audio API 엔진]
// - 외부 유료 API나 깨질 수 있는 외부 MP3 링크 없이 브라우저 내장 Web Audio API로
//   서로 다른 분위기의 5개 힐링·여행 트랙을 실시간 합성 및 무한 루프 재생합니다.
// - 추후 실제 MP3 음원 파일로 교체하려면 각 트랙 설정 또는 아래 생성부에서
//   new Audio('/audio/track1.mp3') 재생 로직으로 손쉽게 대체할 수 있습니다.
// =============================================================================

export type BgmTrackId =
  | 'piano_dawn'
  | 'bossa_resort'
  | 'marimba_travel'
  | 'saigon_chill'
  | 'dalat_orgel';

export interface BgmTrackMeta {
  id: BgmTrackId;
  title: string;
  moodDesc: string;
}

export const BGM_TRACKS: BgmTrackMeta[] = [
  {
    id: 'piano_dawn',
    title: '새벽 그린 위의 잔잔한 피아노 아르페지오',
    moodDesc: '차분하고 감성적인 느낌',
  },
  {
    id: 'bossa_resort',
    title: '남국의 여유로운 보사노바 · 어쿠스틱 코드',
    moodDesc: '따뜻한 휴양지 느낌',
  },
  {
    id: 'marimba_travel',
    title: '설레는 여행의 시작 마림바 · 벨 멜로디',
    moodDesc: '밝고 산뜻한 느낌',
  },
  {
    id: 'saigon_chill',
    title: '사이공강 야경 몽환적 칠아웃 신스 패드',
    moodDesc: '세련된 라운지 느낌',
  },
  {
    id: 'dalat_orgel',
    title: '달랏 고원의 바람 오르골 · 스트링 하모니',
    moodDesc: '편안한 힐링 느낌',
  },
];

export const pickRandomBgmTrack = (excludeTrackId?: BgmTrackId | null): BgmTrackMeta => {
  const candidates = excludeTrackId
    ? BGM_TRACKS.filter((t) => t.id !== excludeTrackId)
    : BGM_TRACKS;
  const pool = candidates.length > 0 ? candidates : BGM_TRACKS;
  const idx = Math.floor(Math.random() * pool.length);
  return pool[idx];
};

export interface TravelBgmController {
  track: BgmTrackMeta;
  setMuted: (muted: boolean) => void;
  resumeIfNeeded: () => void;
  stop: () => void;
}

export const createTravelBgmPlayer = (
  track: BgmTrackMeta,
  initialMuted: boolean
): TravelBgmController => {
  try {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;

    if (!AudioCtx) {
      return { track, setMuted: () => {}, resumeIfNeeded: () => {}, stop: () => {} };
    }

    const ctx = new AudioCtx();
    if (ctx.state === 'suspended') {
      void ctx.resume().catch(() => {});
    }

    const masterGain = ctx.createGain();
    masterGain.gain.setValueAtTime(initialMuted ? 0.0001 : 0.2, ctx.currentTime);

    const warmthFilter = ctx.createBiquadFilter();
    warmthFilter.type = 'lowpass';
    warmthFilter.frequency.setValueAtTime(
      track.id === 'marimba_travel' || track.id === 'dalat_orgel' ? 2400 : 1550,
      ctx.currentTime
    );
    warmthFilter.Q.setValueAtTime(0.6, ctx.currentTime);

    const compressor = ctx.createDynamicsCompressor();
    compressor.threshold.setValueAtTime(-18, ctx.currentTime);
    compressor.ratio.setValueAtTime(4, ctx.currentTime);

    warmthFilter.connect(compressor);
    compressor.connect(masterGain);
    masterGain.connect(ctx.destination);

    let stopped = false;

    const playTone = (
      freq: number,
      startTime: number,
      duration: number,
      oscType: OscillatorType,
      peakGain: number,
      attackSec = 0.03,
      detuneCents = 0
    ) => {
      if (stopped || freq <= 0) return;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = oscType;
      osc.frequency.setValueAtTime(freq, startTime);
      if (detuneCents !== 0) {
        osc.detune.setValueAtTime(detuneCents, startTime);
      }

      const safeAttack = Math.min(attackSec, duration * 0.45);
      gain.gain.setValueAtTime(0.0001, startTime);
      gain.gain.exponentialRampToValueAtTime(Math.max(0.0002, peakGain), startTime + safeAttack);
      gain.gain.exponentialRampToValueAtTime(0.0001, startTime + duration);

      osc.connect(gain);
      gain.connect(warmthFilter);
      osc.start(startTime);
      osc.stop(startTime + duration + 0.06);
    };

    // Soft felt-piano note helper (fundamental + gentle overtone)
    const playPianoNote = (freq: number, startTime: number, duration: number, peak: number) => {
      playTone(freq, startTime, duration, 'sine', peak, 0.025);
      playTone(freq * 2, startTime, duration * 0.65, 'triangle', peak * 0.16, 0.015);
    };

    // Plucked nylon-guitar / bossa chord helper
    const playNylonPluck = (freq: number, startTime: number, duration: number, peak: number) => {
      playTone(freq, startTime, duration, 'triangle', peak, 0.012);
      playTone(freq, startTime, duration * 0.5, 'sine', peak * 0.4, 0.01);
    };

    // Woody marimba / soft bell helper
    const playMarimbaNote = (freq: number, startTime: number, duration: number, peak: number) => {
      playTone(freq, startTime, duration, 'sine', peak, 0.008);
      playTone(freq * 4, startTime, 0.08, 'sine', peak * 0.12, 0.004);
    };

    // Lush detuned chillout pad chord helper
    const playChillPad = (freqs: number[], startTime: number, duration: number, peak: number) => {
      freqs.forEach((f) => {
        playTone(f, startTime, duration, 'triangle', peak, 0.75, -5);
        playTone(f, startTime, duration, 'sine', peak * 0.85, 0.75, 5);
      });
    };

    // Delicate music-box / orgel sparkle helper
    const playOrgelNote = (freq: number, startTime: number, duration: number, peak: number) => {
      playTone(freq, startTime, duration, 'sine', peak, 0.006);
      playTone(freq * 2, startTime, duration * 0.38, 'sine', peak * 0.24, 0.005);
    };

    const scheduleBarByTrack = (barStart: number, barIdx: number): number => {
      switch (track.id) {
        // 1) 새벽 그린 위의 잔잔한 피아노 아르페지오 (Cmaj9 - Em7 - Am9 - Fmaj7)
        case 'piano_dawn': {
          const barDur = 2.6;
          const bassRoots = [130.81, 164.81, 110.0, 174.61];
          const arps = [
            [261.63, 329.63, 392.0, 493.88, 587.33, 493.88], // Cmaj9
            [246.94, 329.63, 392.0, 493.88, 587.33, 493.88], // Em7
            [220.0, 261.63, 329.63, 392.0, 493.88, 392.0], // Am9
            [174.61, 261.63, 329.63, 440.0, 523.25, 440.0], // Fmaj7
          ];
          const i = barIdx % arps.length;
          playTone(bassRoots[i], barStart, barDur + 0.15, 'triangle', 0.08, 0.35);
          arps[i].forEach((f, stepIdx) => {
            playPianoNote(f, barStart + stepIdx * 0.42, 1.55, 0.075);
          });
          return barDur;
        }

        // 2) 남국의 여유로운 보사노바/어쿠스틱 코드 (Fmaj7 - G6 - Em7 - Am7)
        case 'bossa_resort': {
          const barDur = 2.2;
          const step = barDur / 8; // 8th-note grid
          const bassProg = [
            [174.61, 130.81], // F - C
            [196.0, 146.83],  // G - D
            [164.81, 123.47], // E - B
            [110.0, 164.81],  // A - E
          ];
          const chordVoicings = [
            [261.63, 329.63, 349.23, 440.0], // Fmaj7
            [293.66, 329.63, 392.0, 493.88], // G6
            [246.94, 293.66, 329.63, 392.0], // Em7
            [261.63, 329.63, 392.0, 440.0],  // Am7
          ];
          const i = barIdx % chordVoicings.length;
          // Bossa bass: beat 1 and beat 3 (dotted feel)
          playTone(bassProg[i][0], barStart, 0.85, 'sine', 0.11, 0.02);
          playTone(bassProg[i][1], barStart + step * 3, 0.55, 'sine', 0.085, 0.02);
          playTone(bassProg[i][0], barStart + step * 4, 0.75, 'sine', 0.1, 0.02);
          playTone(bassProg[i][1], barStart + step * 7, 0.35, 'sine', 0.08, 0.02);

          // Syncopated bossa guitar comping hits: steps 0, 2.5->3, 5, 7
          const chordHits = [0, 3, 4.5, 6.5];
          chordHits.forEach((hitPos) => {
            chordVoicings[i].forEach((f, voiceIdx) => {
              playNylonPluck(f, barStart + hitPos * step + voiceIdx * 0.012, 0.52, 0.036);
            });
          });
          return barDur;
        }

        // 3) 설레는 여행의 시작 경쾌한 마림바/벨 멜로디 (Gmaj7 - D/F# - Em7 - Cmaj9)
        case 'marimba_travel': {
          const barDur = 1.8;
          const eighth = barDur / 8;
          const padRoots = [196.0, 146.83, 164.81, 130.81];
          const patterns = [
            [392.0, 493.88, 587.33, 739.99, 587.33, 493.88, 783.99, 587.33],
            [440.0, 587.33, 659.25, 739.99, 659.25, 587.33, 880.0, 659.25],
            [392.0, 493.88, 659.25, 783.99, 659.25, 493.88, 739.99, 587.33],
            [392.0, 523.25, 587.33, 659.25, 783.99, 659.25, 587.33, 523.25],
          ];
          const i = barIdx % patterns.length;
          playTone(padRoots[i], barStart, barDur + 0.1, 'triangle', 0.065, 0.25);
          patterns[i].forEach((f, stepIdx) => {
            playMarimbaNote(f, barStart + stepIdx * eighth, 0.55, stepIdx % 2 === 0 ? 0.08 : 0.06);
          });
          return barDur;
        }

        // 4) 사이공강 야경 몽환적인 칠아웃 신스 패드 (Dm9 - Bbmaj7 - Gm9 - A7sus4)
        case 'saigon_chill': {
          const barDur = 3.0;
          const chords = [
            [146.83, 220.0, 261.63, 329.63], // Dm9
            [116.54, 174.61, 220.0, 293.66], // Bbmaj7
            [196.0, 233.08, 293.66, 349.23], // Gm9
            [110.0, 164.81, 220.0, 293.66],  // A7sus4
          ];
          const sparkles = [
            [659.25, 587.33, 523.25],
            [587.33, 523.25, 440.0],
            [698.46, 587.33, 523.25],
            [659.25, 587.33, 440.0],
          ];
          const i = barIdx % chords.length;
          playChillPad(chords[i], barStart, barDur + 0.25, 0.048);
          sparkles[i].forEach((f, idx) => {
            playTone(f, barStart + 0.55 + idx * 0.85, 1.4, 'sine', 0.042, 0.08);
          });
          return barDur;
        }

        // 5) 달랏 고원의 바람 서정적인 오르골·스트링 하모니 (Dmaj7 - Bm7 - Gmaj7 - A6)
        case 'dalat_orgel':
        default: {
          const barDur = 2.4; // gentle 3/4 pastoral waltz feel (0.4s per 8th)
          const strings = [
            [146.83, 220.0, 277.18], // Dmaj7 string bed
            [123.47, 185.0, 246.94], // Bm7 string bed
            [196.0, 246.94, 293.66], // Gmaj7 string bed
            [110.0, 164.81, 220.0],  // A6 string bed
          ];
          const orgelMelodies = [
            [587.33, 739.99, 880.0, 1108.73, 880.0, 739.99],
            [493.88, 739.99, 880.0, 987.77, 880.0, 739.99],
            [587.33, 783.99, 987.77, 1174.66, 987.77, 783.99],
            [659.25, 880.0, 1108.73, 1318.51, 1108.73, 880.0],
          ];
          const i = barIdx % strings.length;
          strings[i].forEach((f) => {
            playTone(f, barStart, barDur + 0.2, 'triangle', 0.05, 0.85);
          });
          orgelMelodies[i].forEach((f, stepIdx) => {
            playOrgelNote(f, barStart + stepIdx * 0.4, 1.15, 0.052);
          });
          return barDur;
        }
      }
    };

    let nextBarTime = ctx.currentTime + 0.05;
    let barIndex = 0;

    const scheduleAhead = () => {
      if (stopped) return;
      while (nextBarTime < ctx.currentTime + 3.0) {
        const dur = scheduleBarByTrack(nextBarTime, barIndex);
        nextBarTime += dur;
        barIndex += 1;
      }
    };

    scheduleAhead();
    const loopTimer = window.setInterval(scheduleAhead, 900);

    return {
      track,
      setMuted: (muted: boolean) => {
        if (stopped) return;
        try {
          if (!muted && ctx.state === 'suspended') {
            void ctx.resume().catch(() => {});
          }
          masterGain.gain.setTargetAtTime(muted ? 0.0001 : 0.2, ctx.currentTime, 0.06);
        } catch {
          // ignore
        }
      },
      resumeIfNeeded: () => {
        if (stopped) return;
        if (ctx.state === 'suspended') {
          void ctx.resume().catch(() => {});
        }
      },
      stop: () => {
        if (stopped) return;
        stopped = true;
        window.clearInterval(loopTimer);
        try {
          masterGain.gain.setTargetAtTime(0.0001, ctx.currentTime, 0.04);
          window.setTimeout(() => {
            void ctx.close().catch(() => {});
          }, 90);
        } catch {
          // ignore
        }
      },
    };
  } catch {
    return { track, setMuted: () => {}, resumeIfNeeded: () => {}, stop: () => {} };
  }
};
