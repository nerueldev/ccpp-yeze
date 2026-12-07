extends Control
## Route select: Yeje on stage left with a speech line,
## an accordion route list on the right, exams + utilities below.

signal open_story(route_id: String, chapter_id: String, play_opening: bool)
signal open_date(route_id: String, chapter_id: String, initial_tab: String)
signal open_boss(kind: String)
signal open_codex
signal open_wrong_note
signal open_gallery
signal open_save_modal
signal back_to_title

var _sprite: TextureRect
var _sprite_btn: Button
var _hero_fade: TextureRect
var _face: TextureRect
var _bubble: PanelContainer
var _bubble_holder: VBoxContainer
var _bubble_lbl: Label
var _top_bar: HBoxContainer
var _heart_lbl: Label
var _rank_lbl: Label
var _sfx_btn: Button
var _panel_scroll: ScrollContainer
var _list: VBoxContainer
var _routes_box: VBoxContainer
var _footer: HFlowContainer
var _book_menu: PopupMenu
var _selected_route_id: String = ""
var _pet_idx: int = 0
var _time: float = 0.0


func _ready() -> void:
	_selected_route_id = _default_route()
	_build_ui()
	resized.connect(_layout)
	GameState.state_changed.connect(_on_state_changed)
	_on_state_changed()
	call_deferred("_layout")


func _default_route() -> String:
	var last := GameState.last_route_id
	if last != "" and not GameState.cleared_routes.has(last):
		return last
	for r in DataLoader.get_routes():
		var rid := str(r.get("id", ""))
		if not GameState.cleared_routes.has(rid):
			return rid
	return "c_part1"


