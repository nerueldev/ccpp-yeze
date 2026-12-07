extends Control
## Visual-novel stage.
##   layer 0  ending CG (full bleed)
##   layer 1  Yeje standing sprite
##   layer 2  tap-anywhere advance layer
##   layer 3  study note (slides in from the right only when a line has one)
##   layer 4  choices
##   layer 5  top bar · nameplate · text box · quick menu
##   layer 6  backlog

signal back_to_hub
signal go_date_sim(route_id: String, chapter_id: String)
signal go_date_quiz(route_id: String, chapter_id: String)

const PAGE_CHARS := 70
const PAGE_CHARS_PORTRAIT := 52
const FACE_ASPECT := 1.32

var _route_id: String = ""
var _route_data: Dictionary = {}
var _chapters: Array = []
var _chapter_idx: int = 0
var _nodes: Array = []
var _node_idx: int = 0
var _is_ending_mode: bool = false

var _typing_active: bool = false
var _typing_elapsed: float = 0.0
var _typing_chars_per_sec: float = 48.0
var _auto_timer: float = 0.0
var _quiz_locked: bool = false
var _quiz_answered: bool = false
var _backlog: Array[String] = []
var _time: float = 0.0

var _note_has_content: bool = false
var _note_user_hidden: bool = false
var _note_expanded: bool = false
var _note_expand_btn: Button
var _dlg_font: int = 21
var _note_showing: bool = false
var _choices_showing: bool = false
var _current_mood: String = ""

# UI refs
var _cg_rect: TextureRect
var _cg_shade: ColorRect
var _sprite: TextureRect
var _face_frame: Panel
var _tb_sb: StyleBoxFlat
var _click_layer: Button
var _note_panel: PanelContainer
var _note_title: Label
var _note_scroll: ScrollContainer
var _note_box: VBoxContainer
var _choice_wrap: VBoxContainer
var _top_bar: HBoxContainer
var _top_shade: TextureRect
var _route_lbl: Label
var _chapter_btn: Button
var _chapter_menu: PopupMenu
var _heart_btn: Button
var _progress: ProgressBar
var _nameplate: PanelContainer
var _speaker_lbl: Label
var _textbox: PanelContainer
var _dlg_rtl: RichTextLabel
var _next_mark: Label
var _btn_prev: Button
var _btn_auto: Button
var _btn_note: Button
var _btn_sim: Button
var _btn_quiz: Button
var _memory_lbl: Label
var _backlog_overlay: ColorRect
var _backlog_rtl: RichTextLabel

var _note_max_h: float = 400.0


func _ready() -> void:
	_build_ui()
	resized.connect(_layout)
	ResponsiveManager.layout_changed.connect(func(_p, _v): _layout())
	GameState.state_changed.connect(_refresh_heart)
	_refresh_heart()
	call_deferred("_layout")


func setup(route_id: String, chapter_id: String = "", play_opening: bool = false, play_ending_only: bool = false) -> void:
	_route_id = route_id
	_route_data = DataLoader.get_route(route_id)
	_chapters = _route_data.get("chapters", [])
	_is_ending_mode = play_ending_only
	_backlog.clear()
	_route_lbl.text = "%s  ·  %s" % [str(_route_data.get("code", "")).to_upper(), str(_route_data.get("title", ""))]

	if play_ending_only:
		_load_ending_sequence()
		return

	_chapter_idx = 0
	if chapter_id != "":
		for i in range(_chapters.size()):
			if str(_chapters[i].get("id", "")) == chapter_id:
				_chapter_idx = i
				break
	_load_chapter(_chapter_idx, play_opening and _chapter_idx == 0)


