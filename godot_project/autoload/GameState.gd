extends Node

signal state_changed
signal affection_changed(new_value: int, delta: int)
signal cg_unlocked(route_id: String)

const AUTO_SAVE_PATH := "user://yeze_save_v1.json"

var affection: int = 20
var exp: int = 0
var cleared_chapters: Array[String] = []
var cleared_routes: Array[String] = []
var unlocked_cgs: Array[String] = []
var answered_quizzes: Dictionary = {}
var wrong_ids: Array[String] = []
var boss_best: Dictionary = {"c_mid": 0, "c_boss": 0, "cpp_mid": 0, "cpp_boss": 0}
var last_route_id: String = "c_part1"
var last_chapter_id: String = "c_m1"
var sfx_enabled: bool = true
var auto_advance: bool = false
var player_name: String = ""

const DEFAULT_NAME := "코더"
# Josa pairs: [with final consonant, without]. Longest first.
const JOSA := [["이랑", "랑"], ["이야", "야"], ["이에요", "예요"], ["과", "와"], ["을", "를"], ["은", "는"], ["이", "가"], ["아", "야"]]


func _ready() -> void:
	load_auto()


func to_dict() -> Dictionary:
	return {
		"affection": affection,
		"exp": exp,
		"cleared_chapters": cleared_chapters.duplicate(),
		"cleared_routes": cleared_routes.duplicate(),
		"unlocked_cgs": unlocked_cgs.duplicate(),
		"answered_quizzes": answered_quizzes.duplicate(true),
		"wrong_ids": wrong_ids.duplicate(),
		"boss_best": boss_best.duplicate(true),
		"last_route_id": last_route_id,
		"last_chapter_id": last_chapter_id,
		"sfx_enabled": sfx_enabled,
		"player_name": player_name,
		"saved_at": Time.get_datetime_string_from_system(false, true),
	}


func from_dict(d: Dictionary) -> void:
	affection = maxi(0, int(d.get("affection", 20)))
	exp = maxi(0, int(d.get("exp", 0)))
	cleared_chapters = _to_str_array(d.get("cleared_chapters", []))
	cleared_routes = _to_str_array(d.get("cleared_routes", []))
	unlocked_cgs = _to_str_array(d.get("unlocked_cgs", []))
	var aq: Variant = d.get("answered_quizzes", {})
	answered_quizzes = aq.duplicate(true) if aq is Dictionary else {}
	wrong_ids = _to_str_array(d.get("wrong_ids", []))
	var bb: Variant = d.get("boss_best", {})
	boss_best = {"c_mid": 0, "c_boss": 0, "cpp_mid": 0, "cpp_boss": 0}
	if bb is Dictionary:
		for k in boss_best.keys():
			boss_best[k] = int(bb.get(k, 0))
	last_route_id = str(d.get("last_route_id", "c_part1"))
	last_chapter_id = str(d.get("last_chapter_id", "c_m1"))
	sfx_enabled = bool(d.get("sfx_enabled", true))
	player_name = str(d.get("player_name", player_name))
	SoundManager.set_enabled(sfx_enabled)
	state_changed.emit()


func _to_str_array(raw: Variant) -> Array[String]:
	var out: Array[String] = []
	if raw is Array:
		for item in raw:
			var s := str(item)
			if s != "" and not out.has(s):
				out.append(s)
	return out


func add_reward(exp_gain: int, aff_gain: int) -> void:
	exp += maxi(0, exp_gain)
	var positive_aff := maxi(0, aff_gain) # Never penalize affection!
	if positive_aff > 0:
		affection = mini(100, affection + positive_aff)
		affection_changed.emit(affection, positive_aff)
	save_auto()
	state_changed.emit()


func record_quiz_answer(quiz_id: String, chosen_idx: int, is_correct: bool) -> void:
	if quiz_id == "":
		return
	var prev: Dictionary = answered_quizzes.get(quiz_id, {})
	var was_correct := bool(prev.get("correct", false))
	answered_quizzes[quiz_id] = {"chosen": chosen_idx, "correct": is_correct}
	if is_correct:
		if wrong_ids.has(quiz_id):
			wrong_ids.erase(quiz_id)
		if not was_correct:
			add_reward(15, 3)
			return
	else:
		if not wrong_ids.has(quiz_id):
			wrong_ids.append(quiz_id)
	save_auto()
	state_changed.emit()


func mark_chapter_cleared(chapter_id: String, route_id: String) -> void:
	if chapter_id != "" and not cleared_chapters.has(chapter_id):
		cleared_chapters.append(chapter_id)
		add_reward(20, 4)
	last_route_id = route_id
	last_chapter_id = chapter_id

	var route := DataLoader.get_route(route_id)
	var all_done := true
	for ch in route.get("chapters", []):
		if not cleared_chapters.has(str(ch.get("id", ""))):
			all_done = false
			break
	if all_done and route_id != "":
		mark_route_cleared(route_id)
	else:
		save_auto()
		state_changed.emit()


