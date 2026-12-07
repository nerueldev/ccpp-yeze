extends Node

var routes_meta: Dictionary = {}
var routes_by_id: Dictionary = {}
var boss_data: Dictionary = {}
var codex_data: Dictionary = {}
var all_quizzes_by_id: Dictionary = {}
var _tex_cache: Dictionary = {}

const YEJE_PATHS := {
	"default": "res://assets/characters/yeje/yeje_default.jpg",
	"hero": "res://assets/characters/yeje/hero_yejechan.jpg",
	"hero_cheek": "res://assets/characters/yeje/expr/hero_cheek.png",
}

# Expression sheet (id → label). Order = gallery order.
const EXPRESSIONS := [
	["neutral", "기본(중립)"], ["soft_smile", "은은한 미소"], ["smug", "자신만만"], ["tease", "능글"],
	["laugh", "밝은 웃음"], ["excited", "활짝 웃음"], ["wink", "윙크"], ["lovestruck", "사랑에 빠짐"],
	["shy", "부끄러움"], ["bashful", "수줍음"], ["thinking", "생각 중"], ["focus", "집중(코딩)"],
	["determined", "결의"], ["proud", "뿌듯함"], ["surprised", "놀람"], ["shocked", "충격"],
	["confused", "혼란"], ["puzzled", "의문"], ["pout", "삐침"], ["sulk", "토라짐"],
	["frustrated", "답답함"], ["angry", "화남"], ["panic", "컴파일 에러"], ["teary", "울기 직전"],
	["crying", "우는 중"], ["welling", "눈물 글썽"], ["sleepy", "졸림"], ["dozing", "꾸벅꾸벅"],
	["relieved", "안도"], ["blank", "멍함"], ["mischief", "장난스러움"], ["triumph", "의기양양"],
]

# Exam bosses: kind → display name, the route it clears at 70%+.
const BOSSES := {
	"c_mid": {"name": "C 중간고사 보스전", "short": "C 중간", "route": "c_part1"},
	"c_boss": {"name": "C 기말고사 보스전", "short": "C 기말", "route": "c_part2"},
	"cpp_mid": {"name": "C++ 중간고사 보스전", "short": "C++ 중간", "route": "cpp_part1"},
	"cpp_boss": {"name": "C++ 기말고사 보스전", "short": "C++ 기말", "route": "cpp_part2"},
}

# Legacy 4-mood data → default expression
const LEGACY_MOOD := {"default": "neutral", "happy": "laugh", "explain": "thinking", "error": "panic"}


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

	for kind in BOSSES.keys():
		var list: Array = boss_data.get(kind, [])
		for q in list:
			var qd: Dictionary = q.duplicate(true)
			qd["source_label"] = boss_name(kind)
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


func boss_name(kind: String) -> String:
	return str(BOSSES.get(kind, {}).get("name", "보스전"))


func boss_route(kind: String) -> String:
	return str(BOSSES.get(kind, {}).get("route", ""))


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
	if YEJE_PATHS.has(mood):
		return get_texture_cached(YEJE_PATHS[mood])
	return get_yeje_sprite(mood)


func has_expression(id: String) -> bool:
	for e in EXPRESSIONS:
		if e[0] == id:
			return true
	return false


## Face texture for an expression id or a legacy mood.
func get_yeje_sprite(mood: String = "neutral") -> Texture2D:
	var id := mood
	if not has_expression(id):
		id = LEGACY_MOOD.get(mood, "neutral")
	return get_texture_cached("res://assets/characters/yeje/expr/%s.png" % id)


## Pick an expression for a line. Explicit `expr` wins; otherwise the legacy
## mood plus a few keywords choose among fitting faces (stable per line).
func resolve_expr(node: Dictionary) -> String:
	var ex := str(node.get("expr", ""))
	if ex != "" and has_expression(ex):
		return ex
	var mood := str(node.get("mood", "default"))
	var t := str(node.get("text", node.get("prompt", "")))
	var h: int = abs(hash(t))
	var pick := func(arr: Array) -> String: return arr[h % arr.size()]
	match mood:
		"error":
			if t.contains("에러") or t.contains("error") or t.contains("컴파일"):
				return "panic"
			if t.contains("함정") or t.contains("경보") or t.contains("감점") or t.contains("주의"):
				return pick.call(["shocked", "surprised"])
			if t.contains("아깝") or t.contains("틀"):
				return pick.call(["teary", "welling"])
			return pick.call(["frustrated", "surprised", "confused", "pout"])
		"happy":
			if t.contains("정답") or t.contains("완벽") or t.contains("최고"):
				return pick.call(["excited", "triumph", "proud"])
			if t.contains("♡"):
				return pick.call(["wink", "laugh", "soft_smile"])
			return pick.call(["laugh", "soft_smile", "proud"])
		"explain":
			if t.contains("?"):
				return pick.call(["thinking", "puzzled"])
			if t.contains("후훗") or t.contains("흥"):
				return pick.call(["smug", "tease"])
			if t.contains("반드시") or t.contains("꼭") or t.contains("절대"):
				return "determined"
			return pick.call(["focus", "thinking", "neutral", "soft_smile"])
	return pick.call(["neutral", "soft_smile"])