# ─────────────────────────────────────────────────────────────
#  Build
# ─────────────────────────────────────────────────────────────
func _build_ui() -> void:
	# 0 · Ending CG
	_cg_rect = TextureRect.new()
	_cg_rect.set_anchors_preset(Control.PRESET_FULL_RECT)
	_cg_rect.expand_mode = TextureRect.EXPAND_IGNORE_SIZE
	_cg_rect.stretch_mode = TextureRect.STRETCH_KEEP_ASPECT_COVERED
	_cg_rect.mouse_filter = Control.MOUSE_FILTER_IGNORE
	_cg_rect.visible = false
	add_child(_cg_rect)

	_cg_shade = ColorRect.new()
	_cg_shade.set_anchors_preset(Control.PRESET_FULL_RECT)
	_cg_shade.color = Color(0.03, 0.025, 0.06, 0.18)
	_cg_shade.mouse_filter = Control.MOUSE_FILTER_IGNORE
	_cg_shade.visible = false
	add_child(_cg_shade)


	# 2 · Tap anywhere to advance
	_click_layer = Button.new()
	_click_layer.set_anchors_preset(Control.PRESET_FULL_RECT)
	_click_layer.flat = true
	_click_layer.focus_mode = Control.FOCUS_NONE
	for st in ["normal", "hover", "pressed", "hover_pressed", "focus", "disabled"]:
		_click_layer.add_theme_stylebox_override(st, StyleBoxEmpty.new())
	_click_layer.pressed.connect(_on_dialogue_tap)
	add_child(_click_layer)

	# 3 · Study note
	_note_panel = PanelContainer.new()
	var note_sb := UiKit.raw_style(Color(0.05, 0.045, 0.09, 0.9), Color(1, 1, 1, 0.07), 10, 1, 22, 18)
	note_sb.shadow_color = Color(0, 0, 0, 0.35)
	note_sb.shadow_size = 18
	_note_panel.add_theme_stylebox_override("panel", note_sb)
	_note_panel.visible = false
	add_child(_note_panel)

	var nv := VBoxContainer.new()
	nv.add_theme_constant_override("separation", 12)
	_note_panel.add_child(nv)

	var n_head := HBoxContainer.new()
	n_head.add_theme_constant_override("separation", 10)
	nv.add_child(n_head)
	n_head.add_child(UiKit.make_caps_label("NOTE", 11, UiKit.COL_PURPLE))
	var n_sp := Control.new()
	n_sp.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	n_head.add_child(n_sp)
	_note_expand_btn = Button.new()
	_note_expand_btn.text = "크게 보기"
	_note_expand_btn.focus_mode = Control.FOCUS_NONE
	UiKit.style_text_button(_note_expand_btn, 13, UiKit.COL_PURPLE_SOFT)
	_note_expand_btn.pressed.connect(func():
		SoundManager.play_click()
		_note_expanded = not _note_expanded
		_note_expand_btn.text = "작게 보기" if _note_expanded else "크게 보기"
		_layout()
	)
	n_head.add_child(_note_expand_btn)
	var n_close := Button.new()
	n_close.text = "접기  ›"
	n_close.focus_mode = Control.FOCUS_NONE
	UiKit.style_text_button(n_close, 13, UiKit.COL_DIM)
	n_close.pressed.connect(func():
		SoundManager.play_click()
		_note_user_hidden = true
		_update_note_visibility(true)
	)
	n_head.add_child(n_close)

	_note_title = UiKit.make_section_label("", 19, UiKit.COL_TEXT)
	nv.add_child(_note_title)

	_note_scroll = ScrollContainer.new()
	_note_scroll.size_flags_vertical = Control.SIZE_EXPAND_FILL
	_note_scroll.horizontal_scroll_mode = ScrollContainer.SCROLL_MODE_DISABLED
	nv.add_child(_note_scroll)

	_note_box = VBoxContainer.new()
	_note_box.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	_note_box.add_theme_constant_override("separation", 14)
	_note_scroll.add_child(_note_box)
	_note_box.resized.connect(func(): _refit_note.call_deferred())

	# 4 · Choices
	_choice_wrap = VBoxContainer.new()
	_choice_wrap.alignment = BoxContainer.ALIGNMENT_CENTER
	_choice_wrap.add_theme_constant_override("separation", 10)
	_choice_wrap.visible = false
	add_child(_choice_wrap)

	# 5a · Top bar (over a soft fade)
	_top_shade = TextureRect.new()
	_top_shade.mouse_filter = Control.MOUSE_FILTER_IGNORE
	_top_shade.expand_mode = TextureRect.EXPAND_IGNORE_SIZE
	_top_shade.stretch_mode = TextureRect.STRETCH_SCALE
	var g := Gradient.new()
	g.set_color(0, Color(0.03, 0.025, 0.06, 0.75))
	g.set_color(1, Color(0.03, 0.025, 0.06, 0.0))
	var gt := GradientTexture2D.new()
	gt.gradient = g
	gt.fill_from = Vector2(0, 0)
	gt.fill_to = Vector2(0, 1)
	gt.width = 8
	gt.height = 64
	_top_shade.texture = gt
	add_child(_top_shade)

	_progress = ProgressBar.new()
	_progress.show_percentage = false
	_progress.custom_minimum_size = Vector2(0, 2)
	_progress.mouse_filter = Control.MOUSE_FILTER_IGNORE
	_progress.add_theme_stylebox_override("background", UiKit.raw_style(Color(1, 1, 1, 0.06), Color(0, 0, 0, 0), 0, 0, 0, 0))
	_progress.add_theme_stylebox_override("fill", UiKit.raw_style(UiKit.COL_PURPLE, Color(0, 0, 0, 0), 0, 0, 0, 0))
	add_child(_progress)

	_top_bar = HBoxContainer.new()
	_top_bar.add_theme_constant_override("separation", 2)
	add_child(_top_bar)

	var b_back := Button.new()
	b_back.text = "‹"
	b_back.focus_mode = Control.FOCUS_NONE
	b_back.tooltip_text = "허브로"
	UiKit.style_text_button(b_back, 26, UiKit.COL_MUTED)
	b_back.pressed.connect(func():
		SoundManager.play_click()
		back_to_hub.emit()
	)
	_top_bar.add_child(b_back)

	var title_col := VBoxContainer.new()
	title_col.add_theme_constant_override("separation", -2)
	title_col.size_flags_vertical = Control.SIZE_SHRINK_CENTER
	_top_bar.add_child(title_col)
	_route_lbl = UiKit.make_caps_label("", 10, UiKit.COL_DIM)
	var rl_m := MarginContainer.new()
	rl_m.add_theme_constant_override("margin_left", 8)
	rl_m.add_child(_route_lbl)
	title_col.add_child(rl_m)

	_chapter_btn = Button.new()
	_chapter_btn.focus_mode = Control.FOCUS_NONE
	UiKit.style_text_button(_chapter_btn, 15, UiKit.COL_TEXT, UiKit.COL_PURPLE_SOFT)
	_chapter_btn.add_theme_font_override("font", UiKit.font_bold)
	_chapter_btn.pressed.connect(_open_chapter_menu)
	title_col.add_child(_chapter_btn)

	_chapter_menu = PopupMenu.new()
	_chapter_menu.id_pressed.connect(func(id: int):
		SoundManager.play_click()
		_is_ending_mode = false
		_load_chapter(id, false)
	)
	add_child(_chapter_menu)

	var tsp := Control.new()
	tsp.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	_top_bar.add_child(tsp)

	_heart_btn = Button.new()
	_heart_btn.focus_mode = Control.FOCUS_NONE
	_heart_btn.tooltip_text = "예제쨩에게 응원받기"
	UiKit.style_text_button(_heart_btn, 15, UiKit.COL_PINK, Color("#ffc2d6"))
	_heart_btn.add_theme_font_override("font", UiKit.font_bold)
	_heart_btn.pressed.connect(_on_tap_yeje)
	_top_bar.add_child(_heart_btn)

	# 5b · Text box
	_textbox = PanelContainer.new()
	var tb_sb := UiKit.raw_style(Color(0.045, 0.04, 0.085, 0.88), Color(0, 0, 0, 0), 12, 0, 30, 22)
	tb_sb.border_width_top = 1
	tb_sb.border_color = Color(UiKit.COL_PURPLE_SOFT, 0.22)
	tb_sb.shadow_color = Color(0, 0, 0, 0.3)
	tb_sb.shadow_size = 24
	_textbox.add_theme_stylebox_override("panel", tb_sb)
	_tb_sb = tb_sb
	_textbox.gui_input.connect(func(ev: InputEvent):
		# Release, not press: TouchScroll swallows the release of a swipe.
		if UiKit.is_tap_release(ev, _textbox):
			_on_dialogue_tap()
	)
	add_child(_textbox)

	var tv := VBoxContainer.new()
	tv.add_theme_constant_override("separation", 6)
	tv.mouse_filter = Control.MOUSE_FILTER_IGNORE
	_textbox.add_child(tv)

	var tm := MarginContainer.new()
	tm.add_theme_constant_override("margin_top", 8)
	tm.size_flags_vertical = Control.SIZE_EXPAND_FILL
	tm.mouse_filter = Control.MOUSE_FILTER_IGNORE
	tv.add_child(tm)

	_dlg_rtl = RichTextLabel.new()
	_dlg_rtl.bbcode_enabled = true
	_dlg_rtl.scroll_active = false
	_dlg_rtl.mouse_filter = Control.MOUSE_FILTER_IGNORE
	_dlg_rtl.size_flags_vertical = Control.SIZE_EXPAND_FILL
	_dlg_rtl.add_theme_font_size_override("normal_font_size", 21)
	_dlg_rtl.add_theme_font_size_override("bold_font_size", 21)
	_dlg_rtl.add_theme_font_size_override("mono_font_size", 20)
	_dlg_rtl.add_theme_constant_override("line_separation", 9)
	_dlg_rtl.add_theme_color_override("default_color", Color("#f1eefb"))
	tm.add_child(_dlg_rtl)

	var qrow := HBoxContainer.new()
	qrow.add_theme_constant_override("separation", 0)
	qrow.mouse_filter = Control.MOUSE_FILTER_IGNORE
	tv.add_child(qrow)

	_btn_prev = _quick_button("이전", _prev_node)
	qrow.add_child(_btn_prev)
	qrow.add_child(_quick_button("로그", func(): _open_backlog()))
	_btn_auto = _quick_button("오토", func():
		GameState.auto_advance = not GameState.auto_advance
		_auto_timer = 0.0
		_refresh_auto()
	)
	qrow.add_child(_btn_auto)
	_btn_note = _quick_button("노트", func():
		_note_user_hidden = not _note_user_hidden
		_update_note_visibility(true)
	)
	qrow.add_child(_btn_note)

	var qsp := Control.new()
	qsp.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	qsp.mouse_filter = Control.MOUSE_FILTER_IGNORE
	qrow.add_child(qsp)

	_btn_sim = _quick_button("실습하러 가기", func():
		go_date_sim.emit(_route_id, _current_chapter_id())
	)
	qrow.add_child(_btn_sim)
	_btn_quiz = _quick_button("퀴즈", func():
		go_date_quiz.emit(_route_id, _current_chapter_id())
	)
	qrow.add_child(_btn_quiz)

	_next_mark = Label.new()
	_next_mark.text = "▼"
	_next_mark.add_theme_font_size_override("font_size", 13)
	_next_mark.add_theme_color_override("font_color", UiKit.COL_PURPLE_SOFT)
	_next_mark.mouse_filter = Control.MOUSE_FILTER_IGNORE
	var nm := MarginContainer.new()
	nm.add_theme_constant_override("margin_left", 10)
	nm.mouse_filter = Control.MOUSE_FILTER_IGNORE
	nm.add_child(_next_mark)
	qrow.add_child(nm)

	# 5c · Nameplate (overlaps the text box edge)
	_nameplate = PanelContainer.new()
	_nameplate.mouse_filter = Control.MOUSE_FILTER_IGNORE
	_nameplate.add_theme_stylebox_override("panel", UiKit.raw_style(UiKit.COL_PURPLE_DEEP, Color(0, 0, 0, 0), 6, 0, 18, 6))
	add_child(_nameplate)
	_speaker_lbl = Label.new()
	_speaker_lbl.add_theme_font_override("font", UiKit.font_bold)
	_speaker_lbl.add_theme_font_size_override("font_size", 16)
	_speaker_lbl.add_theme_color_override("font_color", Color.WHITE)
	_nameplate.add_child(_speaker_lbl)

	# 5d · Face window (expression sheet portrait, overlaps the box edge)
	_face_frame = Panel.new()
	var fsb := UiKit.raw_style(Color("#efe9fb"), Color(UiKit.COL_PURPLE_SOFT, 0.55), 10, 2, 0, 0)
	fsb.shadow_color = Color(0, 0, 0, 0.35)
	fsb.shadow_size = 14
	_face_frame.add_theme_stylebox_override("panel", fsb)
	_face_frame.clip_children = CanvasItem.CLIP_CHILDREN_AND_DRAW
	_face_frame.mouse_filter = Control.MOUSE_FILTER_STOP
	_face_frame.mouse_default_cursor_shape = Control.CURSOR_POINTING_HAND
	_face_frame.tooltip_text = "예제쨩에게 응원받기"
	_face_frame.gui_input.connect(func(ev: InputEvent):
		if UiKit.is_tap_release(ev, _face_frame):
			_on_tap_yeje()
	)
	add_child(_face_frame)
	_sprite = TextureRect.new()
	_sprite.set_anchors_preset(Control.PRESET_FULL_RECT)
	_sprite.expand_mode = TextureRect.EXPAND_IGNORE_SIZE
	_sprite.stretch_mode = TextureRect.STRETCH_KEEP_ASPECT_COVERED
	_sprite.mouse_filter = Control.MOUSE_FILTER_IGNORE
	_sprite.texture = DataLoader.get_yeje_sprite("neutral")
	_face_frame.add_child(_sprite)

	_memory_lbl = UiKit.make_caps_label("", 12, Color.WHITE)
	_memory_lbl.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	_memory_lbl.visible = false
	add_child(_memory_lbl)

	# 6 · Backlog
	_backlog_overlay = ColorRect.new()
	_backlog_overlay.set_anchors_preset(Control.PRESET_FULL_RECT)
	_backlog_overlay.color = Color(0.025, 0.02, 0.05, 0.92)
	_backlog_overlay.visible = false
	add_child(_backlog_overlay)

	var bl_m := MarginContainer.new()
	bl_m.set_anchors_preset(Control.PRESET_FULL_RECT)
	for side in ["left", "right"]:
		bl_m.add_theme_constant_override("margin_" + side, 40)
	bl_m.add_theme_constant_override("margin_top", 28)
	bl_m.add_theme_constant_override("margin_bottom", 28)
	_backlog_overlay.add_child(bl_m)

	var bl_v := VBoxContainer.new()
	bl_v.add_theme_constant_override("separation", 16)
	bl_m.add_child(bl_v)
	var bl_top := HBoxContainer.new()
	bl_v.add_child(bl_top)
	var bl_t := UiKit.make_caps_label("BACKLOG", 13, UiKit.COL_PURPLE)
	bl_t.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	bl_top.add_child(bl_t)
	var bl_close := Button.new()
	bl_close.text = "닫기  ✕"
	UiKit.style_text_button(bl_close, 14)
	bl_close.pressed.connect(func(): _backlog_overlay.visible = false)
	bl_top.add_child(bl_close)

	_backlog_rtl = RichTextLabel.new()
	_backlog_rtl.bbcode_enabled = true
	_backlog_rtl.size_flags_vertical = Control.SIZE_EXPAND_FILL
	_backlog_rtl.scroll_following = true
	_backlog_rtl.add_theme_font_size_override("normal_font_size", 17)
	_backlog_rtl.add_theme_font_size_override("bold_font_size", 17)
	_backlog_rtl.add_theme_constant_override("line_separation", 8)
	bl_v.add_child(_backlog_rtl)

	_refresh_auto()


