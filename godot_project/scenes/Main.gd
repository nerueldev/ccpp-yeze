extends Control

const TitleScreenScript := preload("res://scenes/TitleScreen.gd")
const RouteHubScript := preload("res://scenes/RouteHub.gd")
const StoryVNScript := preload("res://scenes/StoryVN.gd")
const DatePracticeScript := preload("res://scenes/DatePractice.gd")
const BossBattleScript := preload("res://scenes/BossBattle.gd")
const CodeCodexScript := preload("res://scenes/CodeCodex.gd")
const WrongNoteScript := preload("res://scenes/WrongNote.gd")
const GalleryScript := preload("res://scenes/Gallery.gd")

var _bg_rect: TextureRect
var _bg_tint: ColorRect
var _root_vbox: VBoxContainer
var _hud_panel: PanelContainer
var _hud_hbox: HBoxContainer
var _hud_title_lbl: Label
var _hud_rank_lbl: Label
var _hud_aff_bar: ProgressBar
var _hud_aff_lbl: Label
var _btn_home: Button
var _btn_wrong: Button
var _btn_codex: Button
var _btn_save: Button
var _btn_sfx: Button
var _stage_holder: Control
var _current_screen: Control = null

var _save_overlay: ColorRect
var _save_slots_box: VBoxContainer
var _toast_panel: PanelContainer
var _toast_lbl: Label
var _toast_tween: Tween


func _ready() -> void:
	theme = UiKit.app_theme
	_build_shell()
	GameState.state_changed.connect(_refresh_hud)
	GameState.affection_changed.connect(_on_affection_changed)
	GameState.cg_unlocked.connect(_on_cg_unlocked)
	ResponsiveManager.layout_changed.connect(_on_layout_changed)
	_refresh_hud()
	_on_layout_changed(ResponsiveManager.is_portrait, ResponsiveManager.viewport_size)
	show_title()


