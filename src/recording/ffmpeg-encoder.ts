import { spawn, type ChildProcessWithoutNullStreams } from 'node:child_process';
import { Readable } from 'node:stream';
import { createWriteStream } from 'node:fs';
import ffmpegPath from 'ffmpeg-static';
import { logger } from '../util/logger.js';

const FFMPEG_BIN = ffmpegPath ?? 'ffmpeg';

export class SpeakerFfmpeg {
  private proc: ChildProcessWithoutNullStreams;
  private done: Promise<void>;

  constructor(outPath: string) {
    this.proc = spawn(
      FFMPEG_BIN,
      [
        '-loglevel',
        'error',
        '-f',
        's16le',
        '-ar',
        '48000',
        '-ac',
        '2',
        '-i',
        'pipe:0',
        '-c:a',
        'libopus',
        '-b:a',
        '64k',
        '-application',
        'voip',
        '-f',
        'ogg',
        'pipe:1',
      ],
      { stdio: ['pipe', 'pipe', 'pipe'] },
    );

    this.proc.stderr.on('data', (chunk: Buffer) => {
      const msg = chunk.toString('utf-8').trim();
      if (msg) logger.debug({ msg }, 'ffmpeg stderr');
    });

    const out = createWriteStream(outPath);
    this.proc.stdout.pipe(out);

    this.done = new Promise<void>((resolve, reject) => {
      let exited = false;
      this.proc.on('error', (err) => reject(err));
      this.proc.on('exit', (code) => {
        exited = true;
        if (code === 0 || code === null) resolve();
        else reject(new Error(`ffmpeg exited with code ${code}`));
      });
      out.on('error', (err) => {
        if (!exited) this.proc.kill('SIGKILL');
        reject(err);
      });
      out.on('close', () => {
        if (exited) resolve();
      });
    });
  }

  writePcm(chunk: Buffer): void {
    if (!this.proc.stdin.writable) return;
    this.proc.stdin.write(chunk);
  }

  pipePcm(stream: Readable): void {
    stream.on('data', (chunk: Buffer) => this.writePcm(chunk));
  }

  async close(): Promise<void> {
    if (this.proc.stdin.writable) this.proc.stdin.end();
    await this.done;
  }

  kill(): void {
    if (!this.proc.killed) this.proc.kill('SIGKILL');
  }
}