func _build_ui() -> void:
	# Stage: Yeje
	_sprite = TextureRect.new()
	_sprite.texture = DataLoader.get_yeje_texture("default")
	_sprite.expand_mode = TextureRect.EXPAND_IGNORE_SIZE
	_sprite.stretch_mode = TextureRect.STRETCH_KEEP_ASPECT_COVERED
	_sprite.mouse_filter = Control.MOUSE_FILTER_IGNORE
	add_child(_sprite)
	_hero_fade = TextureRect.new()
	_hero_fade.expand_mode = TextureRect.EXPAND_IGNORE_SIZE
	_hero_fade.stretch_mode = TextureRect.STRETCH_SCALE
	_hero_fade.mouse_filter = Control.MOUSE_FILTER_IGNORE
	add_child(_hero_fade)

	_sprite_btn = Button.new()
	_sprite_btn.flat = true
	_sprite_btn.focus_mode = Control.FOCUS_NONE
	_sprite_btn.tooltip_text = "쓰다듬기"
	_sprite_btn.mouse_default_cursor_shape = Control.CURSOR_POINTING_HAND
	for st in ["normal", "hover", "pressed", "hover_pressed", "focus"]:
		_sprite_btn.add_theme_stylebox_override(st, StyleBoxEmpty.new())
	_sprite_btn.pressed.connect(_on_pet_yeje)
	add_child(_sprite_btn)

	# Speech line (mini text box)
	_bubble = PanelContainer.new()
	var bsb := UiKit.raw_style(Color(0.045, 0.04, 0.085, 0.88), Color(0, 0, 0, 0), 10, 0, 20, 16)
	bsb.border_width_top = 1
	bsb.border_color = Color(UiKit.COL_PURPLE_SOFT, 0.22)
	_bubble.add_theme_stylebox_override("panel", bsb)
	_bubble.mouse_filter = Control.MOUSE_FILTER_IGNORE
	_bubble_holder = VBoxContainer.new()
	_bubble_holder.mouse_filter = Control.MOUSE_FILTER_IGNORE
	add_child(_bubble_holder)
	_bubble_holder.add_child(_bubble)
	_bubble.minimum_size_changed.connect(func(): _layout.call_deferred())
	var bh := HBoxContainer.new()
	bh.add_theme_constant_override("separation", 14)
	_bubble.add_child(bh)
	var face_frame := Panel.new()
	face_frame.custom_minimum_size = Vector2(60, 78)
	face_frame.size_flags_vertical = Control.SIZE_SHRINK_BEGIN
	face_frame.clip_children = CanvasItem.CLIP_CHILDREN_AND_DRAW
	face_frame.add_theme_stylebox_override("panel", UiKit.raw_style(Color("#e9e2fb"), Color(0, 0, 0, 0), 8, 0, 0, 0))
	face_frame.mouse_filter = Control.MOUSE_FILTER_IGNORE
	bh.add_child(face_frame)
	_face = TextureRect.new()
	_face.texture = DataLoader.get_yeje_sprite("soft_smile")
	_face.expand_mode = TextureRect.EXPAND_IGNORE_SIZE
	_face.stretch_mode = TextureRect.STRETCH_KEEP_ASPECT_COVERED
	_face.set_anchors_preset(Control.PRESET_FULL_RECT)
	_face.mouse_filter = Control.MOUSE_FILTER_IGNORE
	face_frame.add_child(_face)
	var bv := VBoxContainer.new()
	bv.add_theme_constant_override("separation", 6)
	bv.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	bh.add_child(bv)
	var name_row := HBoxContainer.new()
	bv.add_child(name_row)
	var nm := UiKit.make_section_label("C++ 예제쨩", 13, UiKit.COL_PURPLE_SOFT)
	nm.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	name_row.add_child(nm)
	nm.autowrap_mode = TextServer.AUTOWRAP_OFF
	var hint := UiKit.make_label("탭해서 응원받기", 11, UiKit.COL_DIM)
	hint.autowrap_mode = TextServer.AUTOWRAP_OFF
	name_row.add_child(hint)
	_bubble_lbl = UiKit.make_label(GameState.personalize("{name}! 오늘은 어디부터 공부할까? 시험 범위대로 차근차근 가도 좋고, 약한 단원부터 골라도 좋아 ♡"), 16, Color("#f1eefb"))
	bv.add_child(_bubble_lbl)

	# Top bar
	_top_bar = HBoxContainer.new()
	_top_bar.add_theme_constant_override("separation", 2)
	add_child(_top_bar)
	var b_back := Button.new()
	b_back.text = "‹  타이틀"
	UiKit.style_text_button(b_back, 14, UiKit.COL_MUTED)
	b_back.pressed.connect(func():
		SoundManager.play_click()
		back_to_title.emit()
	)
	_top_bar.add_child(b_back)
	var sp := Control.new()
	sp.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	_top_bar.add_child(sp)
	_rank_lbl = UiKit.make_label("", 12, UiKit.COL_DIM)
	_rank_lbl.autowrap_mode = TextServer.AUTOWRAP_OFF
	_rank_lbl.size_flags_vertical = Control.SIZE_SHRINK_CENTER
	_top_bar.add_child(_rank_lbl)
	_heart_lbl = UiKit.make_label("", 15, UiKit.COL_PINK, true)
	_heart_lbl.autowrap_mode = TextServer.AUTOWRAP_OFF
	_heart_lbl.size_flags_vertical = Control.SIZE_SHRINK_CENTER
	var hm := MarginContainer.new()
	hm.add_theme_constant_override("margin_left", 14)
	hm.add_theme_constant_override("margin_right", 10)
	hm.add_child(_heart_lbl)
	_top_bar.add_child(hm)
	var b_save := Button.new()
	b_save.text = "저장"
	UiKit.style_text_button(b_save, 14, UiKit.COL_MUTED)
	b_save.pressed.connect(func():
		SoundManager.play_click()
		open_save_modal.emit()
	)
	_top_bar.add_child(b_save)
	_sfx_btn = Button.new()
	UiKit.style_text_button(_sfx_btn, 14, UiKit.COL_MUTED)
	_sfx_btn.pressed.connect(func():
		GameState.toggle_sfx()
		SoundManager.play_click()
	)
	_top_bar.add_child(_sfx_btn)

	# Right panel
	_panel_scroll = ScrollContainer.new()
	_panel_scroll.horizontal_scroll_mode = ScrollContainer.SCROLL_MODE_DISABLED
	add_child(_panel_scroll)

	_list = VBoxContainer.new()
	_list.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	_list.add_theme_constant_override("separation", 0)
	_panel_scroll.add_child(_list)

	_list.add_child(UiKit.make_caps_label("ROUTE SELECT", 12, UiKit.COL_PURPLE))
	_list.add_child(_gap(6))
	_list.add_child(UiKit.make_section_label("오늘은 어디부터 공부할까?", 26, Color.WHITE))
	_list.add_child(_gap(18))

	_routes_box = VBoxContainer.new()
	_routes_box.add_theme_constant_override("separation", 8)
	_list.add_child(_routes_box)

	_list.add_child(_gap(26))
	_list.add_child(UiKit.make_caps_label("EXAM BOSS", 12, UiKit.COL_PURPLE))
	_list.add_child(_gap(10))
	var exams := GridContainer.new()
	exams.columns = 2
	exams.add_theme_constant_override("h_separation", 8)
	exams.add_theme_constant_override("v_separation", 8)
	_list.add_child(exams)
	for kind in ["c_mid", "cpp_mid", "c_boss", "cpp_boss"]:
		exams.add_child(_exam_button(kind, DataLoader.boss_name(kind)))

	_list.add_child(_gap(20))
	var line := HSeparator.new()
	_list.add_child(line)
	_list.add_child(_gap(8))

	_footer = HFlowContainer.new()
	_footer.add_theme_constant_override("h_separation", 2)
	_list.add_child(_footer)

	_book_menu = PopupMenu.new()
	var books := DataLoader.get_openbooks()
	for i in range(books.size()):
		_book_menu.add_item(str(books[i].get("title", "오픈북")) + "  ↗", i)
	_book_menu.id_pressed.connect(func(id: int):
		SoundManager.play_click()
		UiKit.open_relative_url(str(books[id].get("url", "")))
	)
	add_child(_book_menu)

	_rebuild_routes()


