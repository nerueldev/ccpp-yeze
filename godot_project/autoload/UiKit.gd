extends Node

# ─────────────────────────────────────────────────────────────
#  Design tokens — "Night Studio" VN palette
#  One accent (lilac), pink only for affection, mint/coral only
#  for right/wrong. Everything else is ink + white at alphas.
# ─────────────────────────────────────────────────────────────
const COL_INK := Color("#0b0a14")
const COL_BG := Color("#0b0a14")
const COL_SURFACE := Color("#15131f")
const COL_SURFACE_ALT := Color("#1d1a2b")
const COL_CODE_BG := Color("#0e0c18")
const COL_BORDER := Color("#2b2840")
const COL_PURPLE := Color("#9d85f2")        # the accent
const COL_PURPLE_DEEP := Color("#6b54c9")
const COL_PURPLE_SOFT := Color("#cbbcff")
const COL_MINT := Color("#6ee7c5")          # correct / code
const COL_SKY := Color("#8ab4ff")
const COL_PINK := Color("#ff8fb5")          # affection only
const COL_GOLD := Color("#f5cf7a")
const COL_DANGER := Color("#ff7d8f")        # wrong / warning
const COL_TEXT := Color("#f3f1fa")
const COL_MUTED := Color("#a29db8")
const COL_DIM := Color("#6f6a87")

const HEX_CODE := "#8fe3c6"
const HEX_EMPH := "#d9ccff"
const HEX_WARN := "#ff9aa8"

var font_regular: Font
var font_bold: Font
var font_mono: Font
var font_caps: FontVariation      # letter-spaced bold for small English labels
var font_display: FontVariation   # tight bold for big titles
var app_theme: Theme

var _re_code: RegEx
var _re_literal_lb: RegEx
var _re_color_open: RegEx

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
	# Pretendard lacks a few symbols (▾ ◉ ◈ ✕ …); D2Coding covers them.
	for f in [font_regular, font_bold]:
		if f is FontFile:
			(f as FontFile).fallbacks = [font_mono]
	font_caps = FontVariation.new()
	font_caps.base_font = font_bold
	font_caps.spacing_glyph = 2
	font_display = FontVariation.new()
	font_display.base_font = font_bold
	font_display.spacing_glyph = -1
	_re_code = RegEx.new()
	_re_code.compile("\\[color=#34d399\\](.*?)\\[/color\\]")
	_re_color_open = RegEx.new()
	_re_color_open.compile("\\[color=#(f8fafc|c4b5fd|fb7185|fbbf24|38bdf8|f472b6)\\]")
	app_theme = _build_theme()


