// Canopy Camera FFI — Media Capture and Streams API bindings
//
// Imported in Camera.can via:
//   foreign import javascript "external/camera.js" as CameraFFI
//
// Also imported by Camera.Stream, Camera.Device modules.


// ============================================================================
// STREAM HANDLE STORAGE
// ============================================================================

/**
 * Map of stream IDs to MediaStream objects. Keeps MediaStream references
 * out of Canopy's runtime while allowing safe reference by numeric ID.
 */
var _Camera_streams = new Map();
var _Camera_nextId = 0;

/**
 * Store a MediaStream and return its numeric handle ID.
 * @param {MediaStream} stream
 * @returns {number} Handle ID
 */
function _Camera_storeStream(stream)
{
	var id = _Camera_nextId++;
	_Camera_streams.set(id, stream);
	return id;
}

/**
 * Retrieve a MediaStream by handle ID. Returns null if not found.
 * @param {number} id
 * @returns {MediaStream|null}
 */
function _Camera_getStream(id)
{
	return _Camera_streams.get(id) || null;
}


// ============================================================================
// RESULT / ERROR CONSTRUCTORS
// ============================================================================

function _Camera_ok(a) { return __canopy_debug ? { $: 'Ok', a: a } : { $: 0, a: a }; }
function _Camera_err(a) { return __canopy_debug ? { $: 'Err', a: a } : { $: 1, a: a }; }

// Camera.Error constructors (match order in type definition)
var _Camera_permissionDenied = __canopy_debug ? { $: 'PermissionDenied' } : { $: 0 };
var _Camera_notFound = __canopy_debug ? { $: 'NotFound' } : { $: 1 };
var _Camera_notReadable = __canopy_debug ? { $: 'NotReadable' } : { $: 2 };
function _Camera_overConstrained(info) { return __canopy_debug ? { $: 'OverConstrained', a: info } : { $: 3, a: info }; }
var _Camera_abortedError = __canopy_debug ? { $: 'AbortedError' } : { $: 4 };
var _Camera_securityError = __canopy_debug ? { $: 'SecurityError' } : { $: 5 };
var _Camera_typeError = __canopy_debug ? { $: 'TypeError' } : { $: 6 };
var _Camera_apiUnavailable = __canopy_debug ? { $: 'ApiUnavailable' } : { $: 7 };

// Camera.Stream type constructor
function _Camera_stream(id) { return __canopy_debug ? { $: 'Stream', a: id } : { $: 0, a: id }; }

// TrackKind constructors
var _Camera_audioKind = __canopy_debug ? { $: 'Audio' } : { $: 0 };
var _Camera_videoKind = __canopy_debug ? { $: 'Video' } : { $: 1 };

// TrackState constructors
var _Camera_live = __canopy_debug ? { $: 'Live' } : { $: 0 };
var _Camera_ended = __canopy_debug ? { $: 'Ended' } : { $: 1 };

// DeviceKind constructors
var _Camera_videoInput = __canopy_debug ? { $: 'VideoInput' } : { $: 0 };
var _Camera_audioInput = __canopy_debug ? { $: 'AudioInput' } : { $: 1 };
var _Camera_audioOutput = __canopy_debug ? { $: 'AudioOutput' } : { $: 2 };


// ============================================================================
// ERROR MAPPING
// ============================================================================

/**
 * Map a DOMException or Error from getUserMedia to a Camera.Error value.
 * @param {Error} e - The caught exception
 * @returns {Object} Camera.Error value
 */
function _Camera_mapError(e)
{
	if (!e || !e.name) return _Camera_apiUnavailable;
	switch (e.name)
	{
		case 'NotAllowedError':
			return _Camera_permissionDenied;
		case 'NotFoundError':
			return _Camera_notFound;
		case 'NotReadableError':
			return _Camera_notReadable;
		case 'OverconstrainedError':
			return _Camera_overConstrained({
				constraintName: e.constraint || '',
				message: e.message || ''
			});
		case 'AbortError':
			return _Camera_abortedError;
		case 'SecurityError':
			return _Camera_securityError;
		case 'TypeError':
			return _Camera_typeError;
		default:
			return _Camera_apiUnavailable;
	}
}


// ============================================================================
// getUserMedia
// ============================================================================

/**
 * Request access to camera/microphone via getUserMedia.
 * @canopy-type String -> String -> Task Error Stream
 * @name getUserMedia
 * @param {string} videoTag - "none", "default", or "constraints"
 * @param {string} audioTag - "none", "default", or "constraints"
 * @returns {Task} Task that resolves with a Stream handle
 */
