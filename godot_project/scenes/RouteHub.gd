extends Control

signal open_story(route_id: String, chapter_id: String, play_opening: bool)
signal open_date(route_id: String, chapter_id: String, initial_tab: String)
signal open_boss(kind: String)
signal open_codex
signal open_wrong_note
signal open_gallery
signal open_save_modal
signal back_to_title

var _main_split: BoxContainer
var _yeje_panel: PanelContainer
var _yeje_img: TextureRect
var _yeje_bubble: Label
var _yeje_mood_lbl: Label
var _route_grid: GridContainer
var _pet_idx: int = 0
var _selected_route_id: String = ""
var _chapter_drawer: PanelContainer
var _chapter_list_box: VBoxContainer
var _drawer_title: Label


func _ready() -> void:
	_build_ui()
	ResponsiveManager.layout_changed.connect(_apply_layout)
	GameState.state_changed.connect(_rebuild_routes)
	_apply_layout(ResponsiveManager.is_portrait, ResponsiveManager.viewport_size)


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
	margin.add_theme_constant_override("margin_bottom", 22)
	scroll.add_child(margin)

	_main_split = HBoxContainer.new()
	_main_split.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	_main_split.add_theme_constant_override("separation", 16)
	margin.add_child(_main_split)

	# LEFT / TOP: Yeje-chan Companion Card + Special Modes
	var side_col := VBoxContainer.new()
	side_col.add_theme_constant_override("separation", 12)
	side_col.custom_minimum_size = Vector2(280, 0)
	_main_split.add_child(side_col)

	_yeje_panel = PanelContainer.new()
	_yeje_panel.add_theme_stylebox_override(
		"panel",
		UiKit.make_style(Color(0.09, 0.11, 0.22, 0.94), UiKit.COL_PURPLE, 18, 2, 14, 14)
	)
	side_col.add_child(_yeje_panel)

	var yv := VBoxContainer.new()
	yv.add_theme_constant_override("separation", 10)
	_yeje_panel.add_child(yv)

	var y_top := HBoxContainer.new()
	yv.add_child(y_top)
	var y_name := UiKit.make_section_label("C++ 예제쨩 ♡", 17, UiKit.COL_PURPLE_SOFT)
	y_name.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	y_top.add_child(y_name)
	_yeje_mood_lbl = Label.new()
	_yeje_mood_lbl.text = "클릭해서 응원받기"
	_yeje_mood_lbl.add_theme_font_size_override("font_size", 11)
	_yeje_mood_lbl.add_theme_color_override("font_color", UiKit.COL_PINK)
	y_top.add_child(_yeje_mood_lbl)

	var img_btn := Button.new()
	img_btn.flat = true
	img_btn.custom_minimum_size = Vector2(0, 210)
	img_btn.mouse_default_cursor_shape = Control.CURSOR_POINTING_HAND
	img_btn.pressed.connect(_on_pet_yeje)
	yv.add_child(img_btn)

	_yeje_img = TextureRect.new()
	_yeje_img.set_anchors_preset(Control.PRESET_FULL_RECT)
	_yeje_img.texture = DataLoader.get_yeje_texture("default")
	_yeje_img.expand_mode = TextureRect.EXPAND_IGNORE_SIZE
	_yeje_img.stretch_mode = TextureRect.STRETCH_KEEP_ASPECT_CENTERED
	img_btn.add_child(_yeje_img)

	var bubble_box := PanelContainer.new()
	bubble_box.add_theme_stylebox_override("panel", UiKit.make_style(UiKit.COL_CODE_BG, UiKit.COL_BORDER, 12, 1, 12, 10))
	yv.add_child(bubble_box)

	_yeje_bubble = Label.new()
	_yeje_bubble.text = "네루엘! 오늘 공부할 루트를 골라봐. C부터 차근차근 가도 좋고, C++ 기말부터 달려도 좋아 ♡"
	_yeje_bubble.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
	_yeje_bubble.add_theme_font_size_override("font_size", 13)
	bubble_box.add_child(_yeje_bubble)

	# Special Modes Deck
	var deck := PanelContainer.new()
	deck.add_theme_stylebox_override("panel", UiKit.make_style(Color(0.09, 0.11, 0.22, 0.92), UiKit.COL_BORDER, 16, 1, 14, 14))
	side_col.add_child(deck)

	var dv := VBoxContainer.new()
	dv.add_theme_constant_override("separation", 8)
	deck.add_child(dv)
	dv.add_child(UiKit.make_section_label("특별 모드 & 유틸리티", 15, UiKit.COL_GOLD))

	var b_cboss := Button.new()
	b_cboss.text = "👑 C 기말 보스전 (15제 · 최고 %d/15)" % int(GameState.boss_best.get("c_boss", 0))
	b_cboss.custom_minimum_size = Vector2(0, 42)
	UiKit.style_accent_button(b_cboss, Color("#0f766e"))
	b_cboss.pressed.connect(func():
		SoundManager.play_click()
		open_boss.emit("c_boss")
	)
	dv.add_child(b_cboss)

	var b_cppboss := Button.new()
	b_cppboss.text = "👑 C++ 기말 보스전 (15제 · 최고 %d/15)" % int(GameState.boss_best.get("cpp_boss", 0))
	b_cppboss.custom_minimum_size = Vector2(0, 42)
	UiKit.style_accent_button(b_cppboss, Color("#be185d"))
	b_cppboss.pressed.connect(func():
		SoundManager.play_click()
		open_boss.emit("cpp_boss")
	)
	dv.add_child(b_cppboss)

	var util_grid := GridContainer.new()
	util_grid.columns = 2
	util_grid.add_theme_constant_override("h_separation", 8)
	util_grid.add_theme_constant_override("v_separation", 8)
	dv.add_child(util_grid)

	var b_codex := Button.new()
	b_codex.text = "📚 코드 도감"
	b_codex.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	b_codex.custom_minimum_size = Vector2(0, 40)
	b_codex.pressed.connect(func():
		SoundManager.play_click()
		open_codex.emit()
	)
	util_grid.add_child(b_codex)

	var b_wrong := Button.new()
	b_wrong.text = "📝 오답노트 (%d)" % GameState.wrong_ids.size()
	b_wrong.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	b_wrong.custom_minimum_size = Vector2(0, 40)
	b_wrong.pressed.connect(func():
		SoundManager.play_click()
		open_wrong_note.emit()
	)
	util_grid.add_child(b_wrong)

	var b_gal := Button.new()
	b_gal.text = "🖼️ 추억 앨범 (%d/4)" % GameState.unlocked_cgs.size()
	b_gal.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	b_gal.custom_minimum_size = Vector2(0, 40)
	b_gal.pressed.connect(func():
		SoundManager.play_click()
		open_gallery.emit()
	)
	util_grid.add_child(b_gal)

	var b_save := Button.new()
	b_save.text = "💾 세이브·로드"
	b_save.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	b_save.custom_minimum_size = Vector2(0, 40)
	b_save.pressed.connect(func():
		SoundManager.play_click()
		open_save_modal.emit()
	)
	util_grid.add_child(b_save)

	# RIGHT / BOTTOM: 4 Routes + Chapter Selector
	var right_col := VBoxContainer.new()
	right_col.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	right_col.add_theme_constant_override("separation", 14)
	_main_split.add_child(right_col)

	var header := HBoxContainer.new()
	right_col.add_child(header)
	var h_lbl := UiKit.make_section_label("SELECT YOUR ROUTE — 학습 루트 선택", 20, Color.WHITE)
	h_lbl.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	header.add_child(h_lbl)
	header.add_child(UiKit.make_badge("총 15단원 · 15시뮬레이터 · 97퀴즈", Color("#1e1b4b"), UiKit.COL_PURPLE_SOFT))

	_route_grid = GridContainer.new()
	_route_grid.columns = 2
	_route_grid.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	_route_grid.add_theme_constant_override("h_separation", 12)
	_route_grid.add_theme_constant_override("v_separation", 12)
	right_col.add_child(_route_grid)

	# Chapter drawer for selected route
	_chapter_drawer = PanelContainer.new()
	_chapter_drawer.visible = false
	_chapter_drawer.add_theme_stylebox_override(
		"panel",
		UiKit.make_style(Color(0.08, 0.10, 0.21, 0.96), UiKit.COL_PURPLE, 16, 2, 16, 14)
	)
	right_col.add_child(_chapter_drawer)

	var ch_v := VBoxContainer.new()
	ch_v.add_theme_constant_override("separation", 10)
	_chapter_drawer.add_child(ch_v)

	var dr_top := HBoxContainer.new()
	ch_v.add_child(dr_top)
	_drawer_title = UiKit.make_section_label("단원 선택", 17, UiKit.COL_PURPLE_SOFT)
	_drawer_title.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	dr_top.add_child(_drawer_title)
	var btn_hide := Button.new()
	btn_hide.text = "접기"
	btn_hide.pressed.connect(func():
		SoundManager.play_click()
		_chapter_drawer.visible = false
	)
	dr_top.add_child(btn_hide)

	_chapter_list_box = VBoxContainer.new()
	_chapter_list_box.add_theme_constant_override("separation", 8)
	ch_v.add_child(_chapter_list_box)

	# Openbook links bar
	var book_panel := PanelContainer.new()
	book_panel.add_theme_stylebox_override("panel", UiKit.make_style(Color(0.08, 0.10, 0.20, 0.88), UiKit.COL_BORDER, 14, 1, 14, 12))
	right_col.add_child(book_panel)

	var bv := VBoxContainer.new()
	bv.add_theme_constant_override("separation", 8)
	book_panel.add_child(bv)
	bv.add_child(UiKit.make_section_label("📖 오픈북 HTML 원본 바로가기", 15, UiKit.COL_MINT))

	var bflow := HFlowContainer.new()
	bflow.add_theme_constant_override("h_separation", 8)
	bflow.add_theme_constant_override("v_separation", 8)
	bv.add_child(bflow)
	for ob in DataLoader.get_openbooks():
		var ob_btn := Button.new()
		ob_btn.text = str(ob.get("title", "오픈북")) + " ↗"
		ob_btn.custom_minimum_size = Vector2(0, 38)
		var url: String = str(ob.get("url", ""))
		ob_btn.pressed.connect(func():
			SoundManager.play_click()
			UiKit.open_relative_url(url)
		)
		bflow.add_child(ob_btn)

	_rebuild_routes()