# ─────────────────────────────────────────────────────────────
#  Theme
# ─────────────────────────────────────────────────────────────
func _build_theme() -> Theme:
	var t := Theme.new()
	t.default_font = font_regular
	t.default_font_size = 16

	t.set_color("font_color", "Label", COL_TEXT)
	t.set_color("default_color", "RichTextLabel", COL_TEXT)
	t.set_font("normal_font", "RichTextLabel", font_regular)
	t.set_font("bold_font", "RichTextLabel", font_bold)
	t.set_font("mono_font", "RichTextLabel", font_mono)
	t.set_constant("line_separation", "RichTextLabel", 5)
	t.set_constant("line_spacing", "Label", 2)

	# Buttons: quiet fills, no outlines. Accent only on hover/press.
	var bn := raw_style(Color(1, 1, 1, 0.06), Color(0, 0, 0, 0), 6, 0, 14, 9)
	var bh := raw_style(Color(COL_PURPLE, 0.20), Color(0, 0, 0, 0), 6, 0, 14, 9)
	var bp := raw_style(Color(COL_PURPLE, 0.34), Color(0, 0, 0, 0), 6, 0, 14, 9)
	var bd := raw_style(Color(1, 1, 1, 0.025), Color(0, 0, 0, 0), 6, 0, 14, 9)
	var bf := raw_style(Color(0, 0, 0, 0), Color(COL_PURPLE, 0.55), 6, 1, 14, 9)
	for cls in ["Button", "OptionButton"]:
		t.set_stylebox("normal", cls, bn)
		t.set_stylebox("hover", cls, bh)
		t.set_stylebox("pressed", cls, bp)
		t.set_stylebox("hover_pressed", cls, bp)
		t.set_stylebox("disabled", cls, bd)
		t.set_stylebox("focus", cls, bf)
		t.set_color("font_color", cls, COL_TEXT)
		t.set_color("font_hover_color", cls, Color.WHITE)
		t.set_color("font_pressed_color", cls, Color.WHITE)
		t.set_color("font_hover_pressed_color", cls, Color.WHITE)
		t.set_color("font_focus_color", cls, COL_TEXT)
		t.set_color("font_disabled_color", cls, COL_DIM)

	# LineEdit
	t.set_stylebox("normal", "LineEdit", raw_style(Color(1, 1, 1, 0.05), Color(1, 1, 1, 0.08), 6, 1, 12, 8))
	t.set_stylebox("focus", "LineEdit", raw_style(Color(1, 1, 1, 0.07), Color(COL_PURPLE, 0.8), 6, 1, 12, 8))
	t.set_color("font_color", "LineEdit", COL_TEXT)
	t.set_color("font_placeholder_color", "LineEdit", COL_DIM)
	t.set_color("caret_color", "LineEdit", COL_PURPLE_SOFT)

	# ProgressBar: hairline
	t.set_stylebox("background", "ProgressBar", raw_style(Color(1, 1, 1, 0.08), Color(0, 0, 0, 0), 99, 0, 0, 0))
	t.set_stylebox("fill", "ProgressBar", raw_style(COL_PURPLE, Color(0, 0, 0, 0), 99, 0, 0, 0))

	# PanelContainer: glass sheet
	t.set_stylebox("panel", "PanelContainer", raw_style(Color(0.075, 0.067, 0.12, 0.86), Color(1, 1, 1, 0.06), 8, 1, 14, 12))

	# PopupMenu (OptionButton dropdowns, menus)
	t.set_stylebox("panel", "PopupMenu", raw_style(Color("#17142a"), Color(1, 1, 1, 0.08), 8, 1, 6, 6))
	t.set_stylebox("hover", "PopupMenu", raw_style(Color(COL_PURPLE, 0.24), Color(0, 0, 0, 0), 5, 0, 8, 4))
	t.set_color("font_color", "PopupMenu", COL_TEXT)
	t.set_color("font_hover_color", "PopupMenu", Color.WHITE)
	t.set_constant("v_separation", "PopupMenu", 10)

	# Scrollbars: slim, no track
	for sb_cls in ["VScrollBar", "HScrollBar"]:
		var track := StyleBoxEmpty.new()
		track.content_margin_left = 3
		track.content_margin_right = 3
		track.content_margin_top = 3
		track.content_margin_bottom = 3
		t.set_stylebox("scroll", sb_cls, track)
		t.set_stylebox("scroll_focus", sb_cls, track)
		t.set_stylebox("grabber", sb_cls, raw_style(Color(1, 1, 1, 0.16), Color(0, 0, 0, 0), 99, 0, 3, 3))
		t.set_stylebox("grabber_highlight", sb_cls, raw_style(Color(1, 1, 1, 0.28), Color(0, 0, 0, 0), 99, 0, 3, 3))
		t.set_stylebox("grabber_pressed", sb_cls, raw_style(Color(COL_PURPLE, 0.6), Color(0, 0, 0, 0), 99, 0, 3, 3))

	var sep := StyleBoxLine.new()
	sep.color = Color(1, 1, 1, 0.08)
	sep.thickness = 1
	t.set_stylebox("separator", "HSeparator", sep)
	return t


