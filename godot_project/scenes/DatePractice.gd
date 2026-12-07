extends Control

signal back_to_hub
signal go_story(route_id: String, chapter_id: String)

const SimulatorPanelScript := preload("res://scenes/SimulatorPanel.gd")

var _route_id: String = ""
var _route_data: Dictionary = {}
var _chapters: Array = []
var _chap_idx: int = 0
var _active_tab: String = "sim"
var _wrong_only: bool = false

var _chap_strip: HBoxContainer
var _tab_sim_btn: Button
var _tab_quiz_btn: Button
var _main_split: BoxContainer
var _yeje_panel: PanelContainer
var _yeje_img: TextureRect
var _yeje_bubble: Label
var _scroll_inner: VBoxContainer
var _content_box: VBoxContainer
var _sim_panel: Control


func _ready() -> void:
	_build_ui()
	ResponsiveManager.layout_changed.connect(_apply_layout)
	_apply_layout(ResponsiveManager.is_portrait, ResponsiveManager.viewport_size)


func setup(route_id: String, chapter_id: String = "", initial_tab: String = "sim") -> void:
	_route_id = route_id
	_route_data = DataLoader.get_route(route_id)
	_chapters = _route_data.get("chapters", [])
	_active_tab = initial_tab if initial_tab in ["sim", "quiz"] else "sim"
	_chap_idx = 0
	if chapter_id != "":
		for i in range(_chapters.size()):
			if str(_chapters[i].get("id", "")) == chapter_id:
				_chap_idx = i
				break
	_rebuild_chapter_strip()
	_render_content()


