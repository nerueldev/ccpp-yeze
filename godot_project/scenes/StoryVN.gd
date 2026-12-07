extends Control

signal back_to_hub
signal go_date_sim(route_id: String, chapter_id: String)
signal go_date_quiz(route_id: String, chapter_id: String)

var _route_id: String = ""
var _route_data: Dictionary = {}
var _chapters: Array = []
var _chapter_idx: int = 0
var _nodes: Array = []
var _node_idx: int = 0
var _is_ending_mode: bool = false

var _typing_active: bool = false
var _typing_elapsed: float = 0.0
var _typing_chars_per_sec: float = 54.0
var _auto_timer: float = 0.0
var _quiz_locked: bool = false
var _backlog: Array[String] = []

# UI refs
var _root_vb: VBoxContainer
var _chap_strip: HBoxContainer
var _stage_split: BoxContainer
var _left_col: VBoxContainer
var _right_col: VBoxContainer
var _portrait_card: PanelContainer
var _yeje_img: TextureRect
var _mood_badge: Label
var _card_title_lbl: Label
var _card_body_rtl: RichTextLabel
var _code_holder: VBoxContainer
var _choice_box: VBoxContainer
var _choice_feedback: RichTextLabel
var _dlg_panel: PanelContainer
var _speaker_lbl: Label
var _counter_lbl: Label
var _dlg_rtl: RichTextLabel
var _btn_prev: Button
var _btn_next: Button
var _btn_auto: Button
var _btn_sim: Button
var _btn_quiz: Button
var _backlog_overlay: ColorRect
var _backlog_rtl: RichTextLabel
var _cg_banner: PanelContainer
var _cg_img: TextureRect
var _cg_lbl: Label


func _ready() -> void:
	_build_ui()
	ResponsiveManager.layout_changed.connect(_apply_layout)
	_apply_layout(ResponsiveManager.is_portrait, ResponsiveManager.viewport_size)


func setup(route_id: String, chapter_id: String = "", play_opening: bool = false, play_ending_only: bool = false) -> void:
	_route_id = route_id
	_route_data = DataLoader.get_route(route_id)
	_chapters = _route_data.get("chapters", [])
	_is_ending_mode = play_ending_only
	_backlog.clear()

	_rebuild_chapter_strip()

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


