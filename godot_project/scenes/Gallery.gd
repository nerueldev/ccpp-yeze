extends Control

signal back_to_hub
signal replay_ending(route_id: String)

var _cg_grid: GridContainer
var _expr_grid: GridContainer
var _lightbox: ColorRect
var _lb_img: TextureRect
var _lb_title: Label
var _lb_sub: Label
var _preview_img: TextureRect
var _preview_quote: Label


func _ready() -> void:
	_build_ui()
	ResponsiveManager.layout_changed.connect(_apply_layout)
	_apply_layout(ResponsiveManager.is_portrait, ResponsiveManager.viewport_size)


func setup() -> void:
	_populate()


func _build_ui() -> void:
	var scroll := ScrollContainer.new()
	scroll.set_anchors_preset(Control.PRESET_FULL_RECT)
	scroll.horizontal_scroll_mode = ScrollContainer.SCROLL_MODE_DISABLED
	add_child(scroll)

	var margin := MarginContainer.new()
	margin.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	margin.add_theme_constant_override("margin_left", 16)
	margin.add_theme_constant_override("margin_right", 16)
	margin.add_theme_constant_override("margin_top", 14)
	margin.add_theme_constant_override("margin_bottom", 24)
	scroll.add_child(margin)

	var root := VBoxContainer.new()
	root.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	root.add_theme_constant_override("separation", 18)
	margin.add_child(root)

	# Section 1: Unlockable Memory CGs
	var h1 := HBoxContainer.new()
	root.add_child(h1)
	var t1 := UiKit.make_section_label("▣ 추억 앨범 — 해금 CG & 엔딩 다시보기", 20, Color.WHITE)
	t1.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	h1.add_child(t1)
	h1.add_child(UiKit.make_badge("해금 %d / 4" % GameState.unlocked_cgs.size(), Color("#500724"), UiKit.COL_PINK))

	_cg_grid = GridContainer.new()
	_cg_grid.columns = 2
	_cg_grid.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	_cg_grid.add_theme_constant_override("h_separation", 14)
	_cg_grid.add_theme_constant_override("v_separation", 14)
	root.add_child(_cg_grid)

	# Section 2: C++ Yeje-chan Expression Showcase
	root.add_child(UiKit.make_section_label("♡ C++ 예제쨩 표정 갤러리", 19, UiKit.COL_PURPLE_SOFT))

	var showcase := PanelContainer.new()
	showcase.add_theme_stylebox_override("panel", UiKit.make_style(Color(0.055, 0.05, 0.095, 0.94), UiKit.COL_PURPLE, 16, 2, 16, 14))
	root.add_child(showcase)

	var sv := VBoxContainer.new()
	sv.add_theme_constant_override("separation", 12)
	showcase.add_child(sv)

	var preview_row := HBoxContainer.new()
	preview_row.add_theme_constant_override("separation", 14)
	sv.add_child(preview_row)

	_preview_img = TextureRect.new()
	_preview_img.texture = DataLoader.get_yeje_texture("default")
	_preview_img.custom_minimum_size = Vector2(150, 150)
	_preview_img.expand_mode = TextureRect.EXPAND_IGNORE_SIZE
	_preview_img.stretch_mode = TextureRect.STRETCH_KEEP_ASPECT_CENTERED
	preview_row.add_child(_preview_img)

	_preview_quote = Label.new()
	_preview_quote.text = "표정 버튼을 누르면 C++ 예제쨩의 시그니처 표정과 대사를 감상할 수 있어요 ♡"
	_preview_quote.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
	_preview_quote.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	_preview_quote.size_flags_vertical = Control.SIZE_SHRINK_CENTER
	_preview_quote.add_theme_font_size_override("font_size", 15)
	preview_row.add_child(_preview_quote)

	_expr_grid = GridContainer.new()
	_expr_grid.columns = 4
	_expr_grid.add_theme_constant_override("h_separation", 8)
	_expr_grid.add_theme_constant_override("v_separation", 8)
	sv.add_child(_expr_grid)

	var moods := [
		["default", "● 기본 미소", "네루엘, 오늘도 나랑 밤샘 코딩 데이트 할 준비 됐지? ♡"],
		["explain", "◈ 원리 설명", "포인터도, 가상 함수도 결국 메모리 그림 한 장이면 끝이야!"],
		["happy", "★ 대성공 칭찬", "완벽해!! 이 기세면 기말고사 무조건 A+ 확정이야! ♡"],
		["error", "[!] 컴파일 에러", "으앗!! 세미콜론이나 & 빼먹으면 컴파일 에러 난다구…!!"]
	]
	for m in moods:
		var mb := Button.new()
		mb.text = m[1]
		mb.size_flags_horizontal = Control.SIZE_EXPAND_FILL
		mb.custom_minimum_size = Vector2(0, 42)
		var mood_id: String = m[0]
		var quote: String = m[2]
		mb.pressed.connect(func():
			SoundManager.play_pet()
			_preview_img.texture = DataLoader.get_yeje_texture(mood_id)
			_preview_quote.text = quote
			if mood_id == "error":
				UiKit.animate_shake(_preview_img)
			else:
				UiKit.animate_pop(_preview_img)
		)
		_expr_grid.add_child(mb)

	# Fullscreen CG Lightbox Modal
	_lightbox = ColorRect.new()
	_lightbox.set_anchors_preset(Control.PRESET_FULL_RECT)
	_lightbox.color = Color(0.02, 0.02, 0.06, 0.92)
	_lightbox.visible = false
	add_child(_lightbox)

	var lm := MarginContainer.new()
	lm.set_anchors_preset(Control.PRESET_FULL_RECT)
	lm.add_theme_constant_override("margin_left", 20)
	lm.add_theme_constant_override("margin_right", 20)
	lm.add_theme_constant_override("margin_top", 20)
	lm.add_theme_constant_override("margin_bottom", 20)
	_lightbox.add_child(lm)

	var lv := VBoxContainer.new()
	lv.add_theme_constant_override("separation", 10)
	lm.add_child(lv)

	var ltop := HBoxContainer.new()
	lv.add_child(ltop)
	_lb_title = UiKit.make_section_label("", 18, UiKit.COL_PINK)
	_lb_title.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	ltop.add_child(_lb_title)
	var b_close := Button.new()
	b_close.text = "닫기 ✕"
	b_close.custom_minimum_size = Vector2(78, 38)
	b_close.pressed.connect(func():
		SoundManager.play_click()
		_lightbox.visible = false
	)
	ltop.add_child(b_close)

	_lb_img = TextureRect.new()
	_lb_img.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	_lb_img.size_flags_vertical = Control.SIZE_EXPAND_FILL
	_lb_img.expand_mode = TextureRect.EXPAND_IGNORE_SIZE
	_lb_img.stretch_mode = TextureRect.STRETCH_KEEP_ASPECT_CENTERED
	lv.add_child(_lb_img)

	_lb_sub = Label.new()
	_lb_sub.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	_lb_sub.add_theme_color_override("font_color", UiKit.COL_MUTED)
	lv.add_child(_lb_sub)