func _build_ui() -> void:
	var root := VBoxContainer.new()
	root.set_anchors_preset(Control.PRESET_FULL_RECT)
	root.add_theme_constant_override("separation", 8)
	add_child(root)

	# Top chapter strip
	var strip_sc := ScrollContainer.new()
	strip_sc.vertical_scroll_mode = ScrollContainer.SCROLL_MODE_DISABLED
	strip_sc.custom_minimum_size = Vector2(0, 44)
	root.add_child(strip_sc)

	var sm := MarginContainer.new()
	sm.add_theme_constant_override("margin_left", 12)
	sm.add_theme_constant_override("margin_right", 12)
	sm.add_theme_constant_override("margin_top", 4)
	strip_sc.add_child(sm)

	_chap_strip = HBoxContainer.new()
	_chap_strip.add_theme_constant_override("separation", 6)
	sm.add_child(_chap_strip)

	# Tab switcher bar
	var tab_m := MarginContainer.new()
	tab_m.add_theme_constant_override("margin_left", 12)
	tab_m.add_theme_constant_override("margin_right", 12)
	root.add_child(tab_m)

	var tab_row := HBoxContainer.new()
	tab_row.add_theme_constant_override("separation", 8)
	tab_m.add_child(tab_row)

	_tab_sim_btn = Button.new()
	_tab_sim_btn.text = "라이브 시뮬레이터"
	_tab_sim_btn.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	_tab_sim_btn.custom_minimum_size = Vector2(0, 40)
	_tab_sim_btn.pressed.connect(func():
		SoundManager.play_click()
		_active_tab = "sim"
		_render_content()
	)
	tab_row.add_child(_tab_sim_btn)

	_tab_quiz_btn = Button.new()
	_tab_quiz_btn.text = "단원 연습 퀴즈"
	_tab_quiz_btn.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	_tab_quiz_btn.custom_minimum_size = Vector2(0, 40)
	_tab_quiz_btn.pressed.connect(func():
		SoundManager.play_click()
		_active_tab = "quiz"
		_render_content()
	)
	tab_row.add_child(_tab_quiz_btn)

	var b_story := Button.new()
	b_story.text = "스토리로  ›"
	b_story.custom_minimum_size = Vector2(96, 40)
	UiKit.style_text_button(b_story, 14, UiKit.COL_MUTED)
	b_story.pressed.connect(func():
		SoundManager.play_click()
		var cid := str(_chapters[_chap_idx].get("id", "")) if not _chapters.is_empty() else ""
		go_story.emit(_route_id, cid)
	)
	tab_row.add_child(b_story)

	# Main split: Yeje Dock + Scrollable Content
	var body_m := MarginContainer.new()
	body_m.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	body_m.size_flags_vertical = Control.SIZE_EXPAND_FILL
	body_m.add_theme_constant_override("margin_left", 12)
	body_m.add_theme_constant_override("margin_right", 12)
	body_m.add_theme_constant_override("margin_bottom", 12)
	root.add_child(body_m)

	_main_split = BoxContainer.new()
	_main_split.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	_main_split.size_flags_vertical = Control.SIZE_EXPAND_FILL
	_main_split.add_theme_constant_override("separation", 12)
	body_m.add_child(_main_split)

	# Yeje reaction dock
	_yeje_panel = PanelContainer.new()
	_yeje_panel.custom_minimum_size = Vector2(240, 0)
	_yeje_panel.size_flags_vertical = Control.SIZE_SHRINK_BEGIN
	_yeje_panel.add_theme_stylebox_override("panel", StyleBoxEmpty.new())
	_main_split.add_child(_yeje_panel)

	var yv := BoxContainer.new()
	yv.name = "YejeInner"
	yv.vertical = true
	yv.add_theme_constant_override("separation", 8)
	_yeje_panel.add_child(yv)

	_yeje_img = TextureRect.new()
	_yeje_img.texture = DataLoader.get_yeje_sprite("soft_smile")
	yv.add_child(UiKit.make_face_frame(_yeje_img, Vector2(132, 172)))

	var bpanel := PanelContainer.new()
	var bsb := UiKit.raw_style(Color(0.045, 0.04, 0.085, 0.9), Color(0, 0, 0, 0), 10, 0, 16, 14)
	bsb.border_width_top = 1
	bsb.border_color = Color(UiKit.COL_PURPLE_SOFT, 0.22)
	bpanel.add_theme_stylebox_override("panel", bsb)
	bpanel.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	yv.add_child(bpanel)
	var bwrap := VBoxContainer.new()
	bwrap.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	bwrap.add_theme_constant_override("separation", 6)
	bpanel.add_child(bwrap)
	var bname := UiKit.make_section_label("C++ 예제쨩", 13, UiKit.COL_PURPLE_SOFT)
	bwrap.add_child(bname)

	_yeje_bubble = Label.new()
	_yeje_bubble.text = "직접 버튼을 눌러보면서 원리를 눈으로 확인해 봐! 백 번 외우는 것보다 훨씬 기억에 잘 남아 ♡"
	_yeje_bubble.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
	_yeje_bubble.add_theme_font_size_override("font_size", 14)
	_yeje_bubble.add_theme_color_override("font_color", Color("#f1eefb"))
	bwrap.add_child(_yeje_bubble)

	# Right scrollable area
	var sc := ScrollContainer.new()
	sc.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	sc.size_flags_vertical = Control.SIZE_EXPAND_FILL
	sc.horizontal_scroll_mode = ScrollContainer.SCROLL_MODE_DISABLED
	_main_split.add_child(sc)

	_scroll_inner = VBoxContainer.new()
	_scroll_inner.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	_scroll_inner.add_theme_constant_override("separation", 12)
	sc.add_child(_scroll_inner)

	_content_box = VBoxContainer.new()
	_content_box.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	_content_box.add_theme_constant_override("separation", 12)
	_scroll_inner.add_child(_content_box)


func _set_yeje(mood: String, msg: String) -> void:
	var ex := DataLoader.resolve_expr({"mood": mood, "text": msg}) if not DataLoader.has_expression(mood) else mood
	_yeje_img.texture = DataLoader.get_yeje_sprite(ex)
	_yeje_bubble.text = UiKit.strip_bbcode(GameState.personalize(msg))
	UiKit.react_face(_yeje_img, ex)


func _rebuild_chapter_strip() -> void:
	for c in _chap_strip.get_children():
		c.queue_free()
	for i in range(_chapters.size()):
		var ch: Dictionary = _chapters[i]
		var b := Button.new()
		b.text = str(ch.get("short", ch.get("id", "")))
		b.custom_minimum_size = Vector2(0, 38)
		UiKit.style_tab(b, i == _chap_idx, 14)
		var idx := i
		b.pressed.connect(func():
			SoundManager.play_click()
			_chap_idx = idx
			_rebuild_chapter_strip()
			_render_content()
		)
		_chap_strip.add_child(b)