func _gap(h: int) -> Control:
	var c := Control.new()
	c.custom_minimum_size = Vector2(0, h)
	return c


func _exam_button(kind: String, label: String) -> Button:
	var b := Button.new()
	b.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	b.alignment = HORIZONTAL_ALIGNMENT_LEFT
	b.custom_minimum_size = Vector2(0, 58)
	b.set_meta("kind", kind)
	b.set_meta("label", label)
	var n := UiKit.raw_style(Color(0.05, 0.045, 0.09, 0.78), Color(0, 0, 0, 0), 8, 0, 18, 10)
	var h := UiKit.raw_style(Color(0.16, 0.12, 0.32, 0.9), Color(0, 0, 0, 0), 8, 0, 18, 10)
	b.add_theme_stylebox_override("normal", n)
	b.add_theme_stylebox_override("hover", h)
	b.add_theme_stylebox_override("pressed", h)
	b.add_theme_font_override("font", UiKit.font_bold)
	b.add_theme_font_size_override("font_size", 16)
	b.pressed.connect(func():
		SoundManager.play_click()
		open_boss.emit(kind)
	)
	return b


func _footer_button(label: String, cb: Callable) -> Button:
	var b := Button.new()
	b.text = label
	UiKit.style_text_button(b, 14, UiKit.COL_MUTED)
	b.pressed.connect(func():
		SoundManager.play_click()
		cb.call()
	)
	return b


func _on_state_changed() -> void:
	_heart_lbl.text = "♡ %d" % GameState.affection
	_rank_lbl.text = "%s · %d EXP" % [GameState.get_rank_title(), GameState.exp]
	_sfx_btn.text = "소리 켬" if GameState.sfx_enabled else "소리 끔"
	for c in _footer.get_children():
		c.queue_free()
	_footer.add_child(_footer_button("코드 도감", func(): open_codex.emit()))
	_footer.add_child(_footer_button("오답노트  %d" % GameState.wrong_ids.size(), func(): open_wrong_note.emit()))
	_footer.add_child(_footer_button("추억 앨범  %d/4" % GameState.unlocked_cgs.size(), func(): open_gallery.emit()))
	_footer.add_child(_footer_button("오픈북 자료  ▾", func():
		var bf: Button = _footer.get_child(_footer.get_child_count() - 1)
		var r := bf.get_global_rect()
		_book_menu.popup(Rect2i(Vector2i(int(r.position.x), int(r.end.y + 4)), Vector2i(0, 0)))
	))
	_refresh_exam_labels(_list)
	_rebuild_routes()


