extends Control

signal start_game(continue_mode: bool)
signal open_gallery

var _split_box: BoxContainer
var _hero_panel: PanelContainer
var _hero_img: TextureRect
var _info_box: VBoxContainer
var _title_lbl: Label
var _sub_lbl: Label


func _ready() -> void:
	_build_ui()
	ResponsiveManager.layout_changed.connect(_apply_layout)
	_apply_layout(ResponsiveManager.is_portrait, ResponsiveManager.viewport_size)


func _build_ui() -> void:
	var scroll := ScrollContainer.new()
	scroll.set_anchors_preset(Control.PRESET_FULL_RECT)
	scroll.horizontal_scroll_mode = ScrollContainer.SCROLL_MODE_DISABLED
	add_child(scroll)

	var margin := MarginContainer.new()
	margin.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	margin.size_flags_vertical = Control.SIZE_EXPAND_FILL
	margin.add_theme_constant_override("margin_left", 20)
	margin.add_theme_constant_override("margin_right", 20)
	margin.add_theme_constant_override("margin_top", 20)
	margin.add_theme_constant_override("margin_bottom", 20)
	scroll.add_child(margin)

	var center := CenterContainer.new()
	center.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	center.size_flags_vertical = Control.SIZE_EXPAND_FILL
	margin.add_child(center)

	var card := PanelContainer.new()
	card.custom_minimum_size = Vector2(320, 0)
	card.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	card.add_theme_stylebox_override(
		"panel",
		UiKit.make_style(Color(0.08, 0.10, 0.21, 0.94), UiKit.COL_PURPLE, 22, 2, 22, 22)
	)
	center.add_child(card)

	_split_box = BoxContainer.new()
	_split_box.add_theme_constant_override("separation", 22)
	card.add_child(_split_box)

	# Hero visual
	_hero_panel = PanelContainer.new()
	_hero_panel.add_theme_stylebox_override(
		"panel",
		UiKit.make_style(UiKit.COL_CODE_BG, UiKit.COL_PURPLE_SOFT.darkened(0.3), 16, 2, 0, 0)
	)
	_hero_panel.clip_contents = true
	_hero_panel.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	_hero_panel.size_flags_vertical = Control.SIZE_EXPAND_FILL
	_split_box.add_child(_hero_panel)

	_hero_img = TextureRect.new()
	_hero_img.texture = DataLoader.get_yeje_texture("hero")
	_hero_img.expand_mode = TextureRect.EXPAND_IGNORE_SIZE
	_hero_img.stretch_mode = TextureRect.STRETCH_KEEP_ASPECT_COVERED
	_hero_img.custom_minimum_size = Vector2(280, 260)
	_hero_panel.add_child(_hero_img)

	# Right / Bottom copy & CTA
	_info_box = VBoxContainer.new()
	_info_box.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	_info_box.size_flags_vertical = Control.SIZE_SHRINK_CENTER
	_info_box.add_theme_constant_override("separation", 12)
	_split_box.add_child(_info_box)

	var badges := HFlowContainer.new()
	badges.add_theme_constant_override("h_separation", 8)
	badges.add_theme_constant_override("v_separation", 6)
	badges.add_child(UiKit.make_badge("VISUAL NOVEL STUDY GAME", Color("#2e1065"), UiKit.COL_PURPLE_SOFT))
	badges.add_child(UiKit.make_badge("C + C++ 전범위", Color("#064e3b"), UiKit.COL_MINT))
	badges.add_child(UiKit.make_badge("모바일 가로/세로 지원", Color("#0c4a6e"), UiKit.COL_SKY))
	_info_box.add_child(badges)

	_title_lbl = UiKit.make_section_label("C/C++ Yeze ♡", 32, Color.WHITE)
	_title_lbl.autowrap_mode = TextServer.AUTOWRAP_OFF
	_info_box.add_child(_title_lbl)

	_sub_lbl = Label.new()
	_sub_lbl.text = "컴파일은 실패해도, 우리의 사랑은 예외 처리되지 않아. ♡"
	_sub_lbl.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
	_sub_lbl.add_theme_font_override("font", UiKit.font_bold)
	_sub_lbl.add_theme_font_size_override("font_size", 16)
	_sub_lbl.add_theme_color_override("font_color", UiKit.COL_PINK)
	_info_box.add_child(_sub_lbl)

	var desc := Label.new()
	desc.text = "C++ 예제쨩과 1:1 대화형 스토리 · 15종 라이브 시뮬레이터 · 51개 MSVC 검증 통코드 · C/C++ 기말 보스전(30제)까지 한 번에 끝내는 비주얼 노벨 학습 게임!"
	desc.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
	desc.add_theme_font_size_override("font_size", 14)
	desc.add_theme_color_override("font_color", UiKit.COL_MUTED)
	_info_box.add_child(desc)

	var stats := PanelContainer.new()
	stats.add_theme_stylebox_override("panel", UiKit.make_style(UiKit.COL_CODE_BG, UiKit.COL_BORDER, 12, 1, 14, 10))
	_info_box.add_child(stats)

	var st_lbl := Label.new()
	st_lbl.text = "현재 호감도 ♡ %d%%  ·  클리어 단원 %d / 15  ·  해금 CG %d / 4" % [
		GameState.affection, GameState.cleared_chapters.size(), GameState.unlocked_cgs.size()
	]
	st_lbl.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
	st_lbl.add_theme_font_size_override("font_size", 13)
	st_lbl.add_theme_color_override("font_color", UiKit.COL_MINT)
	stats.add_child(st_lbl)

	var btn_start := Button.new()
	btn_start.text = "▶ 루트 선택으로 들어가기 ♡"
	btn_start.custom_minimum_size = Vector2(0, 50)
	UiKit.style_accent_button(btn_start, UiKit.COL_PURPLE)
	btn_start.pressed.connect(func():
		SoundManager.play_good()
		start_game.emit(false)
	)
	_info_box.add_child(btn_start)

	var sub_row := HBoxContainer.new()
	sub_row.add_theme_constant_override("separation", 10)
	_info_box.add_child(sub_row)

	if GameState.cleared_chapters.size() > 0:
		var btn_cont := Button.new()
		btn_cont.text = "이어하기"
		btn_cont.size_flags_horizontal = Control.SIZE_EXPAND_FILL
		btn_cont.custom_minimum_size = Vector2(0, 44)
		UiKit.style_accent_button(btn_cont, Color("#059669"))
		btn_cont.pressed.connect(func():
			SoundManager.play_next()
			start_game.emit(true)
		)
		sub_row.add_child(btn_cont)

	var btn_gal := Button.new()
	btn_gal.text = "추억 앨범 (%d/4)" % GameState.unlocked_cgs.size()
	btn_gal.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	btn_gal.custom_minimum_size = Vector2(0, 44)
	btn_gal.pressed.connect(func():
		SoundManager.play_click()
		open_gallery.emit()
	)
	sub_row.add_child(btn_gal)


func _apply_layout(is_portrait: bool, vp: Vector2) -> void:
	_split_box.vertical = is_portrait
	if is_portrait:
		_hero_img.custom_minimum_size = Vector2(0, clampf(vp.y * 0.30, 190.0, 280.0))
		_title_lbl.add_theme_font_size_override("font_size", 24)
		_sub_lbl.add_theme_font_size_override("font_size", 14)
	else:
		_hero_img.custom_minimum_size = Vector2(clampf(vp.x * 0.34, 300.0, 460.0), clampf(vp.y * 0.56, 300.0, 440.0))
		_title_lbl.add_theme_font_size_override("font_size", 32)
		_sub_lbl.add_theme_font_size_override("font_size", 16)
