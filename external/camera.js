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
 * Stop all active streams and clear the handle map.
 * Called on beforeunload to prevent MediaStream handles from outliving the page.
 */
function _Camera_stopAllStreams()
{
	_Camera_streams.forEach(function(stream) {
		try {
			stream.getTracks().forEach(function(track) { track.stop(); });
		} catch (e) {
			// Ignore errors during cleanup
		}
	});
	_Camera_streams.clear();
}

if (typeof window !== 'undefined') {
	window.addEventListener('beforeunload', _Camera_stopAllStreams);
}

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
// CONSTRAINT SERIALIZATION
// ============================================================================

/**
 * Convert a Canopy DimensionConstraint (Exactly/Ideally/Between/AtLeast/AtMost)
 * to a getUserMedia ConstrainULong object.
 * @param {Object} c - Canopy DimensionConstraint value
 * @returns {number|Object}
 */
function _Camera_serializeDimension(c)
{
	var tag = __canopy_debug ? c.$ : c.$;
	if (tag === 'Exactly' || tag === 0) return { exact: c.a };
	if (tag === 'Ideally' || tag === 1) return { ideal: c.a };
	if (tag === 'Between' || tag === 2) return { min: c.a, max: c.b };
	if (tag === 'AtLeast' || tag === 3) return { min: c.a };
	if (tag === 'AtMost'  || tag === 4) return { max: c.a };
	return c.a;
}

/**
 * Convert a Canopy FloatConstraint to a getUserMedia ConstrainDouble object.
 * @param {Object} c - Canopy FloatConstraint value
 * @returns {number|Object}
 */
function _Camera_serializeFloat(c)
{
	var tag = c.$;
	if (tag === 'ExactlyF' || tag === 0) return { exact: c.a };
	if (tag === 'IdeallyF' || tag === 1) return { ideal: c.a };
	if (tag === 'BetweenF' || tag === 2) return { min: c.a, max: c.b };
	if (tag === 'AtLeastF' || tag === 3) return { min: c.a };
	if (tag === 'AtMostF'  || tag === 4) return { max: c.a };
	return c.a;
}

/**
 * Convert a Canopy IntConstraint to a getUserMedia ConstrainULong object.
 * @param {Object} c - Canopy IntConstraint value
 * @returns {number|Object}
 */
function _Camera_serializeInt(c)
{
	var tag = c.$;
	if (tag === 'ExactlyI' || tag === 0) return { exact: c.a };
	if (tag === 'IdeallyI' || tag === 1) return { ideal: c.a };
	if (tag === 'BetweenI' || tag === 2) return { min: c.a, max: c.b };
	if (tag === 'AtLeastI' || tag === 3) return { min: c.a };
	if (tag === 'AtMostI'  || tag === 4) return { max: c.a };
	return c.a;
}

/**
 * Unwrap a Canopy Maybe value. Returns null for Nothing, the inner value for Just.
 * @param {Object} maybe - Canopy Maybe value
 * @returns {*|null}
 */
function _Camera_fromMaybe(maybe)
{
	var isJust = __canopy_debug ? maybe.$ === 'Just' : maybe.$ === 0;
	return isJust ? maybe.a : null;
}

/**
 * Serialize a Canopy VideoConstraints record to a getUserMedia video constraints object.
 * @param {Object} vc - Canopy VideoConstraints record
 * @returns {Object} getUserMedia video constraints
 */
