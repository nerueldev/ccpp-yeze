extends Node

const COL_BG := Color("#0f1224")
const COL_SURFACE := Color("#171b33")
const COL_SURFACE_ALT := Color("#1f2544")
const COL_CODE_BG := Color("#0b0f1d")
const COL_BORDER := Color("#333b66")
const COL_PURPLE := Color("#8b5cf6")
const COL_PURPLE_SOFT := Color("#c4b5fd")
const COL_MINT := Color("#34d399")
const COL_SKY := Color("#38bdf8")
const COL_PINK := Color("#f472b6")
const COL_GOLD := Color("#fbbf24")
const COL_DANGER := Color("#fb7185")
const COL_TEXT := Color("#f1f5f9")
const COL_MUTED := Color("#94a3b8")

var font_regular: Font
var font_bold: Font
var font_mono: Font
var app_theme: Theme

const CPP_KEYWORDS := [
	"alignas", "auto", "bool", "break", "case", "catch", "char", "class",
	"const", "constexpr", "continue", "default", "delete", "do", "double",
	"else", "enum", "explicit", "extern", "false", "float", "for", "friend",
	"if", "inline", "int", "long", "namespace", "new", "noexcept", "NULL",
	"nullptr", "operator", "override", "private", "protected", "public",
	"return", "short", "signed", "sizeof", "static", "static_cast", "struct",
	"switch", "template", "this", "throw", "true", "try", "typedef", "typename",
	"union", "unsigned", "using", "virtual", "void", "while"
]

const CPP_TYPES := [
	"std", "string", "cout", "cin", "cerr", "endl", "ostream", "istream",
	"ifstream", "ofstream", "fstream", "vector", "sort", "greater", "for_each",
	"getline", "ios", "exception", "thread", "mutex", "lock_guard", "FILE",
	"printf", "scanf", "fopen", "fclose", "fscanf", "fprintf", "fread", "fwrite",
	"fseek", "ftell", "rewind", "feof", "fgetc", "malloc", "calloc", "realloc",
	"free", "strcpy", "strcmp", "strlen", "strtok", "size_t", "EOF", "SEEK_SET",
	"SEEK_CUR", "SEEK_END", "NODE"
]

var _kw_set: Dictionary = {}
var _type_set: Dictionary = {}


func _ready() -> void:
	for k in CPP_KEYWORDS:
		_kw_set[k] = true
	for t in CPP_TYPES:
		_type_set[t] = true
	font_regular = load("res://assets/fonts/Pretendard-Regular.otf")
	font_bold = load("res://assets/fonts/Pretendard-Bold.otf")
	font_mono = load("res://assets/fonts/D2Coding.ttf")
	app_theme = _build_theme()


func _build_theme() -> Theme:
	var t := Theme.new()
	t.default_font = font_regular
	t.default_font_size = 16

	t.set_color("font_color", "Label", COL_TEXT)
	t.set_color("default_color", "RichTextLabel", COL_TEXT)
	t.set_font("normal_font", "RichTextLabel", font_regular)
	t.set_font("bold_font", "RichTextLabel", font_bold)
	t.set_font("mono_font", "RichTextLabel", font_mono)

	# Buttons
	t.set_stylebox("normal", "Button", make_style(COL_SURFACE_ALT, COL_BORDER, 10, 1, 14, 9))
	t.set_stylebox("hover", "Button", make_style(Color("#2a315a"), COL_PURPLE, 10, 2, 14, 9))
	t.set_stylebox("pressed", "Button", make_style(Color("#342865"), COL_PURPLE_SOFT, 10, 2, 14, 9))
	t.set_stylebox("disabled", "Button", make_style(Color("#14172b"), Color("#232846"), 10, 1, 14, 9))
	t.set_stylebox("focus", "Button", make_style(Color(0, 0, 0, 0), COL_PURPLE_SOFT, 10, 2, 14, 9))
	t.set_color("font_color", "Button", COL_TEXT)
	t.set_color("font_hover_color", "Button", Color.WHITE)
	t.set_color("font_pressed_color", "Button", Color.WHITE)
	t.set_color("font_disabled_color", "Button", Color("#64748b"))

	# LineEdit
	t.set_stylebox("normal", "LineEdit", make_style(COL_CODE_BG, COL_BORDER, 10, 1, 12, 8))
	t.set_stylebox("focus", "LineEdit", make_style(COL_CODE_BG, COL_PURPLE, 10, 2, 12, 8))
	t.set_color("font_color", "LineEdit", COL_TEXT)
	t.set_color("font_placeholder_color", "LineEdit", COL_MUTED)

	# OptionButton
	t.set_stylebox("normal", "OptionButton", make_style(COL_SURFACE_ALT, COL_BORDER, 8, 1, 12, 8))
	t.set_stylebox("hover", "OptionButton", make_style(Color("#2a315a"), COL_PURPLE, 8, 2, 12, 8))

	# ProgressBar
	t.set_stylebox("background", "ProgressBar", make_style(Color("#0c0f1e"), COL_BORDER, 99, 1, 0, 0))
	t.set_stylebox("fill", "ProgressBar", make_style(COL_PINK, Color(0, 0, 0, 0), 99, 0, 0, 0))

	# PanelContainer
	t.set_stylebox("panel", "PanelContainer", make_style(COL_SURFACE, COL_BORDER, 14, 1, 14, 12))

	return t