# Exact style, no softening.
func raw_style(bg: Color, border: Color = Color(0, 0, 0, 0), radius: int = 8, border_w: int = 1, pad_x: int = 12, pad_y: int = 10) -> StyleBoxFlat:
	var sb := StyleBoxFlat.new()
	sb.bg_color = bg
	sb.border_color = border
	sb.set_border_width_all(border_w if border.a > 0.01 else 0)
	sb.set_corner_radius_all(radius)
	sb.content_margin_left = pad_x
	sb.content_margin_right = pad_x
	sb.content_margin_top = pad_y
	sb.content_margin_bottom = pad_y
	sb.anti_aliasing = true
	return sb


# Legacy helper used across screens. Softened on purpose:
# corners capped at 8px, outlines reduced to a 1px whisper so panels
# separate by tone instead of by coloured frames.
func make_style(bg: Color, border: Color = Color(0, 0, 0, 0), radius: int = 12, border_w: int = 1, pad_x: int = 12, pad_y: int = 10) -> StyleBoxFlat:
	var r := radius if radius >= 40 else mini(radius, 8)
	var b := border
	if b.a > 0.01:
		b = Color(b, b.a * 0.32)
	return raw_style(bg, b, r, 1 if border_w > 0 else 0, pad_x, pad_y)


func make_glass(alpha: float = 0.82, radius: int = 8, pad_x: int = 16, pad_y: int = 14) -> StyleBoxFlat:
	return raw_style(Color(0.055, 0.05, 0.095, alpha), Color(1, 1, 1, 0.06), radius, 1, pad_x, pad_y)


func style_accent_button(btn: Button, accent: Color = COL_PURPLE) -> void:
	var base := accent
	btn.add_theme_stylebox_override("normal", raw_style(base.darkened(0.12), Color(0, 0, 0, 0), 6, 0, 16, 10))
	btn.add_theme_stylebox_override("hover", raw_style(base.lightened(0.08), Color(0, 0, 0, 0), 6, 0, 16, 10))
	btn.add_theme_stylebox_override("pressed", raw_style(base.darkened(0.3), Color(0, 0, 0, 0), 6, 0, 16, 10))
	btn.add_theme_stylebox_override("hover_pressed", raw_style(base.darkened(0.3), Color(0, 0, 0, 0), 6, 0, 16, 10))
	btn.add_theme_font_override("font", font_bold)
	btn.add_theme_color_override("font_color", Color.WHITE)
	btn.add_theme_color_override("font_hover_color", Color.WHITE)


# Borderless text button (VN quick-menu / links).
func style_text_button(btn: Button, size: int = 14, color: Color = COL_MUTED, hover: Color = Color.WHITE) -> void:
	var empty := StyleBoxEmpty.new()
	empty.content_margin_left = 8
	empty.content_margin_right = 8
	empty.content_margin_top = 4
	empty.content_margin_bottom = 4
	for s in ["normal", "hover", "pressed", "hover_pressed", "disabled", "focus"]:
		btn.add_theme_stylebox_override(s, empty)
	btn.add_theme_font_size_override("font_size", size)
	btn.add_theme_color_override("font_color", color)
	btn.add_theme_color_override("font_hover_color", hover)
	btn.add_theme_color_override("font_pressed_color", COL_PURPLE_SOFT)
	btn.add_theme_color_override("font_hover_pressed_color", COL_PURPLE_SOFT)
	btn.add_theme_color_override("font_focus_color", color)
	btn.add_theme_color_override("font_disabled_color", Color(color, 0.35))
	btn.mouse_default_cursor_shape = Control.CURSOR_POINTING_HAND