func _build_ui() -> void:
	_root_vb = VBoxContainer.new()
	_root_vb.set_anchors_preset(Control.PRESET_FULL_RECT)
	_root_vb.add_theme_constant_override("separation", 8)
	add_child(_root_vb)

	# Top chapter strip (scrollable)
	var strip_scroll := ScrollContainer.new()
	strip_scroll.vertical_scroll_mode = ScrollContainer.SCROLL_MODE_DISABLED
	strip_scroll.custom_minimum_size = Vector2(0, 44)
	_root_vb.add_child(strip_scroll)

	var strip_margin := MarginContainer.new()
	strip_margin.add_theme_constant_override("margin_left", 12)
	strip_margin.add_theme_constant_override("margin_right", 12)
	strip_margin.add_theme_constant_override("margin_top", 4)
	strip_scroll.add_child(strip_margin)

	_chap_strip = HBoxContainer.new()
	_chap_strip.add_theme_constant_override("separation", 6)
	strip_margin.add_child(_chap_strip)

	# Middle stage (Portrait + Concept/Code/Choice)
	var mid_margin := MarginContainer.new()
	mid_margin.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	mid_margin.size_flags_vertical = Control.SIZE_EXPAND_FILL
	mid_margin.add_theme_constant_override("margin_left", 12)
	mid_margin.add_theme_constant_override("margin_right", 12)
	_root_vb.add_child(mid_margin)

	_stage_split = BoxContainer.new()
	_stage_split.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	_stage_split.size_flags_vertical = Control.SIZE_EXPAND_FILL
	_stage_split.add_theme_constant_override("separation", 12)
	mid_margin.add_child(_stage_split)

	# Left/Top: Portrait stage
	_left_col = VBoxContainer.new()
	_left_col.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	_left_col.size_flags_vertical = Control.SIZE_EXPAND_FILL
	_left_col.size_flags_stretch_ratio = 0.72
	_stage_split.add_child(_left_col)

	_portrait_card = PanelContainer.new()
	_portrait_card.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	_portrait_card.size_flags_vertical = Control.SIZE_EXPAND_FILL
	_portrait_card.add_theme_stylebox_override(
		"panel",
		UiKit.make_style(Color(0.08, 0.10, 0.21, 0.84), UiKit.COL_PURPLE.darkened(0.15), 16, 2, 10, 10)
	)
	_left_col.add_child(_portrait_card)

	var p_ov := VBoxContainer.new()
	p_ov.add_theme_constant_override("separation", 6)
	_portrait_card.add_child(p_ov)

	var p_top := HBoxContainer.new()
	p_ov.add_child(p_top)
	_mood_badge = Label.new()
	_mood_badge.text = "● 1:1 수업 진행 중"
	_mood_badge.add_theme_font_override("font", UiKit.font_bold)
	_mood_badge.add_theme_font_size_override("font_size", 12)
	_mood_badge.add_theme_color_override("font_color", UiKit.COL_PURPLE_SOFT)
	_mood_badge.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	p_top.add_child(_mood_badge)

	var pet_hint := Label.new()
	pet_hint.text = "▶ 탭해서 응원받기"
	pet_hint.add_theme_font_size_override("font_size", 11)
	pet_hint.add_theme_color_override("font_color", UiKit.COL_PINK)
	p_top.add_child(pet_hint)

	var p_btn := Button.new()
	p_btn.flat = true
	p_btn.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	p_btn.size_flags_vertical = Control.SIZE_EXPAND_FILL
	p_btn.mouse_default_cursor_shape = Control.CURSOR_POINTING_HAND
	p_btn.pressed.connect(_on_tap_yeje)
	p_ov.add_child(p_btn)

	_yeje_img = TextureRect.new()
	_yeje_img.set_anchors_preset(Control.PRESET_FULL_RECT)
	_yeje_img.texture = DataLoader.get_yeje_texture("default")
	_yeje_img.expand_mode = TextureRect.EXPAND_IGNORE_SIZE
	_yeje_img.stretch_mode = TextureRect.STRETCH_KEEP_ASPECT_CENTERED
	p_btn.add_child(_yeje_img)

	# Right/Middle: Scrollable Concept Card + Code + Inline Choices
	_right_col = VBoxContainer.new()
	_right_col.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	_right_col.size_flags_vertical = Control.SIZE_EXPAND_FILL
	_right_col.size_flags_stretch_ratio = 1.28
	_stage_split.add_child(_right_col)

	var card_panel := PanelContainer.new()
	card_panel.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	card_panel.size_flags_vertical = Control.SIZE_EXPAND_FILL
	card_panel.add_theme_stylebox_override(
		"panel",
		UiKit.make_style(Color(0.08, 0.10, 0.21, 0.92), UiKit.COL_BORDER, 16, 1, 14, 12)
	)
	_right_col.add_child(card_panel)

	var card_scroll := ScrollContainer.new()
	card_scroll.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	card_scroll.size_flags_vertical = Control.SIZE_EXPAND_FILL
	card_scroll.horizontal_scroll_mode = ScrollContainer.SCROLL_MODE_DISABLED
	card_panel.add_child(card_scroll)

	var cv := VBoxContainer.new()
	cv.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	cv.add_theme_constant_override("separation", 10)
	card_scroll.add_child(cv)

	# CG reveal banner (shown during route ending)
	_cg_banner = PanelContainer.new()
	_cg_banner.visible = false
	_cg_banner.add_theme_stylebox_override("panel", UiKit.make_style(UiKit.COL_CODE_BG, UiKit.COL_PINK, 14, 2, 8, 8))
	cv.add_child(_cg_banner)

	var cgv := VBoxContainer.new()
	cgv.add_theme_constant_override("separation", 6)
	_cg_banner.add_child(cgv)

	_cg_img = TextureRect.new()
	_cg_img.custom_minimum_size = Vector2(0, 180)
	_cg_img.expand_mode = TextureRect.EXPAND_IGNORE_SIZE
	_cg_img.stretch_mode = TextureRect.STRETCH_KEEP_ASPECT_CENTERED
	cgv.add_child(_cg_img)

	_cg_lbl = UiKit.make_section_label("★ 추억 CG 해금!", 15, UiKit.COL_PINK)
	_cg_lbl.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	cgv.add_child(_cg_lbl)

	_card_title_lbl = UiKit.make_section_label("", 17, UiKit.COL_MINT)
	cv.add_child(_card_title_lbl)

	_code_holder = VBoxContainer.new()
	_code_holder.add_theme_constant_override("separation", 6)
	cv.add_child(_code_holder)

	_card_body_rtl = RichTextLabel.new()
	_card_body_rtl.bbcode_enabled = true
	_card_body_rtl.fit_content = true
	_card_body_rtl.scroll_active = false
	_card_body_rtl.add_theme_font_size_override("normal_font_size", 14)
	cv.add_child(_card_body_rtl)

	_choice_box = VBoxContainer.new()
	_choice_box.add_theme_constant_override("separation", 8)
	cv.add_child(_choice_box)

	_choice_feedback = RichTextLabel.new()
	_choice_feedback.bbcode_enabled = true
	_choice_feedback.fit_content = true
	_choice_feedback.scroll_active = false
	_choice_feedback.visible = false
	_choice_feedback.add_theme_font_size_override("normal_font_size", 14)
	cv.add_child(_choice_feedback)

	# Bottom VN Dialogue Box
	var dlg_margin := MarginContainer.new()
	dlg_margin.add_theme_constant_override("margin_left", 12)
	dlg_margin.add_theme_constant_override("margin_right", 12)
	dlg_margin.add_theme_constant_override("margin_bottom", 10)
	_root_vb.add_child(dlg_margin)

	_dlg_panel = PanelContainer.new()
	_dlg_panel.add_theme_stylebox_override(
		"panel",
		UiKit.make_style(Color(0.07, 0.08, 0.17, 0.96), UiKit.COL_PURPLE, 18, 2, 16, 12)
	)
	dlg_margin.add_child(_dlg_panel)

	var dv := VBoxContainer.new()
	dv.add_theme_constant_override("separation", 8)
	_dlg_panel.add_child(dv)

	var d_top := HBoxContainer.new()
	d_top.add_theme_constant_override("separation", 8)
	dv.add_child(d_top)

	_speaker_lbl = UiKit.make_section_label("♡ C++ 예제쨩", 15, UiKit.COL_PURPLE_SOFT)
	_speaker_lbl.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	d_top.add_child(_speaker_lbl)

	_counter_lbl = Label.new()
	_counter_lbl.text = "1 / 1"
	_counter_lbl.add_theme_font_size_override("font_size", 12)
	_counter_lbl.add_theme_color_override("font_color", UiKit.COL_MUTED)
	d_top.add_child(_counter_lbl)

	var b_log := Button.new()
	b_log.text = "로그"
	b_log.custom_minimum_size = Vector2(54, 28)
	b_log.pressed.connect(func():
		SoundManager.play_click()
		_open_backlog()
	)
	d_top.add_child(b_log)

	_btn_auto = Button.new()
	_btn_auto.text = "AUTO"
	_btn_auto.toggle_mode = true
	_btn_auto.custom_minimum_size = Vector2(62, 28)
	_btn_auto.toggled.connect(func(on: bool):
		GameState.auto_advance = on
		_auto_timer = 0.0
	)
	d_top.add_child(_btn_auto)

	# Clickable dialogue text area
	var dlg_click := Button.new()
	dlg_click.flat = true
	dlg_click.custom_minimum_size = Vector2(0, 74)
	dlg_click.mouse_default_cursor_shape = Control.CURSOR_POINTING_HAND
	dlg_click.pressed.connect(_on_dialogue_tap)
	dv.add_child(dlg_click)

	_dlg_rtl = RichTextLabel.new()
	_dlg_rtl.set_anchors_preset(Control.PRESET_FULL_RECT)
	_dlg_rtl.mouse_filter = Control.MOUSE_FILTER_IGNORE
	_dlg_rtl.bbcode_enabled = true
	_dlg_rtl.scroll_active = true
	_dlg_rtl.add_theme_font_size_override("normal_font_size", 16)
	dlg_click.add_child(_dlg_rtl)

	var ctrl_row := HBoxContainer.new()
	ctrl_row.add_theme_constant_override("separation", 8)
	dv.add_child(ctrl_row)

	_btn_prev = Button.new()
	_btn_prev.text = "◀ 이전"
	_btn_prev.custom_minimum_size = Vector2(78, 42)
	_btn_prev.pressed.connect(_prev_node)
	ctrl_row.add_child(_btn_prev)

	_btn_next = Button.new()
	_btn_next.text = "다음 대사 ▶"
	_btn_next.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	_btn_next.custom_minimum_size = Vector2(0, 42)
	UiKit.style_accent_button(_btn_next, UiKit.COL_PURPLE)
	_btn_next.pressed.connect(_on_dialogue_tap)
	ctrl_row.add_child(_btn_next)

	_btn_sim = Button.new()
	_btn_sim.text = "◈ 실습"
	_btn_sim.custom_minimum_size = Vector2(76, 42)
	_btn_sim.pressed.connect(func():
		SoundManager.play_click()
		var cid := _current_chapter_id()
		go_date_sim.emit(_route_id, cid)
	)
	ctrl_row.add_child(_btn_sim)

	_btn_quiz = Button.new()
	_btn_quiz.text = "◆ 퀴즈"
	_btn_quiz.custom_minimum_size = Vector2(76, 42)
	_btn_quiz.pressed.connect(func():
		SoundManager.play_click()
		var cid := _current_chapter_id()
		go_date_quiz.emit(_route_id, cid)
	)
	ctrl_row.add_child(_btn_quiz)

	# Backlog overlay
	_backlog_overlay = ColorRect.new()
	_backlog_overlay.set_anchors_preset(Control.PRESET_FULL_RECT)
	_backlog_overlay.color = Color(0.02, 0.03, 0.08, 0.84)
	_backlog_overlay.visible = false
	add_child(_backlog_overlay)

	var bl_m := MarginContainer.new()
	bl_m.set_anchors_preset(Control.PRESET_FULL_RECT)
	bl_m.add_theme_constant_override("margin_left", 24)
	bl_m.add_theme_constant_override("margin_right", 24)
	bl_m.add_theme_constant_override("margin_top", 24)
	bl_m.add_theme_constant_override("margin_bottom", 24)
	_backlog_overlay.add_child(bl_m)

	var bl_card := PanelContainer.new()
	bl_card.add_theme_stylebox_override("panel", UiKit.make_style(UiKit.COL_SURFACE, UiKit.COL_PURPLE, 16, 2, 18, 16))
	bl_m.add_child(bl_card)

	var bl_v := VBoxContainer.new()
	bl_v.add_theme_constant_override("separation", 10)
	bl_card.add_child(bl_v)

	var bl_top := HBoxContainer.new()
	bl_v.add_child(bl_top)
	var bl_t := UiKit.make_section_label("대화 기록 (Backlog)", 18, UiKit.COL_PURPLE_SOFT)
	bl_t.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	bl_top.add_child(bl_t)
	var bl_close := Button.new()
	bl_close.text = "닫기"
	bl_close.pressed.connect(func(): _backlog_overlay.visible = false)
	bl_top.add_child(bl_close)

	_backlog_rtl = RichTextLabel.new()
	_backlog_rtl.bbcode_enabled = true
	_backlog_rtl.size_flags_vertical = Control.SIZE_EXPAND_FILL
	_backlog_rtl.add_theme_font_size_override("normal_font_size", 14)
	bl_v.add_child(_backlog_rtl)


