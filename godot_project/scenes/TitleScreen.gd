extends Control
## Title: full-bleed key visual + classic VN text menu.

signal start_game(continue_mode: bool)
signal open_gallery

var _hero: TextureRect
var _fade: TextureRect
var _content: VBoxContainer
var _menu: VBoxContainer
var _title_a: Label
var _title_b: Label
var _tagline: Label
var _stats: Label


func _ready() -> void:
	_build_ui()
	resized.connect(_layout)
	call_deferred("_layout")
	_intro()


func _build_ui() -> void:
	_hero = TextureRect.new()
	_hero.texture = DataLoader.get_yeje_texture("hero")
	_hero.expand_mode = TextureRect.EXPAND_IGNORE_SIZE
	_hero.stretch_mode = TextureRect.STRETCH_KEEP_ASPECT_COVERED
	_hero.mouse_filter = Control.MOUSE_FILTER_IGNORE
	add_child(_hero)

	_fade = TextureRect.new()
	_fade.expand_mode = TextureRect.EXPAND_IGNORE_SIZE
	_fade.stretch_mode = TextureRect.STRETCH_SCALE
	_fade.mouse_filter = Control.MOUSE_FILTER_IGNORE
	add_child(_fade)

	_content = VBoxContainer.new()
	_content.add_theme_constant_override("separation", 0)
	add_child(_content)

	_content.add_child(UiKit.make_caps_label("VISUAL NOVEL  ×  C / C++ STUDY", 12, UiKit.COL_PURPLE))
	_content.add_child(_spacer(14))

	_title_a = Label.new()
	_title_a.text = "C/C++"
	_title_a.add_theme_font_override("font", UiKit.font_display)
	_title_a.add_theme_color_override("font_color", Color.WHITE)
	_content.add_child(_title_a)

	var row := HBoxContainer.new()
	row.add_theme_constant_override("separation", 12)
	_content.add_child(row)
	_title_b = Label.new()
	_title_b.text = "Yeze"
	_title_b.add_theme_font_override("font", UiKit.font_display)
	_title_b.add_theme_color_override("font_color", Color.WHITE)
	row.add_child(_title_b)
	var heart := Label.new()
	heart.text = "♡"
	heart.add_theme_font_override("font", UiKit.font_bold)
	heart.add_theme_font_size_override("font_size", 40)
	heart.add_theme_color_override("font_color", UiKit.COL_PINK)
	heart.size_flags_vertical = Control.SIZE_SHRINK_CENTER
	row.add_child(heart)

	_content.add_child(_spacer(14))
	_tagline = Label.new()
	_tagline.text = "컴파일은 실패해도,\n우리의 사랑은 예외 처리되지 않아."
	_tagline.add_theme_font_size_override("font_size", 17)
	_tagline.add_theme_color_override("font_color", Color("#cfc9e6"))
	_tagline.add_theme_constant_override("line_spacing", 6)
	_content.add_child(_tagline)

	_content.add_child(_spacer(40))

	_menu = VBoxContainer.new()
	_menu.add_theme_constant_override("separation", 4)
	_content.add_child(_menu)

	var has_progress := GameState.cleared_chapters.size() > 0
	if has_progress:
		_menu.add_child(_menu_item("이어하기", "%s부터" % _last_label(), func():
			SoundManager.play_next()
			start_game.emit(true)
		, true))
	_menu.add_child(_menu_item("시작하기" if not has_progress else "루트 선택", "C · C++ 중간/기말 4루트", func():
		SoundManager.play_good()
		if GameState.player_name.strip_edges() == "":
			_open_name_prompt(true)
		else:
			start_game.emit(false)
	, not has_progress))
	_menu.add_child(_menu_item("추억 앨범", "CG %d / 4" % GameState.unlocked_cgs.size(), func():
		SoundManager.play_click()
		open_gallery.emit()
	, false))
	if GameState.player_name.strip_edges() != "":
		_menu.add_child(_menu_item("이름 바꾸기", GameState.player_name, func():
			SoundManager.play_click()
			_open_name_prompt(false)
		, false))

	_stats = Label.new()
	var total_ch := 0
	for r in DataLoader.get_routes():
		total_ch += int(r.get("chapter_count", 0))
	_stats.text = "♡ %d    ·    단원 %d / %d    ·    오답노트 %d" % [
		GameState.affection, GameState.cleared_chapters.size(), total_ch, GameState.wrong_ids.size()
	]
	_stats.add_theme_font_size_override("font_size", 12)
	_stats.add_theme_color_override("font_color", UiKit.COL_DIM)
	add_child(_stats)