func _quick_button(label: String, cb: Callable) -> Button:
	var b := Button.new()
	b.text = label
	b.focus_mode = Control.FOCUS_NONE
	UiKit.style_text_button(b, 13, UiKit.COL_DIM, UiKit.COL_PURPLE_SOFT)
	b.pressed.connect(func():
		SoundManager.play_click()
		cb.call()
	)
	return b


# ─────────────────────────────────────────────────────────────
#  Layout (absolute, recomputed on resize)
# ─────────────────────────────────────────────────────────────
func _layout() -> void:
	var w := size.x
	var h := size.y
	if w < 10 or h < 10:
		return
	var portrait := h > w * 1.03
	var m := 14.0 if portrait else 28.0

	# Top
	_top_shade.position = Vector2.ZERO
	_top_shade.size = Vector2(w, 84)
	_progress.position = Vector2(0, 0)
	_progress.size = Vector2(w, 2)
	_top_bar.position = Vector2(m - 8, 8)
	_top_bar.size = Vector2(w - (m - 8) * 2, 48)

	# Text box
	var tb_h := clampf(h * 0.225, 150.0, 190.0) if not portrait else clampf(h * 0.25, 196.0, 250.0)
	var tb_bottom := h - (12.0 if portrait else 18.0)
	var tb_top := tb_bottom - tb_h
	_textbox.position = Vector2(m, tb_top)
	_textbox.size = Vector2(w - m * 2, tb_h)
	_dlg_font = 19 if portrait else 21
	_fit_dialogue_font.call_deferred()
	_btn_sim.text = "실습" if portrait else "실습하러 가기"

	# Face window
	var face_w := 104.0 if portrait else 170.0
	var face_h := face_w * FACE_ASPECT
	var face_x := m + (10.0 if portrait else 16.0)
	var face_y := (tb_top - face_h + 22.0) if portrait else (tb_bottom - face_h - 16.0)
	_face_frame.position = Vector2(face_x, face_y)
	_face_frame.size = Vector2(face_w, face_h)
	_face_frame.pivot_offset = Vector2(face_w * 0.5, face_h)
	if portrait:
		_tb_sb.content_margin_left = 22
		_tb_sb.content_margin_top = 30
		_nameplate.position = Vector2(face_x + face_w + 12.0, tb_top - 16)
	else:
		_tb_sb.content_margin_left = face_w + 16.0 + 30.0
		_tb_sb.content_margin_top = 22
		_nameplate.position = Vector2(m + face_w + 16.0 + 26.0, tb_top - 16)
	_nameplate.reset_size()

	# Stage area above the text box
	var stage_top := 60.0
	var stage_bottom := (face_y - 14.0) if portrait else (tb_top - 20.0)
	var note_on := _note_showing
	var quiz_on := _choices_showing
	var col_w := minf(880.0, w - 2.0 * (m + face_w + 24.0))
	var col_x := (w - col_w) * 0.5

	# Note
	# Phones get a "크게 보기" toggle: the note then takes the stage (portrait)
	# or the whole screen (short landscape) until the player shrinks it again.
	var can_expand := portrait or ResponsiveManager.is_compact
	var expanded := can_expand and _note_expanded and note_on and not quiz_on
	var cover := expanded and not portrait
	_note_expand_btn.visible = can_expand and not quiz_on
	_face_frame.visible = not expanded
	_textbox.visible = not cover
	_nameplate.visible = not cover
	if cover:
		_note_panel.position = Vector2(col_x, stage_top - 8.0)
		_note_max_h = h - stage_top - 4.0
		_note_panel.size = Vector2(col_w, _fit_note_height())
	elif portrait:
		var n_top := 58.0
		var n_bottom := (tb_top - 26.0) if expanded else stage_bottom
		if quiz_on:
			n_bottom = stage_bottom - _choice_wrap.get_combined_minimum_size().y - 20.0
		_note_panel.position = Vector2(m, n_top)
		_note_max_h = maxf(120.0, n_bottom - n_top)
		_note_panel.size = Vector2(w - m * 2, _fit_note_height())
	else:
		_note_panel.position = Vector2(col_x, stage_top)
		_note_max_h = stage_bottom - stage_top
		if quiz_on:
			_note_max_h = maxf(140.0, _note_max_h - _choice_wrap.get_combined_minimum_size().y - 16.0)
		_note_panel.size = Vector2(col_w, _fit_note_height())

	# Choices
	var c_left: float
	var c_right: float
	var c_top: float
	var c_bottom: float
	if portrait:
		c_left = m
		c_right = w - m
		c_top = (_note_panel.position.y + _note_panel.size.y + 20.0) if note_on else stage_top
		c_bottom = stage_bottom
	else:
		c_left = col_x
		c_right = col_x + col_w
		c_top = (_note_panel.position.y + _note_panel.size.y + 16.0) if note_on else stage_top
		c_bottom = stage_bottom
	_choice_wrap.alignment = BoxContainer.ALIGNMENT_BEGIN if note_on else BoxContainer.ALIGNMENT_CENTER
	_choice_wrap.position = Vector2(c_left, c_top)
	_choice_wrap.size = Vector2(c_right - c_left, c_bottom - c_top)

	_memory_lbl.position = Vector2(0, 64)
	_memory_lbl.size = Vector2(w, 24)


