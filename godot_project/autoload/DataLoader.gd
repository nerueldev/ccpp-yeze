extends Node

var routes_meta: Dictionary = {}
var routes_by_id: Dictionary = {}
var boss_data: Dictionary = {}
var codex_data: Dictionary = {}
var all_quizzes_by_id: Dictionary = {}
var _tex_cache: Dictionary = {}

const YEJE_PATHS := {
	"default": "res://assets/characters/yeje/yeje_default.jpg",
	"explain": "res://assets/characters/yeje/yeje_explain.jpg",
	"happy": "res://assets/characters/yeje/yeje_happy.jpg",
	"error": "res://assets/characters/yeje/yeje_error.jpg",
	"hero": "res://assets/characters/yeje/hero_yejechan.jpg",
}


func _ready() -> void:
	_load_all_data()


func _read_json(path: String) -> Variant:
	if not FileAccess.file_exists(path):
		push_error("DataLoader: missing file " + path)
		return {}
	var txt := FileAccess.get_file_as_string(path)
	var parsed: Variant = JSON.parse_string(txt)
	if parsed == null:
		push_error("DataLoader: invalid JSON in " + path)
		return {}
	return parsed


func _load_all_data() -> void:
	routes_meta = _read_json("res://data/routes.json")
	boss_data = _read_json("res://data/boss_battles.json")
	codex_data = _read_json("res://data/codex.json")

	routes_by_id.clear()
	all_quizzes_by_id.clear()

	for r_meta in get_routes():
		var rid: String = str(r_meta.get("id", ""))
		var fpath: String = str(r_meta.get("file", ""))
		var r_full: Dictionary = _read_json(fpath)
		routes_by_id[rid] = r_full
		_index_route_quizzes(rid, r_full)

	for kind in ["c_boss", "cpp_boss"]:
		var list: Array = boss_data.get(kind, [])
		for q in list:
			var qd: Dictionary = q.duplicate(true)
			qd["source_label"] = "C 최종 보스전" if kind == "c_boss" else "C++ 최종 보스전"
			all_quizzes_by_id[str(qd.get("id", ""))] = qd


func _index_route_quizzes(route_id: String, route_data: Dictionary) -> void:
	var rcode: String = str(route_data.get("code", route_id))
	for node in route_data.get("opening", []):
		if str(node.get("type", "")) == "choice_quiz":
			var qid: String = str(node.get("quiz_id", ""))
			if qid != "":
				all_quizzes_by_id[qid] = {
					"id": qid,
					"source_label": rcode + " 오프닝",
					"question": str(node.get("prompt", "")),
					"code": str(node.get("code", "")),
					"choices": node.get("choices", []),
					"answer_index": int(node.get("answer_index", 0)),
					"explanation": str(node.get("explanation", "")),
					"npc_correct": str(node.get("react_correct", "")),
					"npc_wrong": str(node.get("react_wrong", ""))
				}
	for ch in route_data.get("chapters", []):
		var ch_short: String = str(ch.get("short", ch.get("title", "")))
		for q in ch.get("quizzes", []):
			var qd: Dictionary = q.duplicate(true)
			qd["source_label"] = "%s · %s" % [rcode, ch_short]
			all_quizzes_by_id[str(qd.get("id", ""))] = qd


func get_routes() -> Array:
	return routes_meta.get("routes", [])


func get_route(route_id: String) -> Dictionary:
	return routes_by_id.get(route_id, {})


func get_chapter(route_id: String, chapter_id: String) -> Dictionary:
	var route := get_route(route_id)
	for ch in route.get("chapters", []):
		if str(ch.get("id", "")) == chapter_id:
			return ch
	var chapters: Array = route.get("chapters", [])
	return chapters[0] if not chapters.is_empty() else {}


func get_boss_questions(kind: String) -> Array:
	return boss_data.get(kind, [])


func get_quiz_by_id(quiz_id: String) -> Dictionary:
	return all_quizzes_by_id.get(quiz_id, {})


func get_pet_lines() -> Array:
	return routes_meta.get("pet_lines", [])


func get_openbooks() -> Array:
	return routes_meta.get("openbooks", [])


func get_cpp_examples() -> Array:
	return codex_data.get("cpp_examples", [])


func get_c_cards() -> Array:
	return codex_data.get("c_cards", [])


func get_texture_cached(path: String) -> Texture2D:
	if path == "":
		return null
	if _tex_cache.has(path):
		return _tex_cache[path]
	var tex: Texture2D = load(path)
	if tex != null:
		_tex_cache[path] = tex
	return tex


func get_yeje_texture(mood: String = "default") -> Texture2D:
	var key := mood if YEJE_PATHS.has(mood) else "default"
	return get_texture_cached(YEJE_PATHS[key])


# Transparent standing sprites (VN stage). "default" has no standee pose, so it smiles.
const SPRITE_PATHS := {
	"default": "res://assets/characters/yeje/sprite_happy.png",
	"happy": "res://assets/characters/yeje/sprite_happy.png",
	"explain": "res://assets/characters/yeje/sprite_explain.png",
	"error": "res://assets/characters/yeje/sprite_error.png",
}


func get_yeje_sprite(mood: String = "default") -> Texture2D:
	var key := mood if SPRITE_PATHS.has(mood) else "default"
	return get_texture_cached(SPRITE_PATHS[key])