func _last_label() -> String:
	var ch := DataLoader.get_chapter(GameState.last_route_id, GameState.last_chapter_id)
	return str(ch.get("short", "지난 단원"))


func _spacer(h: int) -> Control:
	var c := Control.new()
	c.custom_minimum_size = Vector2(0, h)
	return c


# One menu line: accent rail + label + muted hint. Rail lights on hover.
func _menu_item(label: String, hint: String, cb: Callable, primary: bool) -> Control:
	var hb := HBoxContainer.new()
	hb.add_theme_constant_override("separation", 14)

	var rail := Panel.new()
	rail.custom_minimum_size = Vector2(3, 24)
	rail.size_flags_vertical = Control.SIZE_SHRINK_CENTER
	rail.add_theme_stylebox_override("panel", UiKit.raw_style(UiKit.COL_PURPLE_SOFT, Color(0, 0, 0, 0), 2, 0, 0, 0))
	rail.modulate.a = 1.0 if primary else 0.0
	hb.add_child(rail)

	var b := Button.new()
	b.text = label
	b.focus_mode = Control.FOCUS_ALL
	UiKit.style_text_button(b, 24, Color.WHITE if primary else Color("#d8d3ec"), UiKit.COL_PURPLE_SOFT)
	b.add_theme_font_override("font", UiKit.font_bold)
	b.pressed.connect(cb)
	hb.add_child(b)

	var h := Label.new()
	h.text = hint
	h.add_theme_font_size_override("font_size", 13)
	h.add_theme_color_override("font_color", UiKit.COL_DIM)
	h.size_flags_vertical = Control.SIZE_SHRINK_CENTER
	hb.add_child(h)

	b.mouse_entered.connect(func(): rail.modulate.a = 1.0)
	b.mouse_exited.connect(func(): rail.modulate.a = 1.0 if primary else 0.0)
	return hb


func _make_fade(horizontal: bool) -> GradientTexture2D:
	var g := Gradient.new()
	if horizontal:
		g.offsets = PackedFloat32Array([0.0, 0.30, 0.58, 1.0])
		g.colors = PackedColorArray([
			Color(0.035, 0.03, 0.07, 0.97), Color(0.035, 0.03, 0.07, 0.88),
			Color(0.035, 0.03, 0.07, 0.0), Color(0.035, 0.03, 0.07, 0.0)])
	else:
		g.offsets = PackedFloat32Array([0.0, 0.30, 0.56, 1.0])
		g.colors = PackedColorArray([
			Color(0.035, 0.03, 0.07, 0.0), Color(0.035, 0.03, 0.07, 0.0),
			Color(0.035, 0.03, 0.07, 0.94), Color(0.035, 0.03, 0.07, 1.0)])
	var gt := GradientTexture2D.new()
	gt.gradient = g
	gt.width = 256 if horizontal else 8
	gt.height = 8 if horizontal else 256
	gt.fill_from = Vector2(0, 0)
	gt.fill_to = Vector2(1, 0) if horizontal else Vector2(0, 1)
	return gt


func _layout() -> void:
	var w := size.x
	var h := size.y
	if w < 10:
		return
	var portrait := h > w * 1.03
	_fade.position = Vector2.ZERO
	_fade.size = Vector2(w, h)
	if portrait:
		_hero.position = Vector2(0, 0)
		_hero.size = Vector2(w, h * 0.62)
		_fade.texture = _make_fade(false)
		_title_a.add_theme_font_size_override("font_size", 52)
		_title_b.add_theme_font_size_override("font_size", 52)
		_tagline.add_theme_font_size_override("font_size", 15)
		_content.reset_size()
		var cm := _content.get_combined_minimum_size()
		_content.position = Vector2(28, h - cm.y - 64)
		_stats.position = Vector2(28, h - 34)
	else:
		var hx := w * 0.2
		_hero.position = Vector2(hx, 0)
		_hero.size = Vector2(w - hx, h)
		_fade.texture = _make_fade(true)
		_title_a.add_theme_font_size_override("font_size", 78)
		_title_b.add_theme_font_size_override("font_size", 78)
		_tagline.add_theme_font_size_override("font_size", 17)
		_content.reset_size()
		var cm2 := _content.get_combined_minimum_size()
		_content.position = Vector2(maxf(48.0, w * 0.065), (h - cm2.y) * 0.5)
		_stats.position = Vector2(maxf(48.0, w * 0.065), h - 40)