## Long lines on a narrow phone could spill past the text box, which does not
## scroll. Step the font down until the whole page fits.
func _fit_dialogue_font() -> void:
	var avail := _dlg_rtl.size.y
	var fs := _dlg_font
	while true:
		_dlg_rtl.add_theme_font_size_override("normal_font_size", fs)
		_dlg_rtl.add_theme_font_size_override("bold_font_size", fs)
		_dlg_rtl.add_theme_font_size_override("mono_font_size", fs - 1)
		_dlg_rtl.add_theme_constant_override("line_separation", 9 if fs >= 18 else 6)
		if avail < 10.0 or fs <= 14 or _dlg_rtl.get_content_height() <= avail:
			break
		fs -= 1


func _fit_note_height() -> float:
	var content := maxf(_note_box.size.y, _note_box.get_combined_minimum_size().y)
	var head := _note_title.size.y + 96.0
	return clampf(content + head, 120.0, _note_max_h)


func _refit_note() -> void:
	_layout()


# ─────────────────────────────────────────────────────────────
#  Flow
# ─────────────────────────────────────────────────────────────
func _current_chapter_id() -> String:
	if _chapters.is_empty():
		return ""
	return str(_chapters[clampi(_chapter_idx, 0, _chapters.size() - 1)].get("id", ""))