func _build_shell() -> void:
	_bg_rect = TextureRect.new()
	_bg_rect.set_anchors_preset(Control.PRESET_FULL_RECT)
	_bg_rect.expand_mode = TextureRect.EXPAND_IGNORE_SIZE
	_bg_rect.stretch_mode = TextureRect.STRETCH_KEEP_ASPECT_COVERED
	_bg_rect.texture = DataLoader.get_texture_cached("res://assets/bg/bg_studio_night.jpg")
	add_child(_bg_rect)

	_bg_tint = ColorRect.new()
	_bg_tint.set_anchors_preset(Control.PRESET_FULL_RECT)
	_bg_tint.mouse_filter = Control.MOUSE_FILTER_IGNORE
	_bg_tint.color = Color(0.035, 0.03, 0.07, 0.38)
	add_child(_bg_tint)

	# Soft vignette so UI text always has contrast at the edges
	var vig := TextureRect.new()
	vig.set_anchors_preset(Control.PRESET_FULL_RECT)
	vig.mouse_filter = Control.MOUSE_FILTER_IGNORE
	vig.expand_mode = TextureRect.EXPAND_IGNORE_SIZE
	vig.stretch_mode = TextureRect.STRETCH_SCALE
	var g := Gradient.new()
	g.set_color(0, Color(0.03, 0.025, 0.06, 0.0))
	g.set_color(1, Color(0.03, 0.025, 0.06, 0.78))
	g.set_offset(0, 0.45)
	var gt := GradientTexture2D.new()
	gt.gradient = g
	gt.fill = GradientTexture2D.FILL_RADIAL
	gt.fill_from = Vector2(0.5, 0.45)
	gt.fill_to = Vector2(1.05, 1.05)
	gt.width = 256
	gt.height = 256
	vig.texture = gt
	add_child(vig)

	_root_vbox = VBoxContainer.new()
	_root_vbox.set_anchors_preset(Control.PRESET_FULL_RECT)
	_root_vbox.add_theme_constant_override("separation", 0)
	add_child(_root_vbox)

	# Top HUD
	_hud_panel = PanelContainer.new()
	var hud_sb := UiKit.raw_style(Color(0.035, 0.03, 0.07, 0.62), Color(0, 0, 0, 0), 0, 0, 14, 8)
	hud_sb.border_width_bottom = 1
	hud_sb.border_color = Color(1, 1, 1, 0.06)
	_hud_panel.add_theme_stylebox_override("panel", hud_sb)
	_root_vbox.add_child(_hud_panel)

	_hud_hbox = HBoxContainer.new()
	_hud_hbox.add_theme_constant_override("separation", 4)
	_hud_hbox.alignment = BoxContainer.ALIGNMENT_CENTER
	_hud_panel.add_child(_hud_hbox)

	_btn_home = Button.new()
	_btn_home.text = "‹  허브"
	_btn_home.custom_minimum_size = Vector2(0, 36)
	UiKit.style_text_button(_btn_home, 15, UiKit.COL_MUTED)
	_btn_home.pressed.connect(func():
		SoundManager.play_click()
		show_hub()
	)
	_hud_hbox.add_child(_btn_home)

	_hud_title_lbl = UiKit.make_section_label("C/C++ Yeze", 15, UiKit.COL_TEXT)
	_hud_title_lbl.autowrap_mode = TextServer.AUTOWRAP_OFF
	_hud_title_lbl.text_overrun_behavior = TextServer.OVERRUN_TRIM_ELLIPSIS
	_hud_title_lbl.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	_hud_hbox.add_child(_hud_title_lbl)

	# Affection pill
	var aff_box := HBoxContainer.new()
	aff_box.add_theme_constant_override("separation", 6)
	_hud_hbox.add_child(aff_box)

	_hud_aff_lbl = Label.new()
	_hud_aff_lbl.add_theme_font_override("font", UiKit.font_bold)
	_hud_aff_lbl.add_theme_font_size_override("font_size", 14)
	_hud_aff_lbl.add_theme_color_override("font_color", UiKit.COL_PINK)
	aff_box.add_child(_hud_aff_lbl)

	_hud_aff_bar = ProgressBar.new()
	_hud_aff_bar.min_value = 0
	_hud_aff_bar.max_value = 100
	_hud_aff_bar.show_percentage = false
	_hud_aff_bar.custom_minimum_size = Vector2(56, 4)
	_hud_aff_bar.add_theme_stylebox_override("fill", UiKit.raw_style(UiKit.COL_PINK, Color(0, 0, 0, 0), 99, 0, 0, 0))
	_hud_aff_bar.size_flags_vertical = Control.SIZE_SHRINK_CENTER
	aff_box.add_child(_hud_aff_bar)

	_hud_rank_lbl = Label.new()
	_hud_rank_lbl.add_theme_font_size_override("font_size", 12)
	_hud_rank_lbl.add_theme_color_override("font_color", UiKit.COL_DIM)
	_hud_hbox.add_child(_hud_rank_lbl)

	_btn_wrong = Button.new()
	_btn_wrong.custom_minimum_size = Vector2(0, 36)
	UiKit.style_text_button(_btn_wrong, 14, UiKit.COL_MUTED)
	_btn_wrong.pressed.connect(func():
		SoundManager.play_click()
		show_wrong_note()
	)
	_hud_hbox.add_child(_btn_wrong)

	_btn_codex = Button.new()
	_btn_codex.text = "도감"
	_btn_codex.custom_minimum_size = Vector2(0, 36)
	UiKit.style_text_button(_btn_codex, 14, UiKit.COL_MUTED)
	_btn_codex.pressed.connect(func():
		SoundManager.play_click()
		show_codex("cpp")
	)
	_hud_hbox.add_child(_btn_codex)

	_btn_save = Button.new()
	_btn_save.text = "저장"
	_btn_save.custom_minimum_size = Vector2(0, 36)
	UiKit.style_text_button(_btn_save, 14, UiKit.COL_MUTED)
	_btn_save.pressed.connect(func():
		SoundManager.play_click()
		open_save_modal()
	)
	_hud_hbox.add_child(_btn_save)

	_btn_sfx = Button.new()
	_btn_sfx.custom_minimum_size = Vector2(44, 36)
	UiKit.style_text_button(_btn_sfx, 14, UiKit.COL_MUTED)
	_btn_sfx.pressed.connect(func():
		GameState.toggle_sfx()
		SoundManager.play_click()
	)
	_hud_hbox.add_child(_btn_sfx)

	# Main stage container
	_stage_holder = Control.new()
	_stage_holder.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	_stage_holder.size_flags_vertical = Control.SIZE_EXPAND_FILL
	_stage_holder.clip_contents = true
	_root_vbox.add_child(_stage_holder)

	_build_save_modal()
	_build_toast()