func _rebuild_routes() -> void:
	if _route_grid == null:
		return
	for c in _route_grid.get_children():
		c.queue_free()

	for r in DataLoader.get_routes():
		var rid: String = str(r.get("id", ""))
		var accent := Color(str(r.get("accent", "#8b5cf6")))
		var prog := GameState.get_route_progress(rid)
		var cleared := GameState.cleared_routes.has(rid)

		var card := PanelContainer.new()
		card.size_flags_horizontal = Control.SIZE_EXPAND_FILL
		card.add_theme_stylebox_override(
			"panel",
			UiKit.make_style(Color(0.10, 0.12, 0.24, 0.95), accent.darkened(0.15), 16, 2, 16, 14)
		)
		_route_grid.add_child(card)

		var vb := VBoxContainer.new()
		vb.add_theme_constant_override("separation", 8)
		card.add_child(vb)

		var top_row := HBoxContainer.new()
		vb.add_child(top_row)
		top_row.add_child(UiKit.make_badge(str(r.get("code", "")), accent.darkened(0.65), accent.lightened(0.25)))
		var sp := Control.new()
		sp.size_flags_horizontal = Control.SIZE_EXPAND_FILL
		top_row.add_child(sp)
		var status_txt := "★ CLEAR" if cleared else "%d / %d 단원" % [int(prog["done"]), int(prog["total"])]
		top_row.add_child(UiKit.make_badge(status_txt, Color("#064e3b") if cleared else Color("#1e293b"), UiKit.COL_MINT if cleared else UiKit.COL_MUTED))

		var title := UiKit.make_section_label(str(r.get("title", "")), 20, Color.WHITE)
		vb.add_child(title)

		var tag := Label.new()
		tag.text = str(r.get("tagline", ""))
		tag.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
		tag.add_theme_font_size_override("font_size", 13)
		tag.add_theme_color_override("font_color", UiKit.COL_MUTED)
		vb.add_child(tag)

		var meta_lbl := Label.new()
		meta_lbl.text = "스토리 %d단원 · 시뮬레이터 %d종 · 퀴즈 %d문항" % [
			int(r.get("chapter_count", 0)), int(r.get("sim_count", 0)), int(r.get("quiz_count", 0))
		]
		meta_lbl.add_theme_font_size_override("font_size", 12)
		meta_lbl.add_theme_color_override("font_color", accent.lightened(0.25))
		vb.add_child(meta_lbl)

		var pbar := ProgressBar.new()
		pbar.min_value = 0
		pbar.max_value = maxi(1, int(prog["total"]))
		pbar.value = int(prog["done"])
		pbar.show_percentage = false
		pbar.custom_minimum_size = Vector2(0, 8)
		pbar.add_theme_stylebox_override("fill", UiKit.make_style(accent, Color(0, 0, 0, 0), 99, 0, 0, 0))
		vb.add_child(pbar)

		var btn_row := HBoxContainer.new()
		btn_row.add_theme_constant_override("separation", 8)
		vb.add_child(btn_row)

		var b_story := Button.new()
		b_story.text = "▶ 스토리"
		b_story.size_flags_horizontal = Control.SIZE_EXPAND_FILL
		b_story.custom_minimum_size = Vector2(0, 42)
		UiKit.style_accent_button(b_story, accent)
		b_story.pressed.connect(func():
			SoundManager.play_next()
			open_story.emit(rid, "", true)
		)
		btn_row.add_child(b_story)

		var b_date := Button.new()
		b_date.text = "🔬 실습·퀴즈"
		b_date.size_flags_horizontal = Control.SIZE_EXPAND_FILL
		b_date.custom_minimum_size = Vector2(0, 42)
		b_date.pressed.connect(func():
			SoundManager.play_click()
			open_date.emit(rid, "", "sim")
		)
		btn_row.add_child(b_date)

		var b_list := Button.new()
		b_list.text = "목록"
		b_list.custom_minimum_size = Vector2(60, 42)
		b_list.pressed.connect(func():
			SoundManager.play_click()
			_show_chapter_drawer(rid)
		)
		btn_row.add_child(b_list)


