extends Node

var _enabled: bool = true
var _players: Array[AudioStreamPlayer] = []
var _streams: Dictionary = {}
const SAMPLE_RATE := 22050


func _ready() -> void:
	for i in range(4):
		var p := AudioStreamPlayer.new()
		p.volume_db = -8.0
		add_child(p)
		_players.append(p)
	_build_streams()


func set_enabled(on: bool) -> void:
	_enabled = on


func _build_streams() -> void:
	_streams["click"] = _make_melody([[620.0, 0.045]], "triangle", 0.25)
	_streams["next"] = _make_melody([[680.0, 0.05]], "triangle", 0.22)
	_streams["good"] = _make_melody([[523.25, 0.07], [659.25, 0.07], [783.99, 0.14]], "triangle", 0.30)
	_streams["bad"] = _make_melody([[240.0, 0.10], [175.0, 0.16]], "saw", 0.22)
	_streams["pet"] = _make_melody([[880.0, 0.06], [1046.5, 0.10]], "sine", 0.25)
	_streams["unlock"] = _make_melody([[523.25, 0.08], [659.25, 0.08], [783.99, 0.08], [1046.5, 0.22]], "sine", 0.32)


func _make_melody(notes: Array, wave: String, gain: float) -> AudioStreamWAV:
	var pcm := PackedByteArray()
	for n in notes:
		var freq: float = float(n[0])
		var dur: float = float(n[1])
		var count: int = int(SAMPLE_RATE * dur)
		for i in range(count):
			var t := float(i) / float(SAMPLE_RATE)
			var env := 1.0 - (float(i) / float(maxi(1, count)))
			env = pow(env, 1.35)
			var phase := fmod(t * freq, 1.0)
			var s := 0.0
			match wave:
				"triangle":
					s = 4.0 * absf(phase - 0.5) - 1.0
				"saw":
					s = 2.0 * phase - 1.0
				_:
					s = sin(TAU * phase)
			var sample_i16 := int(clampf(s * gain * env, -1.0, 1.0) * 32767.0)
			pcm.append(sample_i16 & 0xFF)
			pcm.append((sample_i16 >> 8) & 0xFF)
	var wav := AudioStreamWAV.new()
	wav.format = AudioStreamWAV.FORMAT_16_BITS
	wav.mix_rate = SAMPLE_RATE
	wav.stereo = false
	wav.data = pcm
	return wav


func _play(key: String) -> void:
	if not _enabled or not _streams.has(key):
		return
	for p in _players:
		if not p.playing:
			p.stream = _streams[key]
			p.play()
			return
	_players[0].stream = _streams[key]
	_players[0].play()


func play_click() -> void:
	_play("click")


func play_next() -> void:
	_play("next")


func play_good() -> void:
	_play("good")


func play_bad() -> void:
	_play("bad")


func play_pet() -> void:
	_play("pet")


func play_unlock() -> void:
	_play("unlock")