# Underline tab: active = white text + accent underline, inactive = muted text.
func style_tab(btn: Button, active: bool, size: int = 15) -> void:
	var sb := raw_style(Color(0, 0, 0, 0), Color(0, 0, 0, 0), 0, 0, 12, 8)
	if active:
		sb.border_width_bottom = 2
		sb.border_color = COL_PURPLE_SOFT
	var hv := raw_style(Color(1, 1, 1, 0.04), Color(0, 0, 0, 0), 4, 0, 12, 8)
	if active:
		hv.border_width_bottom = 2
		hv.border_color = COL_PURPLE_SOFT
	for st in ["normal", "focus", "disabled"]:
		btn.add_theme_stylebox_override(st, sb)
	for st in ["hover", "pressed", "hover_pressed"]:
		btn.add_theme_stylebox_override(st, hv)
	btn.add_theme_font_override("font", font_bold if active else font_regular)
	btn.add_theme_font_size_override("font_size", size)
	btn.add_theme_color_override("font_color", Color.WHITE if active else COL_MUTED)
	btn.add_theme_color_override("font_hover_color", Color.WHITE)
	btn.add_theme_color_override("font_focus_color", Color.WHITE if active else COL_MUTED)


# VN choice bar: wide, translucent, accent rail on hover.
func style_vn_choice(btn: Button, state: String = "idle") -> void:
	var pad_x := 22
	var pad_y := 13
	var n: StyleBoxFlat
	var h: StyleBoxFlat
	match state:
		"correct":
			n = raw_style(Color(0.06, 0.32, 0.26, 0.92), Color(0, 0, 0, 0), 6, 0, pad_x, pad_y)
			n.border_width_left = 4
			n.border_color = COL_MINT
			h = n
		"wrong":
			n = raw_style(Color(0.36, 0.08, 0.14, 0.92), Color(0, 0, 0, 0), 6, 0, pad_x, pad_y)
			n.border_width_left = 4
			n.border_color = COL_DANGER
			h = n
		"dim":
			n = raw_style(Color(0.05, 0.045, 0.09, 0.55), Color(0, 0, 0, 0), 6, 0, pad_x, pad_y)
			h = n
		_:
			n = raw_style(Color(0.055, 0.05, 0.1, 0.84), Color(0, 0, 0, 0), 6, 0, pad_x, pad_y)
			n.border_width_left = 4
			n.border_color = Color(1, 1, 1, 0.12)
			h = raw_style(Color(0.20, 0.15, 0.40, 0.92), Color(0, 0, 0, 0), 6, 0, pad_x, pad_y)
			h.border_width_left = 4
			h.border_color = COL_PURPLE_SOFT
	btn.add_theme_stylebox_override("normal", n)
	btn.add_theme_stylebox_override("hover", h)
	btn.add_theme_stylebox_override("pressed", h)
	btn.add_theme_stylebox_override("hover_pressed", h)
	btn.add_theme_stylebox_override("disabled", n)
	btn.add_theme_stylebox_override("focus", StyleBoxEmpty.new())
	var fc := COL_TEXT
	if state == "dim":
		fc = COL_DIM
	btn.add_theme_color_override("font_color", fc)
	btn.add_theme_color_override("font_disabled_color", fc)
	btn.add_theme_color_override("font_hover_color", Color.WHITE)


func style_choice_button(btn: Button, state: String = "idle") -> void:
	match state:
		"correct":
			var s := raw_style(Color(0.06, 0.30, 0.24, 0.9), Color(0, 0, 0, 0), 6, 0, 14, 10)
			s.border_width_left = 3
			s.border_color = COL_MINT
			btn.add_theme_stylebox_override("normal", s)
			btn.add_theme_stylebox_override("disabled", s)
			btn.add_theme_color_override("font_disabled_color", Color("#e9fff8"))
		"wrong":
			var s2 := raw_style(Color(0.34, 0.08, 0.13, 0.9), Color(0, 0, 0, 0), 6, 0, 14, 10)
			s2.border_width_left = 3
			s2.border_color = COL_DANGER
			btn.add_theme_stylebox_override("normal", s2)
			btn.add_theme_stylebox_override("disabled", s2)
			btn.add_theme_color_override("font_disabled_color", Color("#ffe9ec"))
		_:
			btn.add_theme_stylebox_override("normal", raw_style(Color(1, 1, 1, 0.06), Color(0, 0, 0, 0), 6, 0, 14, 10))
			btn.add_theme_stylebox_override("hover", raw_style(Color(COL_PURPLE, 0.22), Color(0, 0, 0, 0), 6, 0, 14, 10))