func _open_chapter_menu() -> void:
	SoundManager.play_click()
	_chapter_menu.clear()
	for i in range(_chapters.size()):
		var ch: Dictionary = _chapters[i]
		var done := GameState.cleared_chapters.has(str(ch.get("id", "")))
		var label := "%s%s — %s" % ["✓  " if done else "     ", str(ch.get("short", "")), str(ch.get("subtitle", ""))]
		_chapter_menu.add_item(label, i)
	var r := _chapter_btn.get_global_rect()
	_chapter_menu.popup(Rect2i(Vector2i(int(r.position.x), int(r.end.y + 4)), Vector2i(0, 0)))


# Expand long dialogue lines into short VN pages.
func _expand_nodes(src: Array) -> Array:
	var out: Array = []
	for n in src:
		var node: Dictionary = n
		if str(node.get("type", "dialogue")) != "dialogue":
			out.append(node)
			continue
		var pages := UiKit.paginate_bbcode(str(node.get("text", "")), PAGE_CHARS_PORTRAIT if ResponsiveManager.is_portrait else PAGE_CHARS)
		for pi in range(pages.size()):
			var d := node.duplicate()
			d["text"] = pages[pi]
			d["_page"] = pi
			out.append(d)
	return out


func _load_chapter(idx: int, include_opening: bool) -> void:
	_chapter_idx = clampi(idx, 0, maxi(0, _chapters.size() - 1))
	_set_cg_mode(false)
	var raw: Array = []
	if include_opening:
		for n in _route_data.get("opening", []):
			raw.append(n)
	if not _chapters.is_empty():
		var ch: Dictionary = _chapters[_chapter_idx]
		GameState.last_route_id = _route_id
		GameState.last_chapter_id = str(ch.get("id", ""))
		_chapter_btn.text = "%s  ▾" % str(ch.get("short", ""))
		for n in ch.get("vn_nodes", []):
			raw.append(n)
	_nodes = _expand_nodes(raw)
	_node_idx = 0
	_render_current_node()


