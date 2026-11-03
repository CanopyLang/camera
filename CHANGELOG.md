# Changelog

## 3.0.0

Streams are now the shared `MediaStream.Stream` from the new
`canopy/media-stream` package, so a camera or microphone stream can be passed
directly to `canopy/audio`, `canopy/media-recorder` and `canopy/webrtc`.

### Breaking

- `Camera.Stream` is an alias of `MediaStream.Stream`, and `Camera.Error` is
  an alias of `MediaStream.Error` (same constructors, now imported from
  `MediaStream`).
- The `Camera.Stream` module is removed. Its functions are in `MediaStream`:
  `getTracks` / `getVideoTracks` / `getAudioTracks` become `MediaStream.tracks`
  / `videoTracks` / `audioTracks`, `stopAll` (a `Cmd`) becomes `MediaStream.stop` (a `Task Never ()`), and
  the `TrackInfo` record becomes `MediaStream.Track`. The pure helpers
  (`trackKindToString`, `trackStateToString`, `isLive`, `isVideo`, `isAudio`,
  `trackSummary`) moved unchanged. `MediaStream.stopTrack` and
  `MediaStream.setTrackEnabled` are new.
- `Camera.errorToString` becomes `MediaStream.errorToString`, and
  `Camera.isAvailable` becomes `MediaStream.isAvailable`.
- `requestCameraPermission` and `requestMicrophonePermission` now really ask:
  they open a stream and stop it at once, returning `Granted`, `Denied` or
  `Unknown`. Before, they only reported the current state.

### Added

- `Camera.Capture.requestDisplay : UserActivated -> DisplayConstraints -> Task MediaStream.Error MediaStream.Stream`.
  `DisplayConstraints` existed before but nothing used it.
- Browser tests (`tests/Test/CameraBrowser.can`).

### Fixed

- The permission and availability results were built with debug-only string
  tags, so they were wrong in optimized builds. They now go through
  `Capability.checkGenericPermission`.

### Migration

```elm
-- before
import Camera exposing (Error(..))
import Camera.Stream
Camera.Stream.stopAll stream

-- after
import MediaStream exposing (Error(..))
MediaStream.stop stream |> Task.perform (\_ -> StreamStopped)
```