# Quiet pill: tinted text on a faint wash of the same hue. `bg` kept for API compat.
func make_badge(text: String, _bg: Color = Color(), fg: Color = COL_PURPLE_SOFT) -> PanelContainer:
	var pc := PanelContainer.new()
	pc.add_theme_stylebox_override("panel", raw_style(Color(fg, 0.13), Color(0, 0, 0, 0), 99, 0, 9, 2))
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


# Small letter-spaced English label, e.g. "ROUTE SELECT".
func make_caps_label(text: String, size: int = 12, color: Color = COL_PURPLE_SOFT) -> Label:
	var lb := Label.new()
	lb.text = text
	lb.add_theme_font_override("font", font_caps)
	lb.add_theme_font_size_override("font_size", size)
	lb.add_theme_color_override("font_color", color)
	return lb


func make_label(text: String, size: int = 15, color: Color = COL_TEXT, bold: bool = false) -> Label:
	var lb := Label.new()
	lb.text = text
	if bold:
		lb.add_theme_font_override("font", font_bold)
	lb.add_theme_font_size_override("font_size", size)
	lb.add_theme_color_override("font_color", color)
	lb.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
	return lb


func make_code_view(code_text: String, font_size: int = 14) -> PanelContainer:
	var pc := PanelContainer.new()
	var sb := raw_style(Color(0.035, 0.03, 0.07, 0.92), Color(0, 0, 0, 0), 6, 0, 14, 12)
	sb.border_width_left = 3
	sb.border_color = Color(COL_PURPLE, 0.55)
	pc.add_theme_stylebox_override("panel", sb)
	var rtl := RichTextLabel.new()
	rtl.bbcode_enabled = true
	rtl.fit_content = true
	rtl.scroll_active = false
	rtl.selection_enabled = true
	rtl.add_theme_font_override("normal_font", font_mono)
	rtl.add_theme_font_override("bold_font", font_mono)
	rtl.add_theme_font_size_override("normal_font_size", font_size)
	rtl.add_theme_constant_override("line_separation", 3)
	rtl.add_theme_color_override("default_color", Color("#e6e2f5"))
	rtl.text = highlight_cpp_bbcode(code_text)
	pc.add_child(rtl)
	return pc


# ─────────────────────────────────────────────────────────────
#  Text formatting
# ─────────────────────────────────────────────────────────────
# Map the authoring palette in the JSON onto the design tokens:
#   mint  → inline code (mono)       white-bold → lilac emphasis
#   rose  → warning                  gold → exam-point gold
## Content only uses [b] and [color]; any other "[" is literal text such as
## a[i] or s[j], which RichTextLabel would otherwise read as italic/strike tags.
func escape_brackets(src: String) -> String:
	if _re_literal_lb == null:
		_re_literal_lb = RegEx.new()
		_re_literal_lb.compile("\\[(?!/?b\\]|/?color[=\\]]|/?code\\]|lb\\]|rb\\])")
	return _re_literal_lb.sub(src, "[lb]", true)


func vn_format(src: String) -> String:
	src = escape_brackets(GameState.personalize(src))
	var s := _re_code.sub(src, "[color=" + HEX_CODE + "][code]$1[/code][/color]", true)
	s = s.replace("[color=#f8fafc]", "[color=" + HEX_EMPH + "]")
	s = s.replace("[color=#c4b5fd]", "[color=" + HEX_EMPH + "]")
	s = s.replace("[color=#fb7185]", "[color=" + HEX_WARN + "]")
	s = s.replace("[color=#fbbf24]", "[color=#f5cf7a]")
	s = s.replace("[color=#38bdf8]", "[color=" + HEX_CODE + "]")
	s = s.replace("[color=#f472b6]", "[color=#ff9ac1]")
	return s