func _load_ending_sequence() -> void:
	_is_ending_mode = true
	_nodes = _expand_nodes(_route_data.get("ending", []).duplicate(true))
	_node_idx = 0
	GameState.mark_route_cleared(_route_id)
	_cg_rect.texture = DataLoader.get_texture_cached(str(_route_data.get("cg", "")))
	_memory_lbl.text = "MEMORY  ·  " + str(_route_data.get("cg_title", ""))
	_chapter_btn.text = "엔딩"
	_set_cg_mode(true)
	_render_current_node()


func _set_cg_mode(on: bool) -> void:
	if on:
		UiKit.fade_in(_cg_rect, 0.8)
		_cg_shade.visible = true
		_memory_lbl.visible = true
		_face_frame.visible = true
	else:
		_cg_rect.visible = false
		_cg_shade.visible = false
		_memory_lbl.visible = false
		_face_frame.visible = true


func _clear_note() -> void:
	for c in _note_box.get_children():
		c.queue_free()


func _clear_choices() -> void:
	for c in _choice_wrap.get_children():
		c.queue_free()
	_choices_showing = false
	_choice_wrap.visible = false


func _render_current_node() -> void:
	if _nodes.is_empty():
		return
	var node: Dictionary = _nodes[_node_idx]
	var ntype: String = str(node.get("type", "dialogue"))
	var prev_title := _note_title.text

	_clear_choices()
	_quiz_locked = false
	_quiz_answered = false

	_set_yeje_mood(DataLoader.resolve_expr(node))
	_speaker_lbl.text = str(node.get("speaker", "C++ 예제쨩"))
	_nameplate.reset_size()
	_progress.max_value = maxi(1, _nodes.size())
	_progress.value = _node_idx + 1
	_btn_prev.disabled = (_node_idx <= 0)

	var code_str: String = str(node.get("code", "")).strip_edges()
	var portrait := ResponsiveManager.is_portrait

	if ntype == "choice_quiz":
		_quiz_locked = true
		_start_typing(str(node.get("prompt", "")))
		_clear_note()
		if code_str != "":
			_note_title.text = "이 코드를 보고 골라줘"
			_note_box.add_child(UiKit.make_code_view(code_str, 14 if portrait else 15))
			_note_has_content = true
		else:
			_note_title.text = ""
			_note_has_content = false

		var choices: Array = node.get("choices", [])
		var ans_idx: int = int(node.get("answer_index", 0))
		var qid: String = str(node.get("quiz_id", ""))
		for i in range(choices.size()):
			var btn := Button.new()
			btn.text = str(choices[i])
			btn.alignment = HORIZONTAL_ALIGNMENT_LEFT
			btn.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
			btn.focus_mode = Control.FOCUS_NONE
			btn.add_theme_font_size_override("font_size", 16 if portrait else 17)
			UiKit.style_vn_choice(btn, "idle")
			var chosen := i
			btn.pressed.connect(func(): _answer_inline_quiz(node, qid, chosen, ans_idx))
			_choice_wrap.add_child(btn)
		_choices_showing = true
		UiKit.fade_in(_choice_wrap, 0.25)
	else:
		var title: String = str(node.get("card_title", ""))
		var body: String = str(node.get("card_body", ""))
		_note_has_content = title.strip_edges() != "" or body.strip_edges() != "" or code_str != ""
		# Rebuild the note only when it actually changes (pages share one note).
		if _note_has_content and (title != prev_title or _note_box.get_child_count() == 0 or int(node.get("_page", 0)) == 0):
			_clear_note()
			_note_title.text = title
			if code_str != "":
				_note_box.add_child(UiKit.make_code_view(code_str, 14 if portrait else 15))
			if body.strip_edges() != "":
				_note_box.add_child(UiKit.make_note_body(body, 15 if portrait else 16))
			_note_scroll.scroll_vertical = 0
		_start_typing(str(node.get("text", "")))

	_update_note_visibility(false)
	_update_next_label()
	_refit_note.call_deferred()
	get_tree().create_timer(0.05).timeout.connect(_refit_note)
	get_tree().create_timer(0.25).timeout.connect(_refit_note)


