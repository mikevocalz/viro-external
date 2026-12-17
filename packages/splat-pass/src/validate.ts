import type { SplatPassOpts } from './types';
const int32Max = 2 ** 31 - 1;
export function validateSplatOptions(opts: SplatPassOpts): void {
  if (
    !opts ||
    !Number.isSafeInteger(opts.sceneNavTag) ||
    opts.sceneNavTag <= 0 ||
    opts.sceneNavTag > int32Max
  )
    throw new Error('A positive native scene navigator tag is required');
  if (
    !opts.source ||
    typeof opts.source.uri !== 'string' ||
    !opts.source.uri.trim()
  )
    throw new Error('A splat source URI is required');
  if (opts.source.format !== 'spz')
    throw new Error(
      'This native pass currently supports static SPZ only.',
    );
  if (opts.getTimestamp)
    throw new Error(
      'Native audio-clock/4D playback is not integrated.',
    );
  if (
    opts.priority !== undefined &&
    (!Number.isInteger(opts.priority) ||
      opts.priority < -int32Max - 1 ||
      opts.priority > int32Max)
  )
    throw new Error('Priority must be an int32');
  const max = opts.quality?.maxSplats;
  if (
    max !== undefined &&
    (!Number.isSafeInteger(max) || max < 0 || max > int32Max)
  )
    throw new Error('maxSplats must be 0..2147483647 (native int32)');
  if (
    opts.quality?.frameBudgetMs !== undefined ||
    opts.quality?.throttleAfterFrames !== undefined
  )
    throw new Error(
      'Adaptive GPU-budget throttling is not integrated in this native pass',
    );
}