func _render_content() -> void:
	for c in _content_box.get_children():
		c.queue_free()
	if _chapters.is_empty():
		return

	UiKit.style_tab(_tab_sim_btn, _active_tab == "sim", 16)
	UiKit.style_tab(_tab_quiz_btn, _active_tab == "quiz", 16)

	var ch: Dictionary = _chapters[_chap_idx]
	_content_box.add_child(UiKit.make_section_label(str(ch.get("title", "")), 18, Color.WHITE))
	if str(ch.get("source", "")) != "":
		_content_box.add_child(UiKit.make_label(str(ch["source"]), 12, UiKit.COL_DIM))

	if _active_tab == "sim":
		var sims: Array = ch.get("simulators", [])
		if sims.is_empty():
			var lb := Label.new()
			lb.text = "이 단원은 퀴즈 탭에서 실전 문제를 풀어보세요!"
			_content_box.add_child(lb)
			return
		_sim_panel = SimulatorPanelScript.new()
		_sim_panel.size_flags_horizontal = Control.SIZE_EXPAND_FILL
		_sim_panel.npc_react.connect(_set_yeje)
		_content_box.add_child(_sim_panel)
		_sim_panel.load_simulator(str(sims[0].get("id", "")), sims[0])
		var sim_title := str(sims[0].get("title", ""))
		if str(sims[0].get("kind", "")) == "trace":
			_set_yeje("excited", "「%s」 같이 따라가 보자! 다음 ▶을 누를 때마다 변수 상자랑 출력이 어떻게 바뀌는지 봐 줘 ♡" % sim_title)
		else:
			_set_yeje("excited", "「%s」 버튼을 이것저것 눌러 보면서 결과가 어떻게 달라지는지 관찰해 봐 ♡" % sim_title)
	else:
		_render_quiz_list(ch)