func _current_chapter_id() -> String:
	if _chapters.is_empty():
		return ""
	return str(_chapters[clampi(_chapter_idx, 0, _chapters.size() - 1)].get("id", ""))


func _rebuild_chapter_strip() -> void:
	for c in _chap_strip.get_children():
		c.queue_free()
	for i in range(_chapters.size()):
		var ch: Dictionary = _chapters[i]
		var cid: String = str(ch.get("id", ""))
		var b := Button.new()
		var done := GameState.cleared_chapters.has(cid)
		b.text = ("✓ " if done else "") + str(ch.get("short", cid))
		b.custom_minimum_size = Vector2(0, 34)
		if i == _chapter_idx and not _is_ending_mode:
			UiKit.style_accent_button(b, UiKit.COL_PURPLE)
		var idx := i
		b.pressed.connect(func():
			SoundManager.play_click()
			_is_ending_mode = false
			_load_chapter(idx, false)
		)
		_chap_strip.add_child(b)


func _load_chapter(idx: int, include_opening: bool) -> void:
	_chapter_idx = clampi(idx, 0, maxi(0, _chapters.size() - 1))
	_cg_banner.visible = false
	_nodes = []
	if include_opening:
		for n in _route_data.get("opening", []):
			_nodes.append(n)
	if not _chapters.is_empty():
		var ch: Dictionary = _chapters[_chapter_idx]
		GameState.last_route_id = _route_id
		GameState.last_chapter_id = str(ch.get("id", ""))
		for n in ch.get("vn_nodes", []):
			_nodes.append(n)
	_node_idx = 0
	_rebuild_chapter_strip()
	_render_current_node()