func make_style(bg: Color, border: Color = Color(0, 0, 0, 0), radius: int = 12, border_w: int = 1, pad_x: int = 12, pad_y: int = 10) -> StyleBoxFlat:
	var sb := StyleBoxFlat.new()
	sb.bg_color = bg
	sb.border_color = border
	sb.set_border_width_all(border_w if border.a > 0.01 else 0)
	sb.set_corner_radius_all(radius)
	sb.content_margin_left = pad_x
	sb.content_margin_right = pad_x
	sb.content_margin_top = pad_y
	sb.content_margin_bottom = pad_y
	return sb


func style_accent_button(btn: Button, accent: Color = COL_PURPLE) -> void:
	btn.add_theme_stylebox_override("normal", make_style(accent.darkened(0.22), accent.lightened(0.15), 11, 2, 14, 10))
	btn.add_theme_stylebox_override("hover", make_style(accent, Color.WHITE, 11, 2, 14, 10))
	btn.add_theme_stylebox_override("pressed", make_style(accent.darkened(0.35), accent, 11, 2, 14, 10))
	btn.add_theme_font_override("font", font_bold)
	btn.add_theme_color_override("font_color", Color.WHITE)


func style_choice_button(btn: Button, state: String = "idle") -> void:
	match state:
		"correct":
			btn.add_theme_stylebox_override("normal", make_style(Color("#064e3b"), COL_MINT, 10, 2, 14, 10))
			btn.add_theme_stylebox_override("disabled", make_style(Color("#064e3b"), COL_MINT, 10, 2, 14, 10))
			btn.add_theme_color_override("font_disabled_color", Color("#ecfdf5"))
		"wrong":
			btn.add_theme_stylebox_override("normal", make_style(Color("#4c0519"), COL_DANGER, 10, 2, 14, 10))
			btn.add_theme_stylebox_override("disabled", make_style(Color("#4c0519"), COL_DANGER, 10, 2, 14, 10))
			btn.add_theme_color_override("font_disabled_color", Color("#ffe4e6"))
		_:
			btn.add_theme_stylebox_override("normal", make_style(COL_SURFACE_ALT, COL_BORDER, 10, 1, 14, 10))
			btn.add_theme_stylebox_override("hover", make_style(Color("#2a315a"), COL_PURPLE_SOFT, 10, 2, 14, 10))


func make_badge(text: String, bg: Color = Color("#2e1065"), fg: Color = COL_PURPLE_SOFT) -> PanelContainer:
	var pc := PanelContainer.new()
	pc.add_theme_stylebox_override("panel", make_style(bg, fg.darkened(0.3), 99, 1, 10, 3))
	var lb := Label.new()
	lb.text = text
	lb.add_theme_font_override("font", font_bold)
	lb.add_theme_font_size_override("font_size", 12)
	lb.add_theme_color_override("font_color", fg)
	pc.add_child(lb)
	return pc


func make_section_label(text: String, size: int = 18, color: Color = COL_TEXT) -> Label:
	var lb := Label.new()
	lb.text = text
	lb.add_theme_font_override("font", font_bold)
	lb.add_theme_font_size_override("font_size", size)
	lb.add_theme_color_override("font_color", color)
	lb.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
	return lb


