import { Stream } from 'openai/core/streaming'
import type { ResumeSnapshot, ResumeValues } from './resume'

export async function readResumeStream(
  body: ReadableStream<Uint8Array>,
  controller: AbortController,
  onUpdate: (values: ResumeValues) => void
) {
  const snapshots = Stream.fromReadableStream<ResumeSnapshot>(body, controller)
  for await (const { completed, ...snapshot } of snapshots) {
    onUpdate(snapshot)
    if (completed === true) return
  }
  throw new Error('Resume stream ended before completion')
}