func _load_ending_sequence() -> void:
	_is_ending_mode = true
	_nodes = _route_data.get("ending", []).duplicate(true)
	_node_idx = 0
	GameState.mark_route_cleared(_route_id)
	_cg_img.texture = DataLoader.get_texture_cached(str(_route_data.get("cg", "")))
	_cg_lbl.text = "★ " + str(_route_data.get("cg_title", "추억 CG 해금!"))
	_cg_banner.visible = true
	_rebuild_chapter_strip()
	_render_current_node()


func _render_current_node() -> void:
	if _nodes.is_empty():
		return
	var node: Dictionary = _nodes[_node_idx]
	var ntype: String = str(node.get("type", "dialogue"))

	for c in _code_holder.get_children():
		c.queue_free()
	for c in _choice_box.get_children():
		c.queue_free()
	_choice_feedback.visible = false
	_quiz_locked = false

	var mood: String = str(node.get("mood", "default"))
	_set_yeje_mood(mood)
	_speaker_lbl.text = "♡ " + str(node.get("speaker", "C++ 예제쨩"))
	_counter_lbl.text = "%d / %d" % [_node_idx + 1, _nodes.size()]
	_btn_prev.disabled = (_node_idx <= 0)

	var code_str: String = str(node.get("code", ""))
	if code_str.strip_edges() != "":
		_code_holder.add_child(UiKit.make_code_view(code_str, 13 if ResponsiveManager.is_portrait else 14))

	if ntype == "choice_quiz":
		_quiz_locked = true
		_btn_next.disabled = true
		_btn_next.text = "선택지를 골라줘 ♡"
		var prompt: String = str(node.get("prompt", ""))
		_card_title_lbl.text = "◆ 스토리 선택지 퀴즈"
		_card_body_rtl.text = "[color=#94a3b8]정답을 맞히면 호감도가 올라가고, 틀려도 차감 없이 오답노트에 자동 정리돼요![/color]"
		_start_typing(prompt)

		var choices: Array = node.get("choices", [])
		var ans_idx: int = int(node.get("answer_index", 0))
		var qid: String = str(node.get("quiz_id", ""))
		for i in range(choices.size()):
			var btn := Button.new()
			btn.text = "%d) %s" % [i + 1, str(choices[i])]
			btn.alignment = HORIZONTAL_ALIGNMENT_LEFT
			btn.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
			btn.custom_minimum_size = Vector2(0, 44)
			var chosen := i
			btn.pressed.connect(func():
				_answer_inline_quiz(node, qid, chosen, ans_idx)
			)
			_choice_box.add_child(btn)
	else:
		_btn_next.disabled = false
		if _node_idx >= _nodes.size() - 1:
			if _is_ending_mode:
				_btn_next.text = "허브로 돌아가기 ♡"
			elif _chapter_idx < _chapters.size() - 1:
				_btn_next.text = "다음 단원으로 ▶"
			else:
				_btn_next.text = "★ 루트 엔딩 보기 ♡"
		else:
			_btn_next.text = "다음 대사 ▶"

		_card_title_lbl.text = str(node.get("card_title", ""))
		_card_body_rtl.text = str(node.get("card_body", ""))
		var txt: String = str(node.get("text", ""))
		_start_typing(txt)