func make_code_view(code_text: String, font_size: int = 14) -> PanelContainer:
	var pc := PanelContainer.new()
	pc.add_theme_stylebox_override("panel", make_style(COL_CODE_BG, Color("#263056"), 10, 1, 12, 10))
	var rtl := RichTextLabel.new()
	rtl.bbcode_enabled = true
	rtl.fit_content = true
	rtl.scroll_active = false
	rtl.selection_enabled = true
	rtl.add_theme_font_override("normal_font", font_mono)
	rtl.add_theme_font_override("bold_font", font_mono)
	rtl.add_theme_font_size_override("normal_font_size", font_size)
	rtl.text = highlight_cpp_bbcode(code_text)
	pc.add_child(rtl)
	return pc


func highlight_cpp_bbcode(src: String) -> String:
	var lines := src.replace("\r\n", "\n").split("\n")
	var out_lines := PackedStringArray()
	for line in lines:
		out_lines.append(_highlight_line(line))
	return "\n".join(out_lines)


func _escape_bb(s: String) -> String:
	return s.replace("[", "[lb]")


func _highlight_line(line: String) -> String:
	var res := ""
	var i := 0
	var n := line.length()
	var trimmed := line.strip_edges()
	if trimmed.begins_with("#"):
		return "[color=#f472b6]%s[/color]" % _escape_bb(line)

	while i < n:
		var ch := line[i]
		# Line comment
		if ch == "/" and i + 1 < n and line[i + 1] == "/":
			res += "[color=#64748b]%s[/color]" % _escape_bb(line.substr(i))
			break
		# String / char literal
		if ch == "\"" or ch == "'":
			var quote := ch
			var j := i + 1
			while j < n:
				if line[j] == "\\" and j + 1 < n:
					j += 2
					continue
				if line[j] == quote:
					j += 1
					break
				j += 1
			res += "[color=#34d399]%s[/color]" % _escape_bb(line.substr(i, j - i))
			i = j
			continue
		# Identifier
		if (ch >= "a" and ch <= "z") or (ch >= "A" and ch <= "Z") or ch == "_":
			var j := i + 1
			while j < n:
				var c2 := line[j]
				if (c2 >= "a" and c2 <= "z") or (c2 >= "A" and c2 <= "Z") or (c2 >= "0" and c2 <= "9") or c2 == "_":
					j += 1
				else:
					break
			var word := line.substr(i, j - i)
			if _kw_set.has(word):
				res += "[color=#c084fc]%s[/color]" % word
			elif _type_set.has(word):
				res += "[color=#38bdf8]%s[/color]" % word
			else:
				res += word
			i = j
			continue
		# Number
		if ch >= "0" and ch <= "9":
			var j := i + 1
			while j < n and ((line[j] >= "0" and line[j] <= "9") or line[j] in [".", "x", "X", "a", "b", "c", "d", "e", "f", "A", "B", "C", "D", "E", "F", "u", "U", "l", "L", "f"]):
				j += 1
			res += "[color=#fbbf24]%s[/color]" % line.substr(i, j - i)
			i = j
			continue
		res += _escape_bb(ch)
		i += 1
	return res


func animate_pop(node: Control) -> void:
	if node == null or not is_instance_valid(node):
		return
	node.pivot_offset = node.size * 0.5
	var tw := node.create_tween().set_trans(Tween.TRANS_BACK).set_ease(Tween.EASE_OUT)
	node.scale = Vector2(0.95, 0.95)
	tw.tween_property(node, "scale", Vector2.ONE, 0.22)


func animate_shake(node: Control) -> void:
	if node == null or not is_instance_valid(node):
		return
	var orig_x := node.position.x
	var tw := node.create_tween()
	tw.tween_property(node, "position:x", orig_x - 7.0, 0.045)
	tw.tween_property(node, "position:x", orig_x + 7.0, 0.045)
	tw.tween_property(node, "position:x", orig_x - 4.0, 0.04)
	tw.tween_property(node, "position:x", orig_x, 0.04)


func open_relative_url(rel_path: String) -> void:
	if OS.has_feature("web"):
		var safe := rel_path.replace("'", "").replace("\"", "")
		JavaScriptBridge.eval("window.open('%s', '_blank', 'noopener');" % safe)
	else:
		var abs_path := ProjectSettings.globalize_path("res://../docs/" + rel_path)
		OS.shell_open("file:///" + abs_path.replace("\\", "/"))