func _populate() -> void:
	for c in _cg_grid.get_children():
		c.queue_free()

	for r in DataLoader.get_routes():
		var rid: String = str(r.get("id", ""))
		var unlocked := GameState.unlocked_cgs.has(rid)
		var accent := Color(str(r.get("accent", "#8b5cf6")))

		var card := PanelContainer.new()
		card.size_flags_horizontal = Control.SIZE_EXPAND_FILL
		card.add_theme_stylebox_override("panel", UiKit.make_style(Color(0.055, 0.05, 0.095, 0.94), accent if unlocked else UiKit.COL_BORDER, 16, 2 if unlocked else 1, 12, 12))
		_cg_grid.add_child(card)

		var vb := VBoxContainer.new()
		vb.add_theme_constant_override("separation", 8)
		card.add_child(vb)

		var img_wrap := PanelContainer.new()
		img_wrap.custom_minimum_size = Vector2(0, 170)
		img_wrap.clip_contents = true
		img_wrap.add_theme_stylebox_override("panel", UiKit.make_style(UiKit.COL_CODE_BG, UiKit.COL_BORDER, 10, 1, 0, 0))
		vb.add_child(img_wrap)

		var tex_rect := TextureRect.new()
		tex_rect.set_anchors_preset(Control.PRESET_FULL_RECT)
		tex_rect.texture = DataLoader.get_texture_cached(str(r.get("cg", "")))
		tex_rect.expand_mode = TextureRect.EXPAND_IGNORE_SIZE
		tex_rect.stretch_mode = TextureRect.STRETCH_KEEP_ASPECT_COVERED
		if not unlocked:
			tex_rect.modulate = Color(0.08, 0.09, 0.14, 0.45)
		img_wrap.add_child(tex_rect)

		if not unlocked:
			var lock_lbl := Label.new()
			lock_lbl.set_anchors_preset(Control.PRESET_CENTER)
			lock_lbl.text = "[잠금] %s 클리어 시 해금" % str(r.get("code", ""))
			lock_lbl.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
			lock_lbl.add_theme_font_override("font", UiKit.font_bold)
			lock_lbl.add_theme_color_override("font_color", UiKit.COL_PURPLE_SOFT)
			img_wrap.add_child(lock_lbl)

		var title := UiKit.make_section_label(str(r.get("cg_title", "")) if unlocked else "??? — 잠긴 추억", 15, Color.WHITE if unlocked else UiKit.COL_MUTED)
		vb.add_child(title)

		var btn_row := HBoxContainer.new()
		btn_row.add_theme_constant_override("separation", 8)
		vb.add_child(btn_row)

		var b_view := Button.new()
		b_view.text = "▶ 크게 보기" if unlocked else "미해금"
		b_view.disabled = not unlocked
		b_view.size_flags_horizontal = Control.SIZE_EXPAND_FILL
		b_view.custom_minimum_size = Vector2(0, 38)
		var cg_path: String = str(r.get("cg", ""))
		var cg_t: String = str(r.get("cg_title", ""))
		var tag_t: String = "%s — %s" % [str(r.get("code", "")), str(r.get("title", ""))]
		b_view.pressed.connect(func():
			SoundManager.play_click()
			_lb_img.texture = DataLoader.get_texture_cached(cg_path)
			_lb_title.text = cg_t
			_lb_sub.text = tag_t
			_lightbox.visible = true
		)
		btn_row.add_child(b_view)

		var b_end := Button.new()
		b_end.text = "▶ 엔딩 다시보기"
		b_end.disabled = not unlocked
		b_end.size_flags_horizontal = Control.SIZE_EXPAND_FILL
		b_end.custom_minimum_size = Vector2(0, 38)
		if unlocked:
			UiKit.style_accent_button(b_end, accent)
		b_end.pressed.connect(func():
			SoundManager.play_next()
			replay_ending.emit(rid)
		)
		btn_row.add_child(b_end)


func _apply_layout(is_portrait: bool, _vp: Vector2) -> void:
	_cg_grid.columns = 1 if is_portrait else 2
	_expr_grid.columns = 2 if is_portrait else 4