func _refresh_exam_labels(node: Node) -> void:
	for c in node.get_children():
		if c is Button and c.has_meta("kind"):
			var kind: String = c.get_meta("kind")
			var n := DataLoader.get_boss_questions(kind).size()
			c.text = "%s\n%d제  ·  최고 %d / %d" % [str(c.get_meta("label")), n, int(GameState.boss_best.get(kind, 0)), n]
		else:
			_refresh_exam_labels(c)


func _rebuild_routes() -> void:
	if _routes_box == null:
		return
	for c in _routes_box.get_children():
		c.queue_free()
	var idx := 1
	for r in DataLoader.get_routes():
		_routes_box.add_child(_route_row(r, idx))
		idx += 1


func _route_row(r: Dictionary, idx: int) -> PanelContainer:
	var rid: String = str(r.get("id", ""))
	var selected := rid == _selected_route_id
	var prog := GameState.get_route_progress(rid)
	var cleared := GameState.cleared_routes.has(rid)

	var card := PanelContainer.new()
	var sb := UiKit.raw_style(
		Color(0.09, 0.075, 0.16, 0.92) if selected else Color(0.05, 0.045, 0.09, 0.72),
		Color(0, 0, 0, 0), 8, 0, 18, 14)
	if selected:
		sb.border_width_left = 3
		sb.border_color = UiKit.COL_PURPLE_SOFT
	card.add_theme_stylebox_override("panel", sb)
	card.mouse_default_cursor_shape = Control.CURSOR_POINTING_HAND if not selected else Control.CURSOR_ARROW
	card.gui_input.connect(func(ev: InputEvent):
		if ev is InputEventMouseButton and ev.pressed and ev.button_index == MOUSE_BUTTON_LEFT and _selected_route_id != rid:
			SoundManager.play_click()
			_selected_route_id = rid
			_rebuild_routes()
	)

	var vb := VBoxContainer.new()
	vb.add_theme_constant_override("separation", 12)
	card.add_child(vb)

	var head := HBoxContainer.new()
	head.add_theme_constant_override("separation", 16)
	head.mouse_filter = Control.MOUSE_FILTER_IGNORE
	vb.add_child(head)

	var num := Label.new()
	num.text = "%02d" % idx
	num.add_theme_font_override("font", UiKit.font_display)
	num.add_theme_font_size_override("font_size", 26)
	num.add_theme_color_override("font_color", UiKit.COL_PURPLE_SOFT if selected else UiKit.COL_DIM)
	num.custom_minimum_size = Vector2(38, 0)
	head.add_child(num)

	var tv := VBoxContainer.new()
	tv.add_theme_constant_override("separation", 1)
	tv.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	tv.mouse_filter = Control.MOUSE_FILTER_IGNORE
	head.add_child(tv)
	var exam := str(r.get("exam", ""))
	var exam_hex := "#cbbcff" if exam == "중간고사" else "#ff9ac1"
	var tag := UiKit.make_caps_label(str(r.get("code", "")).to_upper(), 10, UiKit.COL_DIM)
	tag.text = tag.text + ("   ·   " + exam if exam != "" else "")
	if exam != "":
		tag.add_theme_color_override("font_color", Color(exam_hex))
	tv.add_child(tag)
	var t := UiKit.make_section_label(str(r.get("title", "")), 19, Color.WHITE if selected else Color("#dcd7ee"))
	tv.add_child(t)
	if selected:
		tv.add_child(UiKit.make_label(str(r.get("tagline", "")), 13, UiKit.COL_MUTED))

	var pv := VBoxContainer.new()
	pv.size_flags_vertical = Control.SIZE_SHRINK_CENTER
	pv.add_theme_constant_override("separation", 6)
	head.add_child(pv)
	var pl := UiKit.make_label("CLEAR" if cleared else "%d / %d" % [int(prog["done"]), int(prog["total"])], 12, UiKit.COL_MINT if cleared else UiKit.COL_MUTED, cleared)
	pl.autowrap_mode = TextServer.AUTOWRAP_OFF
	pl.horizontal_alignment = HORIZONTAL_ALIGNMENT_RIGHT
	pv.add_child(pl)
	var bar := ProgressBar.new()
	bar.show_percentage = false
	bar.custom_minimum_size = Vector2(72, 3)
	bar.max_value = maxi(1, int(prog["total"]))
	bar.value = int(prog["done"])
	bar.mouse_filter = Control.MOUSE_FILTER_IGNORE
	pv.add_child(bar)

	if not selected:
		return card

	# Expanded: chapters + actions
	var chs := VBoxContainer.new()
	chs.add_theme_constant_override("separation", 0)
	vb.add_child(chs)
	for ch in DataLoader.get_route(rid).get("chapters", []):
		chs.add_child(_chapter_line(rid, ch))

	var act := HBoxContainer.new()
	act.add_theme_constant_override("separation", 8)
	vb.add_child(act)
	var b_story := Button.new()
	b_story.text = "▶  처음부터 스토리"
	b_story.custom_minimum_size = Vector2(0, 42)
	b_story.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	UiKit.style_accent_button(b_story, UiKit.COL_PURPLE_DEEP)
	b_story.pressed.connect(func():
		SoundManager.play_next()
		open_story.emit(rid, "", true)
	)
	act.add_child(b_story)
	var b_date := Button.new()
	b_date.text = "실습 · 퀴즈"
	b_date.custom_minimum_size = Vector2(0, 42)
	b_date.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	b_date.pressed.connect(func():
		SoundManager.play_click()
		open_date.emit(rid, "", "sim")
	)
	act.add_child(b_date)
	return card