func strip_bbcode(src: String) -> String:
	src = GameState.personalize(src)
	var re := RegEx.new()
	re.compile("\\[(/?b|/?color[^\\]]*|/?code)\\]")
	return re.sub(src, "", true).replace("[lb]", "[").replace("[rb]", "]")


# Split a long bbcode line into short VN pages at sentence ends,
# never inside a tag pair. Each page stays under `max_chars` visible.
func paginate_bbcode(src: String, max_chars: int = 72) -> PackedStringArray:
	src = escape_brackets(src)
	var out := PackedStringArray()
	if strip_bbcode(src).length() <= max_chars:
		out.append(src)
		return out
	# 1) collect sentence pieces at depth 0
	var pieces := PackedStringArray()
	var depth := 0
	var cur := ""
	var i := 0
	var n := src.length()
	while i < n:
		var ch := src[i]
		if ch == "[":
			var close := src.find("]", i)
			if close == -1:
				cur += src.substr(i)
				break
			var tag := src.substr(i, close - i + 1)
			if tag.begins_with("[/"):
				depth = maxi(0, depth - 1)
			elif tag != "[lb]" and tag != "[rb]":
				depth += 1
			cur += tag
			i = close + 1
			continue
		cur += ch
		var is_end := ch in [".", "!", "?", "♡", "~"]
		if is_end and depth == 0:
			# absorb trailing closers like !! or ?! or ) and the following space
			while i + 1 < n and src[i + 1] in ["!", "?", ".", "~", ")", "♡"]:
				i += 1
				cur += src[i]
			if i + 1 >= n or src[i + 1] == " ":
				pieces.append(cur.strip_edges())
				cur = ""
		i += 1
	if cur.strip_edges() != "":
		pieces.append(cur.strip_edges())
	# 2) greedily pack pieces into pages
	var page := ""
	for p in pieces:
		var cand := p if page == "" else page + " " + p
		if page != "" and strip_bbcode(cand).length() > max_chars:
			out.append(page)
			page = p
		else:
			page = cand
	if page != "":
		out.append(page)
	return out


# ─────────────────────────────────────────────────────────────
#  Structured note renderer: turns the JSON "card_body" prose
#  (pipes-as-tables, bullets, bold headings) into real layout.
# ─────────────────────────────────────────────────────────────
func make_note_body(src: String, font_size: int = 15) -> VBoxContainer:
	var root := VBoxContainer.new()
	root.add_theme_constant_override("separation", 8)
	root.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	var lines := src.replace("\r\n", "\n").split("\n")
	var table_rows: Array = []
	for raw in lines:
		var line := raw.strip_edges()
		if line == "":
			continue
		if line.begins_with("|"):
			table_rows.append(line)
			continue
		if not table_rows.is_empty():
			root.add_child(_make_note_table(table_rows, font_size))
			table_rows = []
		var plain := strip_bbcode(line).strip_edges()
		if line.begins_with("•") or line.begins_with("- ") or line.begins_with("· "):
			var body := line.substr(1).strip_edges()
			root.add_child(_make_bullet(body, font_size))
		elif _is_heading(line, plain):
			var h := _rtl(line, font_size)
			h.add_theme_color_override("default_color", COL_PURPLE_SOFT)
			var m := MarginContainer.new()
			m.add_theme_constant_override("margin_top", 4)
			m.add_child(h)
			root.add_child(m)
		else:
			root.add_child(_rtl(line, font_size))
	if not table_rows.is_empty():
		root.add_child(_make_note_table(table_rows, font_size))
	return root


func _is_heading(line: String, plain: String) -> bool:
	if plain.length() > 40:
		return false
	if line.begins_with("[b]") and line.ends_with("[/b]") and line.count("[b]") == 1:
		return true
	return plain.begins_with("[X]") or plain.begins_with("[O]") or plain.ends_with(":")


