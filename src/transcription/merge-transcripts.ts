import type { TranscriptSegment } from './transcribe.js';

export interface MergedSegment {
  startSec: number;
  endSec: number;
  speaker: string;
  text: string;
}

export interface SpeakerTranscript {
  username: string;
  segments: TranscriptSegment[];
}

export function mergeTranscripts(perSpeaker: SpeakerTranscript[]): MergedSegment[] {
  const all: MergedSegment[] = [];
  for (const sp of perSpeaker) {
    for (const s of sp.segments) {
      all.push({
        startSec: s.startSec,
        endSec: s.endSec,
        speaker: sp.username,
        text: s.text,
      });
    }
  }
  all.sort((a, b) => a.startSec - b.startSec);
  return all;
}

export function formatTranscriptForLLM(merged: MergedSegment[]): string {
  return merged
    .map((s) => {
      const t = formatTime(s.startSec);
      return `[${t}] ${s.speaker}: ${s.text}`;
    })
    .join('\n');
}

function formatTime(sec: number): string {
  const m = Math.floor(sec / 60);
  const s = Math.floor(sec % 60);
  return `${m.toString().padStart(2, '0')}:${s.toString().padStart(2, '0')}`;
}
