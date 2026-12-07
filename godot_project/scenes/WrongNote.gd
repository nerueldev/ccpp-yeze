extends Control

signal back_to_hub

const CHOICE_PREFIX := ["A", "B", "C", "D", "E", "F"]

var _scroll: ScrollContainer
var _content: VBoxContainer
var _count_lbl: Label
var _header_bubble: Label
var _header_img: TextureRect
var _list_grid: GridContainer
var _solved_this_visit: int = 0


func _ready() -> void:
	_build_ui()
	ResponsiveManager.layout_changed.connect(_apply_layout)
	GameState.state_changed.connect(_on_state_changed)
	_apply_layout(ResponsiveManager.is_portrait, ResponsiveManager.viewport_size)


func setup() -> void:
	_solved_this_visit = 0
	_rebuild()


# ------------------------------------------------------------------ UI build

func _build_ui() -> void:
	_scroll = ScrollContainer.new()
	_scroll.set_anchors_preset(Control.PRESET_FULL_RECT)
	_scroll.horizontal_scroll_mode = ScrollContainer.SCROLL_MODE_DISABLED
	add_child(_scroll)

	var margin := MarginContainer.new()
	margin.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	margin.add_theme_constant_override("margin_left", 16)
	margin.add_theme_constant_override("margin_right", 16)
	margin.add_theme_constant_override("margin_top", 14)
	margin.add_theme_constant_override("margin_bottom", 22)
	_scroll.add_child(margin)

	_content = VBoxContainer.new()
	_content.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	_content.add_theme_constant_override("separation", 14)
	margin.add_child(_content)

	# Header card
	var head := PanelContainer.new()
	head.add_theme_stylebox_override(
		"panel", UiKit.make_style(Color(0.09, 0.11, 0.22, 0.95), UiKit.COL_PINK.darkened(0.2), 16, 2, 14, 12)
	)
	_content.add_child(head)

	var hh := HBoxContainer.new()
	hh.add_theme_constant_override("separation", 12)
	head.add_child(hh)

	_header_img = TextureRect.new()
	_header_img.custom_minimum_size = Vector2(84, 96)
	_header_img.mouse_filter = Control.MOUSE_FILTER_IGNORE
	_header_img.expand_mode = TextureRect.EXPAND_IGNORE_SIZE
	_header_img.stretch_mode = TextureRect.STRETCH_KEEP_ASPECT_CENTERED
	_header_img.texture = DataLoader.get_yeje_texture("explain")
	hh.add_child(_header_img)

	var hv := VBoxContainer.new()
	hv.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	hv.add_theme_constant_override("separation", 6)
	hh.add_child(hv)

	var title_row := HBoxContainer.new()
	title_row.add_theme_constant_override("separation", 8)
	hv.add_child(title_row)
	var title := UiKit.make_section_label("◆ 예제쨩의 오답 노트", 19, Color.WHITE)
	title.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	title_row.add_child(title)
	_count_lbl = Label.new()
	_count_lbl.add_theme_font_override("font", UiKit.font_bold)
	_count_lbl.add_theme_font_size_override("font_size", 14)
	_count_lbl.add_theme_color_override("font_color", UiKit.COL_PINK)
	title_row.add_child(_count_lbl)

	_header_bubble = Label.new()
	_header_bubble.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
	_header_bubble.add_theme_font_size_override("font_size", 13)
	hv.add_child(_header_bubble)

	var btn_row := HFlowContainer.new()
	btn_row.add_theme_constant_override("h_separation", 8)
	btn_row.add_theme_constant_override("v_separation", 8)
	hv.add_child(btn_row)

	var b_refresh := Button.new()
	b_refresh.text = " 목록 새로고침"
	b_refresh.custom_minimum_size = Vector2(0, 42)
	b_refresh.pressed.connect(func():
		SoundManager.play_click()
		_rebuild()
	)
	btn_row.add_child(b_refresh)

	var b_hub := Button.new()
	b_hub.text = " 허브로"
	b_hub.custom_minimum_size = Vector2(0, 42)
	b_hub.pressed.connect(func():
		SoundManager.play_click()
		back_to_hub.emit()
	)
	btn_row.add_child(b_hub)

	_list_grid = GridContainer.new()
	_list_grid.columns = 1
	_list_grid.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	_list_grid.add_theme_constant_override("h_separation", 12)
	_list_grid.add_theme_constant_override("v_separation", 12)
	_content.add_child(_list_grid)


# ------------------------------------------------------------------ Build list

func _rebuild() -> void:
	for c in _list_grid.get_children():
		c.queue_free()
	_update_header()

	var ids: Array = GameState.wrong_ids.duplicate()
	if ids.is_empty():
		_list_grid.add_child(_make_empty_card())
		_scroll.scroll_vertical = 0
		return

	var n := 0
	for raw_id in ids:
		var qid: String = str(raw_id)
		n += 1
		var q := DataLoader.get_quiz_by_id(qid)
		if q.is_empty():
			_list_grid.add_child(_make_missing_card(qid))
		else:
			_list_grid.add_child(_make_quiz_card(n, qid, q))
	_scroll.scroll_vertical = 0