func _answer_inline_quiz(node: Dictionary, qid: String, chosen: int, ans_idx: int) -> void:
	if not _quiz_locked:
		return
	_quiz_locked = false
	var ok := (chosen == ans_idx)
	GameState.record_quiz_answer(qid, chosen, ok)

	var btns := _choice_box.get_children()
	for i in range(btns.size()):
		var b: Button = btns[i]
		b.disabled = true
		if i == ans_idx:
			UiKit.style_choice_button(b, "correct")
		elif i == chosen:
			UiKit.style_choice_button(b, "wrong")

	if ok:
		SoundManager.play_good()
		_set_yeje_mood("happy")
		_start_typing(str(node.get("react_correct", "정답이야!! ♡")))
		_choice_feedback.text = "[b][color=#34d399][O] 정답![/color][/b] " + str(node.get("explanation", ""))
	else:
		SoundManager.play_bad()
		_set_yeje_mood("error")
		_start_typing(str(node.get("react_wrong", "괜찮아, 오답노트에 저장해 뒀어!")))
		_choice_feedback.text = "[b][color=#fb7185][TIP] 오답 해설 (호감도 차감 없음!):[/color][/b] " + str(node.get("explanation", ""))

	_choice_feedback.visible = true
	_btn_next.disabled = false
	_btn_next.text = "계속 진행 ▶"