func _rtl(bb: String, size: int) -> RichTextLabel:
	var r := RichTextLabel.new()
	r.bbcode_enabled = true
	r.fit_content = true
	r.scroll_active = false
	r.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
	r.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	r.mouse_filter = Control.MOUSE_FILTER_PASS
	r.add_theme_font_size_override("normal_font_size", size)
	r.add_theme_font_size_override("bold_font_size", size)
	r.add_theme_font_size_override("mono_font_size", size - 1)
	r.text = vn_format(bb)
	return r


func _make_bullet(bb: String, size: int) -> HBoxContainer:
	var hb := HBoxContainer.new()
	hb.add_theme_constant_override("separation", 10)
	var dot := Panel.new()
	dot.custom_minimum_size = Vector2(6, 6)
	dot.size_flags_vertical = Control.SIZE_SHRINK_BEGIN
	dot.add_theme_stylebox_override("panel", raw_style(COL_PURPLE, Color(0, 0, 0, 0), 3, 0, 0, 0))
	var dot_wrap := MarginContainer.new()
	dot_wrap.add_theme_constant_override("margin_top", int(size * 0.55))
	dot_wrap.add_child(dot)
	hb.add_child(dot_wrap)
	hb.add_child(_rtl(bb, size))
	return hb


func _make_note_table(rows: Array, size: int) -> PanelContainer:
	var wrap := PanelContainer.new()
	wrap.add_theme_stylebox_override("panel", raw_style(Color(1, 1, 1, 0.03), Color(1, 1, 1, 0.07), 6, 1, 0, 0))
	var vb := VBoxContainer.new()
	vb.add_theme_constant_override("separation", 0)
	wrap.add_child(vb)
	var cols := 0
	var parsed: Array = []
	for r in rows:
		var s: String = r.strip_edges()
		s = s.trim_prefix("|").trim_suffix("|")
		var cells := s.split("|")
		var arr: Array = []
		for c in cells:
			arr.append(c.strip_edges())
		cols = maxi(cols, arr.size())
		parsed.append(arr)
	for ri in range(parsed.size()):
		var row_panel := PanelContainer.new()
		var bg := Color(COL_PURPLE, 0.16) if ri == 0 else (Color(1, 1, 1, 0.025) if ri % 2 == 0 else Color(0, 0, 0, 0))
		row_panel.add_theme_stylebox_override("panel", raw_style(bg, Color(0, 0, 0, 0), 0, 0, 10, 7))
		vb.add_child(row_panel)
		var hb := HBoxContainer.new()
		hb.add_theme_constant_override("separation", 10)
		row_panel.add_child(hb)
		var arr: Array = parsed[ri]
		for ci in range(cols):
			var txt: String = arr[ci] if ci < arr.size() else ""
			var cell := _rtl(("[b]%s[/b]" % txt) if ri == 0 else txt, size - 1)
			cell.size_flags_stretch_ratio = 1.15 if ci == 0 else 1.0
			if ri == 0:
				cell.add_theme_color_override("default_color", COL_PURPLE_SOFT)
			hb.add_child(cell)
	return wrap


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
		return "[color=#ff9ac1]%s[/color]" % _escape_bb(line)

	while i < n:
		var ch := line[i]
		# Line comment
		if ch == "/" and i + 1 < n and line[i + 1] == "/":
			res += "[color=#6f6a87]%s[/color]" % _escape_bb(line.substr(i))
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
			res += "[color=#8fe3c6]%s[/color]" % _escape_bb(line.substr(i, j - i))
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
				res += "[color=#c4a7ff]%s[/color]" % word
			elif _type_set.has(word):
				res += "[color=#8ab4ff]%s[/color]" % word
			else:
				res += word
			i = j
			continue
		# Number
		if ch >= "0" and ch <= "9":
			var j := i + 1
			while j < n and ((line[j] >= "0" and line[j] <= "9") or line[j] in [".", "x", "X", "a", "b", "c", "d", "e", "f", "A", "B", "C", "D", "E", "F", "u", "U", "l", "L", "f"]):
				j += 1
			res += "[color=#f5cf7a]%s[/color]" % line.substr(i, j - i)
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