func _build_save_modal() -> void:
	_save_overlay = ColorRect.new()
	_save_overlay.set_anchors_preset(Control.PRESET_FULL_RECT)
	_save_overlay.color = Color(0.02, 0.018, 0.045, 0.82)
	_save_overlay.visible = false
	add_child(_save_overlay)

	var center := CenterContainer.new()
	center.set_anchors_preset(Control.PRESET_FULL_RECT)
	_save_overlay.add_child(center)

	var card := PanelContainer.new()
	card.custom_minimum_size = Vector2(360, 0)
	card.add_theme_stylebox_override(
		"panel",
		UiKit.make_glass(0.96, 10, 24, 22)
	)
	center.add_child(card)

	var vb := VBoxContainer.new()
	vb.add_theme_constant_override("separation", 12)
	card.add_child(vb)

	var top := HBoxContainer.new()
	vb.add_child(top)
	var title := UiKit.make_section_label("세이브 · 로드", 20, UiKit.COL_TEXT)
	title.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	top.add_child(title)
	var btn_close := Button.new()
	btn_close.text = "닫기"
	UiKit.style_text_button(btn_close, 14)
	btn_close.pressed.connect(func():
		SoundManager.play_click()
		_save_overlay.visible = false
	)
	top.add_child(btn_close)

	var info := Label.new()
	info.text = "학습 진도와 오답노트는 자동 저장되며, 아래 3개 슬롯에 수동 백업/복원할 수 있어요."
	info.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
	info.add_theme_font_size_override("font_size", 13)
	info.add_theme_color_override("font_color", UiKit.COL_MUTED)
	vb.add_child(info)

	_save_slots_box = VBoxContainer.new()
	_save_slots_box.add_theme_constant_override("separation", 8)
	vb.add_child(_save_slots_box)

	var sep := HSeparator.new()
	vb.add_child(sep)

	var btn_reset := Button.new()
	btn_reset.text = "진도 초기화 (주의)"
	UiKit.style_text_button(btn_reset, 13, UiKit.COL_DANGER)
	btn_reset.alignment = HORIZONTAL_ALIGNMENT_LEFT
	btn_reset.pressed.connect(func():
		SoundManager.play_bad()
		GameState.reset_progress()
		_refresh_save_slots()
		show_toast("학습 진도를 초기화했습니다.")
	)
	vb.add_child(btn_reset)


func _refresh_save_slots() -> void:
	for c in _save_slots_box.get_children():
		c.queue_free()
	for slot in range(1, 4):
		var s := GameState.get_slot_summary(slot)
		var row := PanelContainer.new()
		row.add_theme_stylebox_override("panel", UiKit.raw_style(Color(1, 1, 1, 0.04), Color(0, 0, 0, 0), 6, 0, 14, 10))
		_save_slots_box.add_child(row)

		var hb := HBoxContainer.new()
		hb.add_theme_constant_override("separation", 8)
		row.add_child(hb)

		var desc := Label.new()
		desc.size_flags_horizontal = Control.SIZE_EXPAND_FILL
		desc.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
		desc.add_theme_font_size_override("font_size", 13)
		if bool(s.get("exists", false)):
			desc.text = "슬롯 %d · ♡%d%% · %d EXP · %d단원\n%s" % [
				slot, int(s.get("affection", 20)), int(s.get("exp", 0)),
				int(s.get("cleared", 0)), str(s.get("saved_at", ""))
			]
		else:
			desc.text = "슬롯 %d · 비어 있음" % slot
			desc.add_theme_color_override("font_color", UiKit.COL_MUTED)
		hb.add_child(desc)

		var b_save := Button.new()
		b_save.text = "저장"
		UiKit.style_accent_button(b_save, UiKit.COL_PURPLE)
		b_save.pressed.connect(func():
			SoundManager.play_good()
			GameState.save_slot(slot)
			_refresh_save_slots()
			show_toast("슬롯 %d에 저장 완료!" % slot)
		)
		hb.add_child(b_save)

		var b_load := Button.new()
		b_load.text = "불러오기"
		b_load.disabled = not bool(s.get("exists", false))
		b_load.pressed.connect(func():
			if GameState.load_slot(slot):
				SoundManager.play_good()
				_save_overlay.visible = false
				show_toast("슬롯 %d 데이터를 불러왔습니다!" % slot)
				show_hub()
		)
		hb.add_child(b_load)