func _set_yeje_mood(mood: String) -> void:
	_yeje_img.texture = DataLoader.get_yeje_texture(mood)
	match mood:
		"happy":
			_mood_badge.text = "★ 최고야! 대성공 ♡"
			UiKit.animate_pop(_yeje_img)
		"error":
			_mood_badge.text = "[!] 함정 주의 · 에러 경보!"
			UiKit.animate_shake(_yeje_img)
		"explain":
			_mood_badge.text = "◈ 핵심 원리 설명 중"
			UiKit.animate_pop(_yeje_img)
		_:
			_mood_badge.text = "● 1:1 코딩 수업 중"
			UiKit.animate_pop(_yeje_img)


func _start_typing(bbcode_text: String) -> void:
	_dlg_rtl.text = bbcode_text
	_dlg_rtl.visible_characters = 0
	_typing_active = true
	_typing_elapsed = 0.0
	_auto_timer = 0.0
	var clean := _dlg_rtl.get_parsed_text()
	if clean != "":
		_backlog.append("[b][color=#c4b5fd]C++ 예제쨩:[/color][/b] " + clean)
		if _backlog.size() > 80:
			_backlog.pop_front()


func _process(delta: float) -> void:
	if _typing_active:
		_typing_elapsed += delta
		var total := _dlg_rtl.get_total_character_count()
		var show_cnt := int(_typing_elapsed * _typing_chars_per_sec)
		if show_cnt >= total:
			_dlg_rtl.visible_characters = -1
			_typing_active = false
		else:
			_dlg_rtl.visible_characters = show_cnt
	elif GameState.auto_advance and not _quiz_locked and not _backlog_overlay.visible:
		_auto_timer += delta
		if _auto_timer >= 2.2:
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


func _on_dialogue_tap() -> void:
	if _typing_active:
		_dlg_rtl.visible_characters = -1
		_typing_active = false
		return
	if _quiz_locked:
		return
	_advance_node()


func _prev_node() -> void:
	if _node_idx <= 0:
		return
	SoundManager.play_click()
	_node_idx -= 1
	_render_current_node()


func _advance_node() -> void:
	if _node_idx < _nodes.size() - 1:
		SoundManager.play_next()
		_node_idx += 1
		_render_current_node()
		return

	# End of sequence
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
	_set_yeje_mood(str(pick.get("mood", "happy")))
	_start_typing(str(pick.get("text", "파이팅! ♡")))


func _open_backlog() -> void:
	_backlog_rtl.text = "\n\n".join(_backlog) if not _backlog.is_empty() else "아직 대화 기록이 없어요."
	_backlog_overlay.visible = true


func _apply_layout(is_portrait: bool, vp: Vector2) -> void:
	_stage_split.vertical = is_portrait
	if is_portrait:
		_left_col.size_flags_stretch_ratio = 0.52
		_right_col.size_flags_stretch_ratio = 1.0
		_portrait_card.custom_minimum_size = Vector2(0, clampf(vp.y * 0.22, 145.0, 220.0))
		_dlg_rtl.add_theme_font_size_override("normal_font_size", 15)
	else:
		_left_col.size_flags_stretch_ratio = 0.68
		_right_col.size_flags_stretch_ratio = 1.32
		_portrait_card.custom_minimum_size = Vector2(240, 0)
		_dlg_rtl.add_theme_font_size_override("normal_font_size", 16)