func _update_next_label() -> void:
	_next_mark.text = "▼"
	if _quiz_locked:
		_next_mark.text = ""
	elif _node_idx >= _nodes.size() - 1:
		if _is_ending_mode:
			_next_mark.text = "허브로  ▶"
		elif _chapter_idx < _chapters.size() - 1:
			_next_mark.text = "다음 단원  ▶"
		else:
			_next_mark.text = "엔딩  ♡"


func _update_note_visibility(animate: bool) -> void:
	var want := _note_has_content and not _note_user_hidden and not _cg_rect.visible
	_btn_note.disabled = not _note_has_content
	_btn_note.text = "노트 ●" if (_note_has_content and _note_user_hidden) else "노트"
	if want == _note_showing and _note_panel.visible == want:
		_layout()
		return
	_note_showing = want
	_layout()
	if want:
		_note_panel.visible = true
		_note_panel.modulate.a = 0.0
		create_tween().tween_property(_note_panel, "modulate:a", 1.0, 0.3 if animate else 0.2)
	else:
		_note_panel.visible = false


func _answer_inline_quiz(node: Dictionary, qid: String, chosen: int, ans_idx: int) -> void:
	if not _quiz_locked:
		return
	_quiz_locked = false
	_quiz_answered = true
	var ok := (chosen == ans_idx)
	GameState.record_quiz_answer(qid, chosen, ok)

	var btns := _choice_wrap.get_children()
	for i in range(btns.size()):
		var b: Button = btns[i]
		b.disabled = true
		if i == ans_idx:
			UiKit.style_vn_choice(b, "correct")
			b.text = "✓  " + b.text
		elif i == chosen:
			UiKit.style_vn_choice(b, "wrong")
			b.text = "✗  " + b.text
		else:
			UiKit.style_vn_choice(b, "dim")

	var explanation := str(node.get("explanation", ""))
	_clear_note()
	if ok:
		SoundManager.play_good()
		_set_yeje_mood(str(node.get("expr_correct", "excited")))
		_start_typing(str(node.get("react_correct", "정답이야!! ♡")))
		_note_title.text = "정답!  해설 한 줄 정리"
	else:
		SoundManager.play_bad()
		_set_yeje_mood(str(node.get("expr_wrong", "teary")))
		_start_typing(str(node.get("react_wrong", "괜찮아, 오답노트에 저장해 뒀어!")))
		_note_title.text = "아깝다!  오답노트에 저장했어"
	var code_str: String = str(node.get("code", "")).strip_edges()
	if code_str != "":
		_note_box.add_child(UiKit.make_code_view(code_str, 14))
	if explanation.strip_edges() != "":
		_note_box.add_child(UiKit.make_note_body(explanation, 16))
	if not ok:
		_note_box.add_child(UiKit.make_label("틀려도 호감도는 깎이지 않아요.", 13, UiKit.COL_DIM))
	_note_has_content = true
	_note_user_hidden = false
	_note_showing = false
	_update_note_visibility(true)
	_update_next_label()
	get_tree().create_timer(0.05).timeout.connect(_refit_note)