func _chapter_line(rid: String, ch: Dictionary) -> Control:
	var cid: String = str(ch.get("id", ""))
	var done := GameState.cleared_chapters.has(cid)
	var row := HBoxContainer.new()
	row.add_theme_constant_override("separation", 10)
	row.custom_minimum_size = Vector2(0, 36)

	var mark := UiKit.make_label("✓" if done else "·", 14, UiKit.COL_MINT if done else UiKit.COL_DIM, true)
	mark.autowrap_mode = TextServer.AUTOWRAP_OFF
	mark.custom_minimum_size = Vector2(38, 0)
	mark.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	mark.size_flags_vertical = Control.SIZE_SHRINK_CENTER
	row.add_child(mark)

	var title := UiKit.make_label(str(ch.get("short", "")), 14, UiKit.COL_TEXT, true)
	title.autowrap_mode = TextServer.AUTOWRAP_OFF
	title.size_flags_vertical = Control.SIZE_SHRINK_CENTER
	row.add_child(title)
	var sub := UiKit.make_label(str(ch.get("subtitle", "")), 13, UiKit.COL_DIM)
	sub.autowrap_mode = TextServer.AUTOWRAP_OFF
	sub.text_overrun_behavior = TextServer.OVERRUN_TRIM_ELLIPSIS
	sub.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	sub.size_flags_vertical = Control.SIZE_SHRINK_CENTER
	sub.clip_text = true
	row.add_child(sub)

	var bs := Button.new()
	bs.text = "스토리"
	UiKit.style_text_button(bs, 13, UiKit.COL_PURPLE_SOFT)
	bs.pressed.connect(func():
		SoundManager.play_next()
		open_story.emit(rid, cid, false)
	)
	row.add_child(bs)
	var bd := Button.new()
	bd.text = "실습"
	UiKit.style_text_button(bd, 13, UiKit.COL_MUTED)
	bd.pressed.connect(func():
		SoundManager.play_click()
		open_date.emit(rid, cid, "sim")
	)
	row.add_child(bd)
	return row