func _update_header() -> void:
	var cnt := GameState.wrong_ids.size()
	_count_lbl.text = "남은 오답 %d개" % cnt
	if cnt == 0:
		_header_img.texture = DataLoader.get_yeje_texture("happy")
		_header_bubble.text = "오답노트가 텅 비었어! 네루엘, 진짜 대단해 ♡"
	elif _solved_this_visit > 0:
		_header_img.texture = DataLoader.get_yeje_texture("happy")
		_header_bubble.text = "벌써 %d문제나 졸업시켰어! 남은 %d문제도 같이 정복하자 ♡" % [_solved_this_visit, cnt]
	else:
		_header_img.texture = DataLoader.get_yeje_texture("explain")
		_header_bubble.text = "틀렸던 문제를 바로 여기서 다시 풀 수 있어. 맞히면 오답노트에서 졸업하고 EXP와 호감도도 올라가! (틀려도 호감도는 안 깎여 ♡)"


func _make_empty_card() -> PanelContainer:
	var card := PanelContainer.new()
	card.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	card.add_theme_stylebox_override(
		"panel", UiKit.make_style(Color("#052e2b"), UiKit.COL_MINT, 18, 2, 20, 18)
	)
	var v := VBoxContainer.new()
	v.alignment = BoxContainer.ALIGNMENT_CENTER
	v.add_theme_constant_override("separation", 12)
	card.add_child(v)

	var img := TextureRect.new()
	img.custom_minimum_size = Vector2(0, 260)
	img.mouse_filter = Control.MOUSE_FILTER_IGNORE
	img.expand_mode = TextureRect.EXPAND_IGNORE_SIZE
	img.stretch_mode = TextureRect.STRETCH_KEEP_ASPECT_CENTERED
	img.texture = DataLoader.get_yeje_texture("happy")
	v.add_child(img)

	var t := UiKit.make_section_label("★ 오답 0개! 완벽 클리어!", 22, UiKit.COL_MINT)
	t.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	v.add_child(t)

	var msg := Label.new()
	msg.text = "틀린 문제가 하나도 없어! 이대로면 기말고사도 예외 없이 A+이야.\n새로운 단원이나 보스전에 도전해서 실력을 더 뽐내 볼까? ♡"
	msg.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
	msg.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	msg.add_theme_font_size_override("font_size", 15)
	v.add_child(msg)

	var b := Button.new()
	b.text = " 허브로 돌아가기"
	b.custom_minimum_size = Vector2(220, 46)
	b.size_flags_horizontal = Control.SIZE_SHRINK_CENTER
	UiKit.style_accent_button(b, Color("#0f766e"))
	b.pressed.connect(func():
		SoundManager.play_click()
		back_to_hub.emit()
	)
	v.add_child(b)
	UiKit.animate_pop(card)
	return card


func _make_missing_card(qid: String) -> PanelContainer:
	var card := PanelContainer.new()
	card.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	card.add_theme_stylebox_override("panel", UiKit.make_style(UiKit.COL_SURFACE, UiKit.COL_BORDER, 14, 1, 14, 12))
	var h := HBoxContainer.new()
	h.add_theme_constant_override("separation", 8)
	card.add_child(h)
	var lb := Label.new()
	lb.text = "문제 데이터를 찾을 수 없어요 (%s)" % qid
	lb.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
	lb.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	lb.add_theme_color_override("font_color", UiKit.COL_MUTED)
	h.add_child(lb)
	var b := Button.new()
	b.text = "목록에서 제거"
	b.custom_minimum_size = Vector2(0, 42)
	b.pressed.connect(func():
		SoundManager.play_click()
		GameState.wrong_ids.erase(qid)
		GameState.save_auto()
		GameState.state_changed.emit()
		_rebuild()
	)
	h.add_child(b)
	return card