func _render_quiz_list(ch: Dictionary) -> void:
	var quizzes: Array = ch.get("quizzes", [])
	var top := HBoxContainer.new()
	top.add_theme_constant_override("separation", 8)
	_content_box.add_child(top)

	var solved := 0
	for q in quizzes:
		var rec: Dictionary = GameState.answered_quizzes.get(str(q.get("id", "")), {})
		if bool(rec.get("correct", false)):
			solved += 1

	var stat := UiKit.make_section_label("단원 퀴즈 정답 %d / %d" % [solved, quizzes.size()], 15, UiKit.COL_MINT)
	stat.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	top.add_child(stat)

	var btn_filter := Button.new()
	btn_filter.text = "전체 문제 보기" if _wrong_only else "오답만 모아보기"
	btn_filter.custom_minimum_size = Vector2(0, 36)
	btn_filter.pressed.connect(func():
		SoundManager.play_click()
		_wrong_only = not _wrong_only
		_render_content()
	)
	top.add_child(btn_filter)

	_set_yeje("determined", "단원 퀴즈 %d문항이야! 틀려도 호감도는 안 깎이고 오답노트에 자동 저장되니 편하게 풀어 봐 ♡" % quizzes.size())

	var shown := 0
	for i in range(quizzes.size()):
		var q: Dictionary = quizzes[i]
		var qid: String = str(q.get("id", ""))
		var rec: Dictionary = GameState.answered_quizzes.get(qid, {})
		var has_ans := rec.has("chosen")
		var was_ok := bool(rec.get("correct", false))
		if _wrong_only and (not has_ans or was_ok):
			continue
		shown += 1

		var card := PanelContainer.new()
		card.add_theme_stylebox_override("panel", UiKit.make_style(Color(0.055, 0.05, 0.095, 0.94), UiKit.COL_MINT if was_ok else UiKit.COL_BORDER, 14, 1, 14, 12))
		_content_box.add_child(card)

		var vb := VBoxContainer.new()
		vb.add_theme_constant_override("separation", 8)
		card.add_child(vb)

		var q_lbl := UiKit.make_section_label("%d. %s" % [i + 1, UiKit.strip_bbcode(str(q.get("question", "")))], 15, Color.WHITE)
		vb.add_child(q_lbl)

		var code_s: String = str(q.get("code", ""))
		if code_s.strip_edges() != "":
			vb.add_child(UiKit.make_code_view(code_s, 13))

		var choices: Array = q.get("choices", [])
		var ans_idx: int = int(q.get("answer_index", 0))
		var ch_box := VBoxContainer.new()
		ch_box.add_theme_constant_override("separation", 6)
		vb.add_child(ch_box)

		var fb := RichTextLabel.new()
		fb.bbcode_enabled = true
		fb.fit_content = true
		fb.scroll_active = false
		fb.visible = has_ans
		fb.add_theme_font_size_override("normal_font_size", 13)

		var btns: Array[Button] = []
		for ci in range(choices.size()):
			var b := Button.new()
			b.text = "%d) %s" % [ci + 1, str(choices[ci])]
			b.alignment = HORIZONTAL_ALIGNMENT_LEFT
			b.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
			b.custom_minimum_size = Vector2(0, 42)
			if has_ans:
				if ci == ans_idx:
					UiKit.style_choice_button(b, "correct")
				elif ci == int(rec.get("chosen", -1)):
					UiKit.style_choice_button(b, "wrong")
			ch_box.add_child(b)
			btns.append(b)

			var chosen := ci
			b.pressed.connect(func():
				var ok := (chosen == ans_idx)
				GameState.record_quiz_answer(qid, chosen, ok)
				for k in range(btns.size()):
					if k == ans_idx:
						UiKit.style_choice_button(btns[k], "correct")
					elif k == chosen:
						UiKit.style_choice_button(btns[k], "wrong")
					else:
						UiKit.style_choice_button(btns[k], "idle")
				if ok:
					SoundManager.play_good()
					fb.text = UiKit.vn_format("[b][color=#34d399]✓ 정답![/color][/b] " + str(q.get("explanation", "")))
					_set_yeje(["excited", "proud", "laugh", "wink"][randi() % 4], str(q.get("npc_correct", "정답이야!! ♡")))
				else:
					SoundManager.play_bad()
					fb.text = UiKit.vn_format("[b][color=#fb7185]오답 (오답노트에 저장됨)[/color][/b]  " + str(q.get("explanation", "")))
					_set_yeje(["teary", "welling", "surprised", "pout"][randi() % 4], str(q.get("npc_wrong", "괜찮아, 해설 보고 한 번 더 잡자!")))
				fb.visible = true
			)

		if has_ans:
			fb.text = UiKit.vn_format(("[b][color=#34d399]✓ 정답![/color][/b] " if was_ok else "[b][color=#fb7185]오답 해설[/color][/b]  ") + str(q.get("explanation", "")))
		vb.add_child(fb)

	if shown == 0:
		var empty := Label.new()
		empty.text = "★ 이 단원에 다시 풀 오답이 하나도 없어요! 최고예요 ♡"
		empty.add_theme_color_override("font_color", UiKit.COL_MINT)
		_content_box.add_child(empty)


func _apply_layout(is_portrait: bool, _vp: Vector2) -> void:
	_main_split.vertical = is_portrait
	# Portrait: Yeje scrolls away with the content instead of pinning a third
	# of a phone screen. Landscape: she keeps her dock on the left.
	var want_parent: Node = _scroll_inner if is_portrait else _main_split
	if _yeje_panel.get_parent() != want_parent:
		_yeje_panel.reparent(want_parent, false)
	want_parent.move_child(_yeje_panel, 0)
	var inner: BoxContainer = _yeje_panel.get_node("YejeInner")
	inner.vertical = not is_portrait
	if is_portrait:
		_yeje_panel.custom_minimum_size = Vector2(0, 92)
		_yeje_panel.size_flags_vertical = Control.SIZE_SHRINK_BEGIN
		(_yeje_img.get_parent() as Control).custom_minimum_size = Vector2(66, 86)
	else:
		_yeje_panel.custom_minimum_size = Vector2(236, 0)
		_yeje_panel.size_flags_vertical = Control.SIZE_EXPAND_FILL
		(_yeje_img.get_parent() as Control).custom_minimum_size = Vector2(132, 172)