func fade_in(node: CanvasItem, dur: float = 0.25) -> void:
	if node == null or not is_instance_valid(node):
		return
	node.modulate.a = 0.0
	node.visible = true
	node.create_tween().tween_property(node, "modulate:a", 1.0, dur)


## Wrap a face TextureRect in a rounded lavender window (faces are small crops,
## so they are shown near native size inside a frame instead of as standees).
func make_face_frame(img: TextureRect, frame_size: Vector2) -> Panel:
	var fr := Panel.new()
	fr.custom_minimum_size = frame_size
	fr.size_flags_horizontal = Control.SIZE_SHRINK_CENTER
	fr.size_flags_vertical = Control.SIZE_SHRINK_CENTER
	fr.clip_children = CanvasItem.CLIP_CHILDREN_AND_DRAW
	fr.mouse_filter = Control.MOUSE_FILTER_IGNORE
	fr.add_theme_stylebox_override("panel", raw_style(Color("#e9e2fb"), Color(0, 0, 0, 0), 8, 0, 0, 0))
	img.expand_mode = TextureRect.EXPAND_IGNORE_SIZE
	img.stretch_mode = TextureRect.STRETCH_KEEP_ASPECT_COVERED
	img.custom_minimum_size = Vector2.ZERO
	img.set_anchors_preset(Control.PRESET_FULL_RECT)
	img.mouse_filter = Control.MOUSE_FILTER_IGNORE
	fr.add_child(img)
	return fr


## Pop or shake a face (its frame if framed) depending on the expression.
func react_face(img: Control, expr: String) -> void:
	var target: Control = img.get_parent() as Control if img.get_parent() is Panel else img
	target.pivot_offset = target.size * 0.5
	if expr in ["panic", "shocked", "angry", "frustrated", "error"]:
		animate_shake(target)
	else:
		animate_pop(target)


## On a touch device in the browser, Godot's own text field cannot run the
## Korean IME composition reliably (jamo arrive one by one, or not at all).
## There, tapping the field opens the browser's native prompt instead, which
## uses the phone keyboard with full IME support.
func use_native_text_input(le: LineEdit, title: String) -> void:
	if not OS.has_feature("web") or not DisplayServer.is_touchscreen_available():
		return
	le.virtual_keyboard_enabled = false
	le.focus_entered.connect(func():
		le.release_focus.call_deferred()
		# The tap that closes the browser prompt can hand focus straight back.
		if Time.get_ticks_msec() - int(le.get_meta("_native_prompt_ms", -100000)) < 800:
			return
		var js := "JSON.stringify(window.prompt(%s, %s))" % [JSON.stringify(title), JSON.stringify(le.text)]
		var res = JSON.parse_string(str(JavaScriptBridge.eval(js, true)))
		le.set_meta("_native_prompt_ms", Time.get_ticks_msec())
		if typeof(res) != TYPE_STRING:
			return
		var t := str(res).strip_edges()
		if le.max_length > 0:
			t = t.left(le.max_length)
		le.text = t
		le.caret_column = t.length()
		le.text_changed.emit(t)
		le.set_meta("_native_prompt_ms", Time.get_ticks_msec())
	)


## True for a left-button release that lands on the control: a tap. Swipes are
## cancelled by TouchScroll with a release far off-screen, which this rejects.
func is_tap_release(ev: InputEvent, c: Control) -> bool:
	if not (ev is InputEventMouseButton):
		return false
	var mb := ev as InputEventMouseButton
	return mb.button_index == MOUSE_BUTTON_LEFT and not mb.pressed and Rect2(Vector2.ZERO, c.size).has_point(mb.position)