func open_save_modal() -> void:
	_refresh_save_slots()
	_save_overlay.visible = true


func _build_toast() -> void:
	_toast_panel = PanelContainer.new()
	_toast_panel.visible = false
	_toast_panel.mouse_filter = Control.MOUSE_FILTER_IGNORE
	_toast_panel.add_theme_stylebox_override(
		"panel",
		UiKit.raw_style(Color(0.07, 0.06, 0.12, 0.94), Color(0, 0, 0, 0), 99, 0, 20, 10)
	)
	_toast_panel.set_anchors_preset(Control.PRESET_CENTER_TOP)
	_toast_panel.offset_top = 12
	_toast_panel.offset_left = -190
	_toast_panel.offset_right = 190
	add_child(_toast_panel)

	_toast_lbl = Label.new()
	_toast_lbl.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	_toast_lbl.add_theme_font_override("font", UiKit.font_bold)
	_toast_lbl.add_theme_font_size_override("font_size", 14)
	_toast_lbl.add_theme_color_override("font_color", UiKit.COL_PURPLE_SOFT)
	_toast_panel.add_child(_toast_lbl)


func show_toast(msg: String) -> void:
	_toast_lbl.text = msg
	_toast_panel.visible = true
	_toast_panel.modulate.a = 1.0
	if _toast_tween != null and _toast_tween.is_valid():
		_toast_tween.kill()
	_toast_tween = create_tween()
	_toast_tween.tween_interval(2.2)
	_toast_tween.tween_property(_toast_panel, "modulate:a", 0.0, 0.35)
	_toast_tween.tween_callback(func(): _toast_panel.visible = false)


func _on_affection_changed(new_val: int, delta: int) -> void:
	if delta > 0:
		show_toast("♡ 호감도 +%d (현재 %d%%)" % [delta, new_val])


func _on_cg_unlocked(route_id: String) -> void:
	var r := DataLoader.get_route(route_id)
	show_toast("★ 추억 CG 해금: %s!" % str(r.get("cg_title", route_id)))


func _refresh_hud() -> void:
	_hud_aff_lbl.text = "♡ %d%%" % GameState.affection
	_hud_aff_bar.value = GameState.affection
	_hud_rank_lbl.text = "%s (%d EXP)" % [GameState.get_rank_title(), GameState.exp]
	_btn_wrong.text = "오답노트 %d" % GameState.wrong_ids.size()
	_btn_sfx.text = "♪" if GameState.sfx_enabled else "♪̸"


func _on_layout_changed(is_portrait: bool, _sz: Vector2) -> void:
	_hud_rank_lbl.visible = not is_portrait and not ResponsiveManager.is_compact
	_hud_aff_bar.visible = not is_portrait
	_btn_codex.visible = not is_portrait
	_hud_title_lbl.add_theme_font_size_override("font_size", 13 if is_portrait else 15)


func set_background(bg_path: String) -> void:
	var tex := DataLoader.get_texture_cached(bg_path)
	if tex != null:
		_bg_rect.texture = tex


func _swap_screen(node: Control, hud_visible: bool, title_text: String, home_label: String = "‹  허브") -> void:
	if _current_screen != null and is_instance_valid(_current_screen):
		_current_screen.queue_free()
	_current_screen = node
	node.set_anchors_preset(Control.PRESET_FULL_RECT)
	_stage_holder.add_child(node)
	UiKit.fade_in(node, 0.22)
	_hud_panel.visible = hud_visible
	_hud_title_lbl.text = title_text
	_btn_home.text = home_label
	_btn_home.visible = hud_visible


func show_title() -> void:
	set_background("res://assets/bg/bg_studio_night.jpg")
	var scr: Control = TitleScreenScript.new()
	scr.start_game.connect(func(continue_mode: bool):
		if continue_mode and GameState.cleared_chapters.size() > 0:
			show_story(GameState.last_route_id, GameState.last_chapter_id, false)
		else:
			show_hub()
	)
	scr.open_gallery.connect(show_gallery)
	_swap_screen(scr, false, "C/C++ Yeze")