func _make_quiz_card(n: int, qid: String, q: Dictionary) -> PanelContainer:
	var card := PanelContainer.new()
	card.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	card.add_theme_stylebox_override(
		"panel", UiKit.make_style(Color(0.09, 0.11, 0.22, 0.95), UiKit.COL_BORDER, 16, 1, 16, 14)
	)
	var v := VBoxContainer.new()
	v.add_theme_constant_override("separation", 10)
	card.add_child(v)

	var badges := HFlowContainer.new()
	badges.add_theme_constant_override("h_separation", 6)
	badges.add_theme_constant_override("v_separation", 6)
	v.add_child(badges)
	badges.add_child(UiKit.make_badge("오답 #%d" % n, Color("#4c0519"), Color("#fecdd3")))
	var src: String = str(q.get("source_label", ""))
	if src != "":
		badges.add_child(UiKit.make_badge(src, Color("#1e1b4b"), UiKit.COL_PURPLE_SOFT))
	var tag: String = str(q.get("tag", ""))
	if tag != "":
		badges.add_child(UiKit.make_badge(tag, Color("#1e293b"), UiKit.COL_SKY))

	v.add_child(UiKit.make_section_label(str(q.get("question", "")), 16, Color.WHITE))

	var code: String = str(q.get("code", ""))
	if code.strip_edges() != "":
		v.add_child(UiKit.make_code_view(code, 13))

	var choices_box := VBoxContainer.new()
	choices_box.add_theme_constant_override("separation", 8)
	v.add_child(choices_box)

	var feedback := PanelContainer.new()
	feedback.visible = false
	v.add_child(feedback)
	var fv := VBoxContainer.new()
	fv.add_theme_constant_override("separation", 8)
	feedback.add_child(fv)
	var f_title := UiKit.make_section_label("", 15, UiKit.COL_MINT)
	fv.add_child(f_title)
	var f_body := Label.new()
	f_body.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
	f_body.add_theme_font_size_override("font_size", 14)
	fv.add_child(f_body)
	var f_refresh := Button.new()
	f_refresh.text = " 목록 새로고침"
	f_refresh.visible = false
	f_refresh.custom_minimum_size = Vector2(0, 42)
	UiKit.style_accent_button(f_refresh, Color("#0f766e"))
	f_refresh.pressed.connect(func():
		SoundManager.play_click()
		_rebuild()
	)
	fv.add_child(f_refresh)

	var answer: int = int(q.get("answer_index", 0))
	var choices: Array = q.get("choices", [])
	var btns: Array[Button] = []
	for i in range(choices.size()):
		var b := Button.new()
		var prefix: String = CHOICE_PREFIX[i] if i < CHOICE_PREFIX.size() else str(i + 1)
		b.text = "%s.  %s" % [prefix, str(choices[i])]
		b.alignment = HORIZONTAL_ALIGNMENT_LEFT
		b.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
		b.custom_minimum_size = Vector2(0, 46)
		b.size_flags_horizontal = Control.SIZE_EXPAND_FILL
		b.add_theme_font_size_override("font_size", 14)
		UiKit.style_choice_button(b, "idle")
		choices_box.add_child(b)
		btns.append(b)

	for i in range(btns.size()):
		btns[i].pressed.connect(func():
			_on_answer(qid, q, i, answer, btns, card, feedback, f_title, f_body, f_refresh)
		)
	return card


func _on_answer(qid: String, q: Dictionary, chosen: int, answer: int, btns: Array[Button],
		card: PanelContainer, feedback: PanelContainer, f_title: Label, f_body: Label, f_refresh: Button) -> void:
	var expl: String = str(q.get("explanation", ""))
	if chosen == answer:
		for i in range(btns.size()):
			btns[i].disabled = true
			if i == answer:
				UiKit.style_choice_button(btns[i], "correct")
		_solved_this_visit += 1
		# Removes from wrong_ids and grants EXP/affection.
		GameState.record_quiz_answer(qid, chosen, true)
		SoundManager.play_good()
		var react: String = str(q.get("npc_correct", ""))
		f_title.text = "★ 정답! 오답노트 졸업 축하해 ♡"
		f_title.add_theme_color_override("font_color", UiKit.COL_MINT)
		f_body.text = ("예제쨩: \"%s\"\n\n" % react if react != "" else "예제쨩: \"역시 네루엘! 이제 이 문제는 완전히 네 거야 ♡\"\n\n") + ("[TIP] " + expl if expl != "" else "")
		feedback.add_theme_stylebox_override("panel", UiKit.make_style(Color("#052e2b"), UiKit.COL_MINT, 12, 2, 14, 12))
		f_refresh.visible = true
		card.add_theme_stylebox_override(
			"panel", UiKit.make_style(Color(0.04, 0.16, 0.14, 0.95), UiKit.COL_MINT, 16, 2, 16, 14)
		)
		feedback.visible = true
		UiKit.animate_pop(card)
		_update_header()
		UiKit.animate_pop(_header_img)
	else:
		var wb: Button = btns[chosen]
		wb.disabled = true
		UiKit.style_choice_button(wb, "wrong")
		GameState.record_quiz_answer(qid, chosen, false)
		SoundManager.play_bad()
		var react_w: String = str(q.get("npc_wrong", ""))
		f_title.text = "[X] 아직이야! 다른 보기를 골라 봐"
		f_title.add_theme_color_override("font_color", UiKit.COL_DANGER)
		f_body.text = "예제쨩: \"%s\"" % (react_w if react_w != "" else "괜찮아, 틀려도 호감도는 안 깎여! 코드를 한 줄씩 다시 따라가 보자 ♡")
		feedback.add_theme_stylebox_override("panel", UiKit.make_style(Color("#2a0a16"), UiKit.COL_DANGER, 12, 2, 14, 12))
		feedback.visible = true
		UiKit.animate_shake(_header_img)


func _on_state_changed() -> void:
	if _count_lbl != null:
		_count_lbl.text = "남은 오답 %d개" % GameState.wrong_ids.size()


# ------------------------------------------------------------------ Layout

func _apply_layout(is_portrait: bool, vp: Vector2) -> void:
	_list_grid.columns = 1 if (is_portrait or ResponsiveManager.is_compact or vp.x < 1100.0) else 2
	_header_img.custom_minimum_size = Vector2(64, 76) if is_portrait else Vector2(84, 96)