func _intro() -> void:
	_hero.modulate.a = 0.0
	var tw := create_tween().set_trans(Tween.TRANS_CUBIC).set_ease(Tween.EASE_OUT)
	tw.tween_property(_hero, "modulate:a", 1.0, 0.9)
	var i := 0
	for c in _menu.get_children():
		(c as Control).modulate.a = 0.0
		var t2 := create_tween()
		t2.tween_interval(0.35 + i * 0.08)
		t2.tween_property(c, "modulate:a", 1.0, 0.35)
		i += 1


# ---------------------------------------------------------------- Name prompt
func _open_name_prompt(then_start: bool) -> void:
	var dim := ColorRect.new()
	dim.color = Color(0.02, 0.02, 0.05, 0.72)
	dim.set_anchors_preset(Control.PRESET_FULL_RECT)
	dim.mouse_filter = Control.MOUSE_FILTER_STOP
	add_child(dim)

	var center := CenterContainer.new()
	center.set_anchors_preset(Control.PRESET_FULL_RECT)
	dim.add_child(center)

	var card := PanelContainer.new()
	card.add_theme_stylebox_override("panel", UiKit.make_glass(0.96, 10, 26, 24))
	card.custom_minimum_size = Vector2(minf(440.0, size.x - 32.0), 0)
	center.add_child(card)

	var hb := HBoxContainer.new()
	hb.add_theme_constant_override("separation", 18)
	card.add_child(hb)
	var face := TextureRect.new()
	face.texture = DataLoader.get_yeje_sprite("shy" if then_start else "soft_smile")
	var frame := UiKit.make_face_frame(face, Vector2(92, 120))
	frame.size_flags_vertical = Control.SIZE_SHRINK_BEGIN
	hb.add_child(frame)

	var v := VBoxContainer.new()
	v.add_theme_constant_override("separation", 10)
	v.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	hb.add_child(v)
	v.add_child(UiKit.make_section_label("C++ 예제쨩", 13, UiKit.COL_PURPLE_SOFT))
	var q := UiKit.make_label("저기… 같이 공부하기 전에, 너를 뭐라고 부르면 될까?" if then_start else "이름 바꾸고 싶어? 새로 불러줄 이름을 알려줘!", 16, Color("#f1eefb"))
	v.add_child(q)

	var le := LineEdit.new()
	le.max_length = 10
	le.placeholder_text = "이름 (최대 10자)"
	le.text = GameState.player_name
	le.add_theme_font_size_override("font_size", 18)
	UiKit.use_native_text_input(le, "예제쨩이 뭐라고 불러주면 좋을까? (최대 10자)")
	le.add_theme_stylebox_override("normal", UiKit.raw_style(Color(1, 1, 1, 0.06), Color(UiKit.COL_PURPLE_SOFT, 0.35), 8, 1, 12, 10))
	le.add_theme_stylebox_override("focus", UiKit.raw_style(Color(1, 1, 1, 0.09), UiKit.COL_PURPLE_SOFT, 8, 1, 12, 10))
	v.add_child(le)

	var preview := UiKit.make_label("", 13, UiKit.COL_DIM)
	v.add_child(preview)
	var upd := func(t: String):
		var nm := t.strip_edges()
		if nm == "":
			nm = GameState.DEFAULT_NAME
		var josa := "아" if GameState.has_final_consonant(nm) else "야"
		preview.text = "“%s%s, 오늘도 같이 컴파일하자 ♡”" % [nm, josa]
	upd.call(le.text)
	le.text_changed.connect(upd)

	var row := HBoxContainer.new()
	row.alignment = BoxContainer.ALIGNMENT_END
	row.add_theme_constant_override("separation", 6)
	v.add_child(row)
	if not then_start:
		var cancel := Button.new()
		cancel.text = "취소"
		UiKit.style_text_button(cancel, 15, UiKit.COL_MUTED)
		cancel.pressed.connect(func(): dim.queue_free())
		row.add_child(cancel)
	var ok := Button.new()
	ok.text = "이렇게 불러줘"
	UiKit.style_accent_button(ok)
	row.add_child(ok)
	var commit := func(_t: String = ""):
		GameState.set_player_name(le.text)
		SoundManager.play_good()
		dim.queue_free()
		if then_start:
			start_game.emit(false)
		else:
			for c in get_children():
				c.queue_free()
			_build_ui.call_deferred()
			_layout.call_deferred()
	ok.pressed.connect(commit)
	le.text_submitted.connect(commit)
	le.grab_focus.call_deferred()
	UiKit.fade_in(card)
