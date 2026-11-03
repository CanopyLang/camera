// Canopy Camera FFI: constraint serialization and device enumeration.
//
// Imported in Camera.can, Camera.Capture and Camera.Device via:
//   foreign import javascript "external/camera.js" as CameraFFI
//
// Streams are opened through canopy/media-stream's shared registry
// (`_MediaStream_getUserMedia` / `_MediaStream_getDisplayMedia` in
// media-stream/external/media-stream.js), so every Camera stream is a
// `MediaStream.Stream` and errors use its single getUserMedia error mapping.


// DeviceKind constructors (order matches Camera.Device)
var _Camera_videoInput = __canopy_debug ? { $: 'VideoInput' } : { $: 0 };
var _Camera_audioInput = __canopy_debug ? { $: 'AudioInput' } : { $: 1 };
var _Camera_audioOutput = __canopy_debug ? { $: 'AudioOutput' } : { $: 2 };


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
// OPENING STREAMS
// ============================================================================

/**
 * Request camera/microphone access with the serialized constraints.
 * @canopy-type VideoOption -> AudioOption -> Task MediaStream.Error MediaStream.Stream
 * @name getUserMedia
 */
var getUserMedia = F2(function(videoOption, audioOption)
{
	return _MediaStream_getUserMedia({
		video: _Camera_videoOptionToConstraint(videoOption),
		audio: _Camera_audioOptionToConstraint(audioOption)
	});
});

/**
 * Serialize Camera.Capture.DisplayConstraints to getDisplayMedia options.
 * @param {Object} dc - Canopy DisplayConstraints record
 * @returns {Object}
 */
function _Camera_serializeDisplayConstraints(dc)
{
	var v = dc.video;
	var video = {};
	var surface = _Camera_fromMaybe(v.displaySurface);
	if (surface !== null)
	{
		var t = surface.$;
		video.displaySurface = (t === 'Monitor' || t === 0) ? 'monitor' : (t === 'Window' || t === 1) ? 'window' : 'browser';
	}
	var width = _Camera_fromMaybe(v.width);
	if (width !== null) video.width = _Camera_serializeDimension(width);
	var height = _Camera_fromMaybe(v.height);
	if (height !== null) video.height = _Camera_serializeDimension(height);
	var frameRate = _Camera_fromMaybe(v.frameRate);
	if (frameRate !== null) video.frameRate = _Camera_serializeFloat(frameRate);
	return { video: Object.keys(video).length ? video : true, audio: dc.audio };
}

/**
 * Request screen capture with display constraints.
 * @canopy-type DisplayConstraints -> Task MediaStream.Error MediaStream.Stream
 * @name getDisplayMedia
 */
function getDisplayMedia(constraints)
{
	return _MediaStream_getDisplayMedia(_Camera_serializeDisplayConstraints(constraints));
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
