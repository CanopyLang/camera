# canopy/camera

Camera, microphone and screen capture with constraints, plus device
enumeration and permissions. Every stream it opens is a
`MediaStream.Stream` from `canopy/media-stream`.

| Module | Purpose |
|---|---|
| `Camera` | `request` with constraints, `requestVideo`, `requestAudio`, `requestVideoAndAudio`, permission checks and requests |
| `Camera.Constraints` | resolution, frame rate, facing mode, device id, echo cancellation, ... |
| `Camera.Capture` | `requestDisplay` (screen capture with surface and size hints) and its constraints |
| `Camera.Device` | `enumerate`, `cameras`, `microphones`, `outputs` |

```elm
Camera.request activation
    { video = Camera.VideoWith (Constraints.defaultVideo |> Constraints.withWidth (Ideally 1280))
    , audio = Camera.DefaultAudio
    }
    |> Task.attempt GotStream   -- Result MediaStream.Error MediaStream.Stream
```

The stream goes straight into `Audio.Source.createMediaStreamSource`,
`MediaRecorder.create` or `WebRTC.addStream`. Use `MediaStream.tracks`,
`MediaStream.stop` and friends to inspect and release it.

`Camera.Stream` and `Camera.Error` are aliases of `MediaStream.Stream` and
`MediaStream.Error`.