func _layout() -> void:
	var w := size.x
	var h := size.y
	if w < 10:
		return
	var portrait := h > w * 1.03
	var m := 16.0 if portrait else 32.0
	_top_bar.position = Vector2(m - 8, 10)
	_top_bar.size = Vector2(w - (m - 8) * 2, 40)
	_rank_lbl.visible = not portrait
	_bubble_lbl.add_theme_font_size_override("font_size", 14 if portrait else 16)

	if portrait:
		var sp_h := h * 0.36
		_sprite.position = Vector2(0, 0)
		_sprite.size = Vector2(w, sp_h)
		_hero_fade.texture = _make_fade(false)
		_hero_fade.position = Vector2(0, 0)
		_hero_fade.size = Vector2(w, sp_h + 2)
		_bubble_lbl.custom_minimum_size = Vector2(w - m * 2 - 40.0 - 74.0, 0)
		_bubble_holder.alignment = BoxContainer.ALIGNMENT_END
		_bubble_holder.position = Vector2(m, 56)
		_bubble_holder.size = Vector2(w - m * 2, sp_h - 56 + 30)
		_panel_scroll.position = Vector2(m, sp_h + 38)
		_panel_scroll.size = Vector2(w - m * 2, h - (sp_h + 38) - 8)
	else:
		var hw := w * 0.46
		_sprite.position = Vector2(0, 0)
		_sprite.size = Vector2(hw, h)
		_hero_fade.texture = _make_fade(true)
		_hero_fade.position = Vector2(0, 0)
		_hero_fade.size = Vector2(hw + 2, h)
		_bubble_lbl.custom_minimum_size = Vector2(w * 0.36 - 40.0 - 74.0, 0)
		_bubble_holder.alignment = BoxContainer.ALIGNMENT_END
		_bubble_holder.position = Vector2(m, 64)
		_bubble_holder.size = Vector2(w * 0.36, h - 64 - 24)
		var px := w * 0.46
		_panel_scroll.position = Vector2(px, 64)
		_panel_scroll.size = Vector2(w - px - m, h - 64 - 16)
	_sprite_btn.position = _sprite.position
	_sprite_btn.size = _sprite.size


func _make_fade(horizontal: bool) -> GradientTexture2D:
	var g := Gradient.new()
	var ink := UiKit.COL_INK
	if horizontal:
		g.offsets = PackedFloat32Array([0.0, 0.55, 1.0])
		g.colors = PackedColorArray([Color(ink, 0.0), Color(ink, 0.25), Color(ink, 1.0)])
	else:
		g.offsets = PackedFloat32Array([0.0, 0.16, 0.5, 1.0])
		g.colors = PackedColorArray([Color(ink, 0.7), Color(ink, 0.15), Color(ink, 0.35), Color(ink, 1.0)])
	var gt := GradientTexture2D.new()
	gt.gradient = g
	gt.width = 256 if horizontal else 8
	gt.height = 8 if horizontal else 256
	gt.fill_from = Vector2(0, 0)
	gt.fill_to = Vector2(1, 0) if horizontal else Vector2(0, 1)
	return gt


func _on_pet_yeje() -> void:
	var lines := DataLoader.get_pet_lines()
	if lines.is_empty():
		return
	var line: Dictionary = lines[_pet_idx % lines.size()]
	_pet_idx += 1
	var ex := DataLoader.resolve_expr(line)
	_face.texture = DataLoader.get_yeje_sprite(ex)
	_bubble_lbl.text = UiKit.strip_bbcode(str(line.get("text", "")))
	SoundManager.play_pet()
	var fr := _face.get_parent() as Control
	fr.pivot_offset = fr.size * 0.5
	if ex in ["panic", "shocked", "angry", "frustrated"]:
		UiKit.animate_shake(fr)
	else:
		UiKit.animate_pop(fr)
	if GameState.affection < 100 and (_pet_idx % 2 == 1):
		GameState.add_reward(2, 1)
	call_deferred("_layout")