func mark_route_cleared(route_id: String) -> void:
	if route_id == "":
		return
	var newly_unlocked := false
	if not cleared_routes.has(route_id):
		cleared_routes.append(route_id)
	if not unlocked_cgs.has(route_id):
		unlocked_cgs.append(route_id)
		newly_unlocked = true
		add_reward(40, 8)
	if newly_unlocked:
		SoundManager.play_unlock()
		cg_unlocked.emit(route_id)
	save_auto()
	state_changed.emit()


func record_boss_score(kind: String, score: int, total: int) -> void:
	var prev := int(boss_best.get(kind, 0))
	if score > prev:
		boss_best[kind] = score
	if total > 0 and float(score) / float(total) >= 0.7:
		var unlock_route := DataLoader.boss_route(kind)
		if unlock_route != "":
			mark_route_cleared(unlock_route)
	add_reward(score * 8, mini(10, int(score / 2)))


func get_route_progress(route_id: String) -> Dictionary:
	var route := DataLoader.get_route(route_id)
	var chapters: Array = route.get("chapters", [])
	var done_cnt := 0
	for ch in chapters:
		if cleared_chapters.has(str(ch.get("id", ""))):
			done_cnt += 1
	return {"done": done_cnt, "total": chapters.size()}


func get_rank_title() -> String:
	if exp >= 800:
		return "Lv.7 예외 없는 A+ 파트너 ♡"
	if exp >= 550:
		return "Lv.6 C++ 아키텍트"
	if exp >= 380:
		return "Lv.5 가상함수 마스터"
	if exp >= 240:
		return "Lv.4 메모리 지배자"
	if exp >= 130:
		return "Lv.3 포인터 생존자"
	if exp >= 50:
		return "Lv.2 배열 개척자"
	return "Lv.1 코딩 스튜디오 새내기"


func toggle_sfx() -> bool:
	sfx_enabled = not sfx_enabled
	SoundManager.set_enabled(sfx_enabled)
	save_auto()
	state_changed.emit()
	return sfx_enabled


func save_auto() -> void:
	_save_to_path(AUTO_SAVE_PATH)


func load_auto() -> void:
	_load_from_path(AUTO_SAVE_PATH)


func save_slot(slot: int) -> bool:
	var ok := _save_to_path("user://yeze_slot_%d.json" % slot)
	if ok:
		state_changed.emit()
	return ok


func load_slot(slot: int) -> bool:
	return _load_from_path("user://yeze_slot_%d.json" % slot)


func get_slot_summary(slot: int) -> Dictionary:
	var p := "user://yeze_slot_%d.json" % slot
	if not FileAccess.file_exists(p):
		return {"exists": false}
	var parsed: Variant = JSON.parse_string(FileAccess.get_file_as_string(p))
	if not (parsed is Dictionary):
		return {"exists": false}
	var d: Dictionary = parsed
	return {
		"exists": true,
		"affection": int(d.get("affection", 20)),
		"exp": int(d.get("exp", 0)),
		"cleared": (d.get("cleared_chapters", []) as Array).size(),
		"saved_at": str(d.get("saved_at", "")),
	}


func reset_progress() -> void:
	affection = 20
	exp = 0
	cleared_chapters.clear()
	cleared_routes.clear()
	unlocked_cgs.clear()
	answered_quizzes.clear()
	wrong_ids.clear()
	boss_best = {"c_mid": 0, "c_boss": 0, "cpp_mid": 0, "cpp_boss": 0}
	last_route_id = "c_part1"
	last_chapter_id = "c_m1"
	save_auto()
	state_changed.emit()


func _save_to_path(path: String) -> bool:
	var f := FileAccess.open(path, FileAccess.WRITE)
	if f == null:
		return false
	f.store_string(JSON.stringify(to_dict()))
	f.close()
	return true


func _load_from_path(path: String) -> bool:
	if not FileAccess.file_exists(path):
		return false
	var parsed: Variant = JSON.parse_string(FileAccess.get_file_as_string(path))
	if parsed is Dictionary:
		from_dict(parsed)
		return true
	return false


func display_name() -> String:
	return player_name if player_name.strip_edges() != "" else DEFAULT_NAME


func set_player_name(n: String) -> void:
	player_name = n.strip_edges().left(10)
	save_auto()
	state_changed.emit()


static func has_final_consonant(word: String) -> bool:
	if word == "":
		return false
	var c := word.unicode_at(word.length() - 1)
	if c >= 0xAC00 and c <= 0xD7A3:
		return (c - 0xAC00) % 28 != 0
	# Latin / digits: rough guess by sound of the last letter
	var last := word.right(1).to_lower()
	return last in ["l", "m", "n", "r", "k", "p", "t", "0", "1", "3", "6", "7", "8"]


## Replace {name} (and the josa that follows it) with the player's name.
func personalize(text: String) -> String:
	if not text.contains("{name}"):
		return text
	var nm := display_name()
	var fc := has_final_consonant(nm)
	var out := ""
	var parts := text.split("{name}")
	out = parts[0]
	for i in range(1, parts.size()):
		var rest: String = parts[i]
		var fixed := false
		for pair in JOSA:
			for form in pair:
				if rest.begins_with(form):
					out += nm + (pair[0] if fc else pair[1]) + rest.substr(form.length())
					fixed = true
					break
			if fixed:
				break
		if not fixed:
			out += nm + rest
	return out