func _show_chapter_drawer(route_id: String) -> void:
	_selected_route_id = route_id
	var route := DataLoader.get_route(route_id)
	_drawer_title.text = "%s — %s 단원 목록" % [str(route.get("code", "")), str(route.get("title", ""))]
	for c in _chapter_list_box.get_children():
		c.queue_free()

	for ch in route.get("chapters", []):
		var cid: String = str(ch.get("id", ""))
		var done := GameState.cleared_chapters.has(cid)
		var row := PanelContainer.new()
		row.add_theme_stylebox_override("panel", UiKit.make_style(UiKit.COL_SURFACE_ALT, UiKit.COL_MINT if done else UiKit.COL_BORDER, 10, 1, 12, 9))
		_chapter_list_box.add_child(row)

		var hb := HBoxContainer.new()
		hb.add_theme_constant_override("separation", 8)
		row.add_child(hb)

		var info := VBoxContainer.new()
		info.size_flags_horizontal = Control.SIZE_EXPAND_FILL
		hb.add_child(info)

		var t := Label.new()
		t.text = ("✅ " if done else "○ ") + str(ch.get("title", ""))
		t.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
		t.add_theme_font_override("font", UiKit.font_bold)
		t.add_theme_font_size_override("font_size", 14)
		info.add_child(t)

		var sub := Label.new()
		sub.text = str(ch.get("subtitle", ""))
		sub.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
		sub.add_theme_font_size_override("font_size", 12)
		sub.add_theme_color_override("font_color", UiKit.COL_MUTED)
		info.add_child(sub)

		var bs := Button.new()
		bs.text = "스토리"
		bs.custom_minimum_size = Vector2(68, 38)
		UiKit.style_accent_button(bs, UiKit.COL_PURPLE)
		bs.pressed.connect(func():
			SoundManager.play_next()
			open_story.emit(route_id, cid, false)
		)
		hb.add_child(bs)

		var bd := Button.new()
		bd.text = "실습"
		bd.custom_minimum_size = Vector2(58, 38)
		bd.pressed.connect(func():
			SoundManager.play_click()
			open_date.emit(route_id, cid, "sim")
		)
		hb.add_child(bd)

	_chapter_drawer.visible = true


func _on_pet_yeje() -> void:
	var lines := DataLoader.get_pet_lines()
	if lines.is_empty():
		return
	var line: Dictionary = lines[_pet_idx % lines.size()]
	_pet_idx += 1
	var mood: String = str(line.get("mood", "happy"))
	_yeje_img.texture = DataLoader.get_yeje_texture(mood)
	_yeje_bubble.text = str(line.get("text", ""))
	SoundManager.play_pet()
	if mood == "error":
		UiKit.animate_shake(_yeje_img)
	else:
		UiKit.animate_pop(_yeje_img)
	if GameState.affection < 100 and (_pet_idx % 2 == 1):
		GameState.add_reward(2, 1)


func _apply_layout(is_portrait: bool, _vp: Vector2) -> void:
	_main_split.vertical = is_portrait
	_route_grid.columns = 1 if (is_portrait or ResponsiveManager.is_compact) else 2
	_yeje_img.get_parent().custom_minimum_size = Vector2(0, 170 if is_portrait else 220)