var getUserMedia = F2(function(videoTag, audioTag)
{
	return _Scheduler_binding(function(callback)
	{
		if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia)
		{
			callback(_Scheduler_fail(_Camera_apiUnavailable));
			return;
		}

		var constraints = {};
		if (videoTag === 'none') constraints.video = false;
		else if (videoTag === 'default') constraints.video = true;
		else constraints.video = true;

		if (audioTag === 'none') constraints.audio = false;
		else if (audioTag === 'default') constraints.audio = true;
		else constraints.audio = true;

		navigator.mediaDevices.getUserMedia(constraints)
			.then(function(stream) {
				var id = _Camera_storeStream(stream);
				callback(_Scheduler_succeed(_Camera_stream(id)));
			})
			.catch(function(e) {
				callback(_Scheduler_fail(_Camera_mapError(e)));
			});
	});
});


// ============================================================================
// API AVAILABILITY
// ============================================================================

/**
 * Check if the Media Devices API is available.
 *
 * @canopy-type () -> Task Never Capability.Available
 * @name isAvailable
 */
var isAvailable = function(_unit) {
	return _Scheduler_binding(function(callback) {
		try {
			if (typeof navigator !== 'undefined' && navigator.mediaDevices && navigator.mediaDevices.getUserMedia) {
				callback(_Scheduler_succeed({ $: 'Supported' }));
			} else {
				callback(_Scheduler_succeed({ $: 'Unsupported' }));
			}
		} catch (e) {
			callback(_Scheduler_succeed({ $: 'Unsupported' }));
		}
	});
};


// ============================================================================
// TRACK QUERIES
// ============================================================================

/**
 * Convert a native MediaStreamTrack to a TrackInfo record.
 * @param {MediaStreamTrack} track
 * @returns {Object} TrackInfo record
 */
function _Camera_trackToInfo(track)
{
	return {
		id: track.id,
		kind: track.kind === 'video' ? _Camera_videoKind : _Camera_audioKind,
		label: track.label || '',
		enabled: track.enabled,
		muted: track.muted,
		readyState: track.readyState === 'live' ? _Camera_live : _Camera_ended
	};
}

/**
 * Convert an array of tracks to a Canopy List.
 * @param {MediaStreamTrack[]} tracks
 * @returns {Object} Canopy List
 */
function _Camera_tracksToList(tracks)
{
	var result = _List_Nil;
	for (var i = tracks.length - 1; i >= 0; i--)
	{
		result = _List_Cons(_Camera_trackToInfo(tracks[i]), result);
	}
	return result;
}

/**
 * Get all tracks from a stream handle.
 * @canopy-type Stream -> Task Never (List TrackInfo)
 * @name getTracks
 */
function getTracks(streamHandle)
{
	return _Scheduler_binding(function(callback)
	{
		var stream = _Camera_getStream(streamHandle.a);
		if (!stream)
		{
			callback(_Scheduler_succeed(_List_Nil));
			return;
		}
		callback(_Scheduler_succeed(_Camera_tracksToList(stream.getTracks())));
	});
}

/**
 * Get video tracks from a stream handle.
 * @canopy-type Stream -> Task Never (List TrackInfo)
 * @name getVideoTracks
 */
function getVideoTracks(streamHandle)
{
	return _Scheduler_binding(function(callback)
	{
		var stream = _Camera_getStream(streamHandle.a);
		if (!stream)
		{
			callback(_Scheduler_succeed(_List_Nil));
			return;
		}
		callback(_Scheduler_succeed(_Camera_tracksToList(stream.getVideoTracks())));
	});
}

/**
 * Get audio tracks from a stream handle.
 * @canopy-type Stream -> Task Never (List TrackInfo)
 * @name getAudioTracks
 */
function getAudioTracks(streamHandle)
{
	return _Scheduler_binding(function(callback)
	{
		var stream = _Camera_getStream(streamHandle.a);
		if (!stream)
		{
			callback(_Scheduler_succeed(_List_Nil));
			return;
		}
		callback(_Scheduler_succeed(_Camera_tracksToList(stream.getAudioTracks())));
	});
}


// ============================================================================
// STREAM CONTROL
// ============================================================================

/**
 * Stop all tracks in a stream and remove from handle map.
 * @canopy-type Stream -> Cmd msg
 * @name stopAll
 */