func show_hub() -> void:
	set_background("res://assets/bg/bg_studio_night.jpg")
	var scr: Control = RouteHubScript.new()
	scr.open_story.connect(func(rid: String, cid: String, opening: bool): show_story(rid, cid, opening))
	scr.open_date.connect(func(rid: String, cid: String, tab: String): show_date(rid, cid, tab))
	scr.open_boss.connect(func(kind: String): show_boss(kind))
	scr.open_codex.connect(func(): show_codex("cpp"))
	scr.open_wrong_note.connect(show_wrong_note)
	scr.open_gallery.connect(show_gallery)
	scr.open_save_modal.connect(open_save_modal)
	scr.back_to_title.connect(show_title)
	_swap_screen(scr, false, "C/C++ Yeze", "‹  타이틀")
	_set_home_action(func():
		SoundManager.play_click()
		show_title()
	)


func _set_home_action(cb: Callable) -> void:
	for conn in _btn_home.pressed.get_connections():
		_btn_home.pressed.disconnect(conn["callable"])
	_btn_home.pressed.connect(cb)


func _restore_home_to_hub() -> void:
	_set_home_action(func():
		SoundManager.play_click()
		show_hub()
	)


func show_story(route_id: String, chapter_id: String = "", play_opening: bool = false, play_ending_only: bool = false) -> void:
	var route := DataLoader.get_route(route_id)
	set_background(str(route.get("bg", "res://assets/bg/bg_studio_night.jpg")))
	var scr: Control = StoryVNScript.new()
	_swap_screen(scr, false, "%s — %s" % [str(route.get("code", "")), str(route.get("title", ""))])
	_restore_home_to_hub()
	scr.back_to_hub.connect(show_hub)
	scr.go_date_sim.connect(func(rid: String, cid: String): show_date(rid, cid, "sim"))
	scr.go_date_quiz.connect(func(rid: String, cid: String): show_date(rid, cid, "quiz"))
	scr.setup(route_id, chapter_id, play_opening, play_ending_only)


func show_date(route_id: String, chapter_id: String = "", initial_tab: String = "sim") -> void:
	var route := DataLoader.get_route(route_id)
	set_background(str(route.get("bg", "res://assets/bg/bg_studio_night.jpg")))
	var scr: Control = DatePracticeScript.new()
	_swap_screen(scr, true, "데이트 모드 · %s" % str(route.get("code", "")))
	_restore_home_to_hub()
	scr.back_to_hub.connect(show_hub)
	scr.go_story.connect(func(rid: String, cid: String): show_story(rid, cid, false))
	scr.setup(route_id, chapter_id, initial_tab)


func show_boss(kind: String) -> void:
	set_background("res://assets/bg/bg_studio_night.jpg")
	var scr: Control = BossBattleScript.new()
	var label := "%s (%d제)" % [DataLoader.boss_name(kind), DataLoader.get_boss_questions(kind).size()]
	_swap_screen(scr, true, label)
	_restore_home_to_hub()
	scr.back_to_hub.connect(show_hub)
	scr.open_wrong_note.connect(show_wrong_note)
	scr.setup(kind)


func show_codex(initial_lang: String = "cpp") -> void:
	set_background("res://assets/bg/bg_studio_night.jpg")
	var scr: Control = CodeCodexScript.new()
	_swap_screen(scr, true, "코드 도감 & 오픈북 (%d항목)" % (DataLoader.get_c_cards().size() + DataLoader.get_cpp_examples().size()))
	_restore_home_to_hub()
	scr.back_to_hub.connect(show_hub)
	scr.setup(initial_lang)


func show_wrong_note() -> void:
	set_background("res://assets/bg/bg_studio_night.jpg")
	var scr: Control = WrongNoteScript.new()
	_swap_screen(scr, true, "예제쨩의 오답 노트")
	_restore_home_to_hub()
	scr.back_to_hub.connect(show_hub)
	scr.setup()


func show_gallery() -> void:
	set_background("res://assets/bg/bg_campus_sunset.jpg")
	var scr: Control = GalleryScript.new()
	_swap_screen(scr, true, "추억 앨범 · CG & 엔딩 갤러리")
	_restore_home_to_hub()
	scr.back_to_hub.connect(show_hub)
	scr.replay_ending.connect(func(rid: String): show_story(rid, "", false, true))
	scr.setup()