function _Camera_serializeVideoConstraints(vc)
{
	var obj = {};
	var width = _Camera_fromMaybe(vc.width);
	if (width !== null) obj.width = _Camera_serializeDimension(width);
	var height = _Camera_fromMaybe(vc.height);
	if (height !== null) obj.height = _Camera_serializeDimension(height);
	var aspectRatio = _Camera_fromMaybe(vc.aspectRatio);
	if (aspectRatio !== null) obj.aspectRatio = _Camera_serializeFloat(aspectRatio);
	var frameRate = _Camera_fromMaybe(vc.frameRate);
	if (frameRate !== null) obj.frameRate = _Camera_serializeFloat(frameRate);
	var facingMode = _Camera_fromMaybe(vc.facingMode);
	if (facingMode !== null) {
		var fmTag = facingMode.$;
		obj.facingMode = { exact: (fmTag === 'User' || fmTag === 0) ? 'user' : 'environment' };
	}
	var deviceId = _Camera_fromMaybe(vc.deviceId);
	if (deviceId !== null) obj.deviceId = { exact: deviceId };
	return obj;
}

/**
 * Serialize a Canopy AudioConstraints record to a getUserMedia audio constraints object.
 * @param {Object} ac - Canopy AudioConstraints record
 * @returns {Object} getUserMedia audio constraints
 */
function _Camera_serializeAudioConstraints(ac)
{
	var obj = {};
	var echoCancellation = _Camera_fromMaybe(ac.echoCancellation);
	if (echoCancellation !== null) obj.echoCancellation = echoCancellation;
	var noiseSuppression = _Camera_fromMaybe(ac.noiseSuppression);
	if (noiseSuppression !== null) obj.noiseSuppression = noiseSuppression;
	var autoGainControl = _Camera_fromMaybe(ac.autoGainControl);
	if (autoGainControl !== null) obj.autoGainControl = autoGainControl;
	var sampleRate = _Camera_fromMaybe(ac.sampleRate);
	if (sampleRate !== null) obj.sampleRate = _Camera_serializeInt(sampleRate);
	var channelCount = _Camera_fromMaybe(ac.channelCount);
	if (channelCount !== null) obj.channelCount = _Camera_serializeInt(channelCount);
	var deviceId = _Camera_fromMaybe(ac.deviceId);
	if (deviceId !== null) obj.deviceId = { exact: deviceId };
	return obj;
}

/**
 * Convert a Canopy VideoOption to a getUserMedia video constraint value.
 * @param {Object} videoOption - Canopy VideoOption (NoVideo | DefaultVideo | VideoWith vc)
 * @returns {boolean|Object}
 */
function _Camera_videoOptionToConstraint(videoOption)
{
	var tag = videoOption.$;
	if (tag === 'NoVideo'      || tag === 0) return false;
	if (tag === 'DefaultVideo' || tag === 1) return true;
	// VideoWith constraints
	return _Camera_serializeVideoConstraints(videoOption.a);
}

/**
 * Convert a Canopy AudioOption to a getUserMedia audio constraint value.
 * @param {Object} audioOption - Canopy AudioOption (NoAudio | DefaultAudio | AudioWith ac)
 * @returns {boolean|Object}
 */
function _Camera_audioOptionToConstraint(audioOption)
{
	var tag = audioOption.$;
	if (tag === 'NoAudio'      || tag === 0) return false;
	if (tag === 'DefaultAudio' || tag === 1) return true;
	// AudioWith constraints
	return _Camera_serializeAudioConstraints(audioOption.a);
}


// ============================================================================
// getUserMedia
// ============================================================================

/**
 * Request access to camera/microphone via getUserMedia.
 * Accepts full VideoOption and AudioOption values, serializing any constraints.
 * @canopy-type VideoOption -> AudioOption -> Task Error Stream
 * @name getUserMedia
 * @param {Object} videoOption - Canopy VideoOption value
 * @param {Object} audioOption - Canopy AudioOption value
 * @returns {Task} Task that resolves with a Stream handle
 */
var getUserMedia = F2(function(videoOption, audioOption)
{
	return _Scheduler_binding(function(callback)
	{
		if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia)
		{
			callback(_Scheduler_fail(_Camera_apiUnavailable));
			return;
		}

		var constraints = {
			video: _Camera_videoOptionToConstraint(videoOption),
			audio: _Camera_audioOptionToConstraint(audioOption)
		};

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