function stopAll(streamHandle)
{
	return _Scheduler_binding(function(callback)
	{
		var id = streamHandle.a;
		var stream = _Camera_getStream(id);
		if (stream)
		{
			stream.getTracks().forEach(function(track) { track.stop(); });
			_Camera_streams.delete(id);
		}
		callback(_Scheduler_succeed(_Utils_Tuple0));
	});
}


// ============================================================================
// DEVICE ENUMERATION
// ============================================================================

/**
 * Convert a native MediaDeviceInfo.kind string to a DeviceKind value.
 * @param {string} kind
 * @returns {Object} DeviceKind value
 */
function _Camera_deviceKindFromString(kind)
{
	if (kind === 'videoinput') return _Camera_videoInput;
	if (kind === 'audioinput') return _Camera_audioInput;
	return _Camera_audioOutput;
}

/**
 * Enumerate all available media devices.
 * @canopy-type Task Never (List DeviceInfo)
 * @name enumerateDevices
 */
var enumerateDevices = _Scheduler_binding(function(callback)
{
	if (!navigator.mediaDevices || !navigator.mediaDevices.enumerateDevices)
	{
		callback(_Scheduler_succeed(_List_Nil));
		return;
	}

	navigator.mediaDevices.enumerateDevices()
		.then(function(devices) {
			var result = _List_Nil;
			for (var i = devices.length - 1; i >= 0; i--)
			{
				var d = devices[i];
				result = _List_Cons({
					deviceId: d.deviceId || '',
					kind: _Camera_deviceKindFromString(d.kind),
					label: d.label || '',
					groupId: d.groupId || ''
				}, result);
			}
			callback(_Scheduler_succeed(result));
		})
		.catch(function() {
			callback(_Scheduler_succeed(_List_Nil));
		});
});


// ============================================================================
// SCREEN CAPTURE (getDisplayMedia)
// ============================================================================

/**
 * Request screen capture via getDisplayMedia.
 * @canopy-type String -> Task Error Stream
 * @name getDisplayMedia
 * @param {string} surfaceTag - Surface type hint or "default"
 */
function getDisplayMedia(surfaceTag)
{
	return _Scheduler_binding(function(callback)
	{
		if (!navigator.mediaDevices || !navigator.mediaDevices.getDisplayMedia)
		{
			callback(_Scheduler_fail(_Camera_apiUnavailable));
			return;
		}

		var constraints = { video: true };

		navigator.mediaDevices.getDisplayMedia(constraints)
			.then(function(stream) {
				var id = _Camera_storeStream(stream);
				callback(_Scheduler_succeed(_Camera_stream(id)));
			})
			.catch(function(e) {
				callback(_Scheduler_fail(_Camera_mapError(e)));
			});
	});
}


// ============================================================================
// CAPABILITY INTEGRATION
// ============================================================================


/**
 * Check a media permission without prompting.
 *
 * @canopy-type String -> Task Never Capability.Permission
 * @name checkPermission
 */
var checkPermission = function(permissionName) {
	return _Scheduler_binding(function(callback) {
		try {
			if (!navigator || !navigator.permissions || !navigator.permissions.query) {
				callback(_Scheduler_succeed({ $: 'Unknown' }));
				return;
			}
			navigator.permissions.query({ name: permissionName }).then(
				function(status) {
					callback(_Scheduler_succeed(_camera_permissionToCapability(status.state)));
				},
				function(err) {
					callback(_Scheduler_succeed({ $: 'Unknown' }));
				}
			);
		} catch (e) {
			callback(_Scheduler_succeed({ $: 'Unknown' }));
		}
	});
};


/**
 * Request a media permission.
 *
 * @canopy-type String -> Task Never Capability.Permission
 * @name requestPermission
 */
var requestPermission = function(permissionName) {
	return _Scheduler_binding(function(callback) {
		try {
			if (!navigator || !navigator.permissions || !navigator.permissions.query) {
				callback(_Scheduler_succeed({ $: 'Prompt' }));
				return;
			}
			navigator.permissions.query({ name: permissionName }).then(
				function(status) {
					callback(_Scheduler_succeed(_camera_permissionToCapability(status.state)));
				},
				function(err) {
					callback(_Scheduler_succeed({ $: 'Unknown' }));
				}
			);
		} catch (e) {
			callback(_Scheduler_succeed({ $: 'Unknown' }));
		}
	});
};


function _camera_permissionToCapability(state) {
	switch (state) {
		case 'granted': return { $: 'Granted' };
		case 'denied': return { $: 'Denied' };
		case 'prompt': return { $: 'Prompt' };
		default: return { $: 'Unknown' };
	}
}