func _set_yeje_mood(mood: String) -> void:
	if mood == _current_mood:
		return
	_current_mood = mood
	_sprite.texture = DataLoader.get_yeje_sprite(mood)
	_sprite.modulate.a = 0.4
	create_tween().tween_property(_sprite, "modulate:a", 1.0, 0.16)
	if mood in ["panic", "shocked", "angry", "frustrated"]:
		UiKit.animate_shake(_face_frame)
	else:
		_face_frame.scale = Vector2(0.96, 0.96)
		create_tween().set_trans(Tween.TRANS_BACK).set_ease(Tween.EASE_OUT).tween_property(_face_frame, "scale", Vector2.ONE, 0.22)


func _start_typing(bbcode_text: String) -> void:
	_dlg_rtl.text = UiKit.vn_format(bbcode_text)
	_dlg_rtl.visible_characters = 0
	_fit_dialogue_font()
	_typing_active = true
	_typing_elapsed = 0.0
	_auto_timer = 0.0
	_next_mark.modulate.a = 0.0
	var clean := _dlg_rtl.get_parsed_text()
	if clean != "":
		_backlog.append("[color=#9d85f2][b]%s[/b][/color]\n%s" % [_speaker_lbl.text, UiKit.vn_format(bbcode_text)])
		if _backlog.size() > 120:
			_backlog.pop_front()


func _process(delta: float) -> void:
	_time += delta
	if _typing_active:
		_typing_elapsed += delta
		var total := _dlg_rtl.get_total_character_count()
		var show_cnt := int(_typing_elapsed * _typing_chars_per_sec)
		if show_cnt >= total:
			_dlg_rtl.visible_characters = -1
			_typing_active = false
		else:
			_dlg_rtl.visible_characters = show_cnt
	else:
		_next_mark.modulate.a = 0.45 + 0.55 * absf(sin(_time * 3.0))
		if GameState.auto_advance and not _quiz_locked and not _backlog_overlay.visible:
			_auto_timer += delta
			if _auto_timer >= 2.4:
				_auto_timer = 0.0
				_advance_node()


func _unhandled_input(event: InputEvent) -> void:
	if _backlog_overlay.visible:
		if event.is_action_pressed("ui_cancel"):
			_backlog_overlay.visible = false
		return
	if event is InputEventKey and event.pressed and not event.echo:
		if event.keycode == KEY_SPACE or event.keycode == KEY_ENTER:
			_on_dialogue_tap()
			get_viewport().set_input_as_handled()
		elif event.keycode == KEY_LEFT or event.keycode == KEY_BACKSPACE:
			_prev_node()
		elif event.keycode >= KEY_1 and event.keycode <= KEY_9 and _quiz_locked:
			var idx: int = event.keycode - KEY_1
			var btns := _choice_wrap.get_children()
			if idx < btns.size():
				(btns[idx] as Button).pressed.emit()


func _on_dialogue_tap() -> void:
	if _backlog_overlay.visible:
		return
	if not _textbox.visible:
		# The note covers the dialogue on a short landscape phone: a tap beside
		# it shrinks the note back rather than skipping lines unseen.
		_note_expanded = false
		_note_expand_btn.text = "크게 보기"
		_layout()
		return
	if _typing_active:
		_dlg_rtl.visible_characters = -1
		_typing_active = false
		return
	if _quiz_locked:
		UiKit.animate_shake(_choice_wrap)
		return
	_advance_node()


func _prev_node() -> void:
	if _node_idx <= 0:
		return
	_node_idx -= 1
	_render_current_node()


func _advance_node() -> void:
	if _node_idx < _nodes.size() - 1:
		SoundManager.play_next()
		_node_idx += 1
		_render_current_node()
		return

	if _is_ending_mode:
		SoundManager.play_good()
		back_to_hub.emit()
		return

	var cid := _current_chapter_id()
	GameState.mark_chapter_cleared(cid, _route_id)
	if _chapter_idx < _chapters.size() - 1:
		SoundManager.play_good()
		_load_chapter(_chapter_idx + 1, false)
	else:
		SoundManager.play_unlock()
		_load_ending_sequence()


func _on_tap_yeje() -> void:
	var lines := DataLoader.get_pet_lines()
	if lines.is_empty():
		return
	var pick: Dictionary = lines[randi() % lines.size()]
	SoundManager.play_pet()
	_set_yeje_mood(DataLoader.resolve_expr(pick))
	_start_typing(str(pick.get("text", "파이팅! ♡")))


func _refresh_heart() -> void:
	if _heart_btn != null:
		_heart_btn.text = "♡  %d" % GameState.affection


func _refresh_auto() -> void:
	_btn_auto.add_theme_color_override("font_color", UiKit.COL_PURPLE_SOFT if GameState.auto_advance else UiKit.COL_DIM)
	_btn_auto.text = "오토 ●" if GameState.auto_advance else "오토"


func _open_backlog() -> void:
	_backlog_rtl.text = "\n\n".join(_backlog) if not _backlog.is_empty() else "아직 대화 기록이 없어요."
	_backlog_overlay.visible = true
