extends Control

signal back_to_hub

const TAB_CPP := "cpp"
const TAB_C := "c"
const TAB_BOOK := "book"

const COL_LINE_HL := "#3b2a6b"

var _tab: String = TAB_CPP
var _search_text: String = ""
var _exam_only: bool = false
var _filtered: Array = []
var _selected_id: String = ""
var _selected_note_idx: int = -1

var _tab_btns: Dictionary = {}
var _search_row: HBoxContainer
var _search_edit: LineEdit
var _exam_btn: Button
var _count_lbl: Label
var _split: BoxContainer
var _list_panel: PanelContainer
var _list_scroll: ScrollContainer
var _list_box: VBoxContainer
var _detail_panel: PanelContainer
var _detail_scroll: ScrollContainer
var _detail_box: VBoxContainer

# Per-detail references for interactive line notes
var _code_rtl: RichTextLabel
var _code_src: String = ""
var _note_cards: Array[Button] = []
var _note_panel: PanelContainer
var _note_img: TextureRect
var _note_title: Label
var _note_body: Label
var _note_comment: Label


func _ready() -> void:
	_build_ui()
	ResponsiveManager.layout_changed.connect(_apply_layout)
	_apply_layout(ResponsiveManager.is_portrait, ResponsiveManager.viewport_size)


func setup(initial_lang: String = "cpp") -> void:
	match initial_lang:
		"c":
			_tab = TAB_C
		"book", "openbook":
			_tab = TAB_BOOK
		_:
			_tab = TAB_CPP
	_selected_id = ""
	_refresh_all()


# ------------------------------------------------------------------ UI build

func _build_ui() -> void:
	var margin := MarginContainer.new()
	margin.set_anchors_preset(Control.PRESET_FULL_RECT)
	margin.add_theme_constant_override("margin_left", 14)
	margin.add_theme_constant_override("margin_right", 14)
	margin.add_theme_constant_override("margin_top", 12)
	margin.add_theme_constant_override("margin_bottom", 14)
	add_child(margin)

	var root := VBoxContainer.new()
	root.add_theme_constant_override("separation", 10)
	margin.add_child(root)

	# Top controls
	var top_panel := PanelContainer.new()
	top_panel.add_theme_stylebox_override(
		"panel", UiKit.make_style(Color(0.055, 0.05, 0.095, 0.94), UiKit.COL_BORDER, 14, 1, 12, 10)
	)
	root.add_child(top_panel)

	var top_v := VBoxContainer.new()
	top_v.add_theme_constant_override("separation", 8)
	top_panel.add_child(top_v)

	var tab_flow := HFlowContainer.new()
	tab_flow.add_theme_constant_override("h_separation", 8)
	tab_flow.add_theme_constant_override("v_separation", 8)
	top_v.add_child(tab_flow)

	var group := ButtonGroup.new()
	var tab_defs := [
		[TAB_CPP, "C++ MSVC 51통코드"],
		[TAB_C, "C 핵심 정리 32카드"],
		[TAB_BOOK, "오픈북 HTML"],
	]
	for td in tab_defs:
		var key: String = str(td[0])
		var b := Button.new()
		b.text = str(td[1])
		b.toggle_mode = true
		b.button_group = group
		b.custom_minimum_size = Vector2(0, 44)
		b.pressed.connect(func(): _on_tab_pressed(key))
		tab_flow.add_child(b)
		_tab_btns[key] = b

	var back_btn := Button.new()
	back_btn.text = "← 허브"
	back_btn.custom_minimum_size = Vector2(0, 44)
	back_btn.pressed.connect(func():
		SoundManager.play_click()
		back_to_hub.emit()
	)
	tab_flow.add_child(back_btn)

	_search_row = HBoxContainer.new()
	_search_row.add_theme_constant_override("separation", 8)
	top_v.add_child(_search_row)
	var search_row := _search_row

	_search_edit = LineEdit.new()
	_search_edit.placeholder_text = "검색: 제목 · 키워드 · 코드 (예: virtual, 템플릿, fopen)"
	_search_edit.clear_button_enabled = true
	_search_edit.custom_minimum_size = Vector2(0, 44)
	_search_edit.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	_search_edit.text_changed.connect(_on_search_changed)
	search_row.add_child(_search_edit)

	_exam_btn = Button.new()
	_exam_btn.text = "★ 시험 지정만 보기"
	_exam_btn.toggle_mode = true
	_exam_btn.custom_minimum_size = Vector2(0, 44)
	_exam_btn.toggled.connect(_on_exam_toggled)
	search_row.add_child(_exam_btn)

	_count_lbl = Label.new()
	_count_lbl.add_theme_font_size_override("font_size", 12)
	_count_lbl.add_theme_color_override("font_color", UiKit.COL_MUTED)
	top_v.add_child(_count_lbl)

	# Body split
	_split = BoxContainer.new()
	_split.size_flags_vertical = Control.SIZE_EXPAND_FILL
	_split.add_theme_constant_override("separation", 12)
	root.add_child(_split)

	_list_panel = PanelContainer.new()
	_list_panel.add_theme_stylebox_override(
		"panel", UiKit.make_style(Color(0.055, 0.05, 0.095, 0.94), UiKit.COL_BORDER, 14, 1, 8, 8)
	)
	_split.add_child(_list_panel)

	_list_scroll = ScrollContainer.new()
	_list_scroll.horizontal_scroll_mode = ScrollContainer.SCROLL_MODE_DISABLED
	_list_panel.add_child(_list_scroll)

	_list_box = VBoxContainer.new()
	_list_box.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	_list_box.add_theme_constant_override("separation", 6)
	_list_scroll.add_child(_list_box)

	_detail_panel = PanelContainer.new()
	_detail_panel.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	_detail_panel.size_flags_vertical = Control.SIZE_EXPAND_FILL
	_detail_panel.add_theme_stylebox_override(
		"panel", UiKit.make_style(Color(0.055, 0.05, 0.095, 0.96), UiKit.COL_PURPLE.darkened(0.3), 14, 1, 14, 12)
	)
	_split.add_child(_detail_panel)

	_detail_scroll = ScrollContainer.new()
	_detail_scroll.horizontal_scroll_mode = ScrollContainer.SCROLL_MODE_DISABLED
	_detail_panel.add_child(_detail_scroll)

	_detail_box = VBoxContainer.new()
	_detail_box.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	_detail_box.add_theme_constant_override("separation", 12)
	_detail_scroll.add_child(_detail_box)


# ------------------------------------------------------------------ Events

func _on_tab_pressed(key: String) -> void:
	SoundManager.play_click()
	if key == _tab:
		return
	_tab = key
	_selected_id = ""
	_refresh_all()


func _on_search_changed(new_text: String) -> void:
	_search_text = new_text.strip_edges().to_lower()
	_refresh_list(true)


func _on_exam_toggled(on: bool) -> void:
	SoundManager.play_click()
	_exam_only = on
	_refresh_list(true)


# ------------------------------------------------------------------ Refresh

func _refresh_all() -> void:
	for key in _tab_btns.keys():
		var b: Button = _tab_btns[key]
		b.set_pressed_no_signal(key == _tab)
		if key == _tab:
			UiKit.style_accent_button(b, UiKit.COL_PURPLE)
		else:
			for sb_name in ["normal", "hover", "pressed"]:
				b.remove_theme_stylebox_override(sb_name)
			b.remove_theme_font_override("font")
			b.remove_theme_color_override("font_color")

	var is_book := _tab == TAB_BOOK
	_search_row.visible = not is_book
	_exam_btn.visible = _tab == TAB_CPP
	if _tab != TAB_CPP:
		_exam_only = false
		_exam_btn.set_pressed_no_signal(false)
	_list_panel.visible = not is_book

	if is_book:
		_count_lbl.text = "오픈북 원본 HTML을 브라우저로 열어요. (시험장 오픈북 대비!)"
		_build_openbook_detail()
	else:
		_refresh_list(false)
	_apply_layout(ResponsiveManager.is_portrait, ResponsiveManager.viewport_size)


func _source_items() -> Array:
	if _tab == TAB_C:
		return DataLoader.get_c_cards()
	return DataLoader.get_cpp_examples()


func _matches(item: Dictionary) -> bool:
	if _exam_only and _tab == TAB_CPP and not bool(item.get("is_exam_required", false)):
		return false
	if _search_text == "":
		return true
	var hay := " ".join(PackedStringArray([
		str(item.get("id", "")),
		str(item.get("title", "")),
		str(item.get("summary", "")),
		str(item.get("week", "")),
		str(item.get("category", "")),
		str(item.get("chapter_title", "")),
		str(item.get("full_code", "")),
	])).to_lower()
	return hay.contains(_search_text)


func _refresh_list(keep_selection: bool) -> void:
	if _tab == TAB_BOOK:
		return
	_filtered.clear()
	var src := _source_items()
	for it in src:
		if it is Dictionary and _matches(it):
			_filtered.append(it)

	var label := "C++ 통코드" if _tab == TAB_CPP else "C 핵심 카드"
	_count_lbl.text = "%s %d / %d개 표시" % [label, _filtered.size(), src.size()]

	var still_there := false
	if keep_selection and _selected_id != "":
		for it in _filtered:
			if str(it.get("id", "")) == _selected_id:
				still_there = true
				break
	if not still_there:
		_selected_id = str(_filtered[0].get("id", "")) if not _filtered.is_empty() else ""

	_rebuild_list_buttons()
	_show_selected_detail()


func _rebuild_list_buttons() -> void:
	for c in _list_box.get_children():
		c.queue_free()
	if _filtered.is_empty():
		var empty := Label.new()
		empty.text = "검색 결과가 없어요.\n다른 키워드로 찾아볼까?"
		empty.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
		empty.add_theme_color_override("font_color", UiKit.COL_MUTED)
		_list_box.add_child(empty)
		return
	for it in _filtered:
		var item: Dictionary = it
		var iid: String = str(item.get("id", ""))
		var b := Button.new()
		var star := "★ " if bool(item.get("is_exam_required", false)) else ""
		b.text = "%s%s\n%s · %s" % [star, str(item.get("title", "")), str(item.get("week", "")), str(item.get("category", ""))]
		b.alignment = HORIZONTAL_ALIGNMENT_LEFT
		b.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
		b.custom_minimum_size = Vector2(0, 50)
		b.size_flags_horizontal = Control.SIZE_EXPAND_FILL
		b.add_theme_font_size_override("font_size", 13)
		if iid == _selected_id:
			b.add_theme_stylebox_override("normal", UiKit.make_style(Color("#342865"), UiKit.COL_PURPLE_SOFT, 10, 2, 12, 8))
			b.add_theme_color_override("font_color", Color.WHITE)
		else:
			b.add_theme_stylebox_override("normal", UiKit.make_style(UiKit.COL_SURFACE_ALT, UiKit.COL_BORDER, 10, 1, 12, 8))
		b.pressed.connect(func(): _on_item_pressed(iid))
		_list_box.add_child(b)


func _on_item_pressed(iid: String) -> void:
	SoundManager.play_click()
	if iid == _selected_id:
		return
	_selected_id = iid
	_rebuild_list_buttons()
	_show_selected_detail()


func _show_selected_detail() -> void:
	for it in _filtered:
		if str(it.get("id", "")) == _selected_id:
			if _tab == TAB_C:
				_build_c_detail(it)
			else:
				_build_cpp_detail(it)
			return
	_clear_detail()
	var lb := Label.new()
	lb.text = "왼쪽 목록에서 항목을 골라줘!" if not ResponsiveManager.is_portrait else "위 목록에서 항목을 골라줘!"
	lb.add_theme_color_override("font_color", UiKit.COL_MUTED)
	_detail_box.add_child(lb)


func _clear_detail() -> void:
	for c in _detail_box.get_children():
		c.queue_free()
	_code_rtl = null
	_code_src = ""
	_note_cards.clear()
	_note_panel = null
	_selected_note_idx = -1
	_detail_scroll.scroll_vertical = 0


# ------------------------------------------------------------------ Detail builders

func _add_header(item: Dictionary, accent: Color) -> void:
	var title := UiKit.make_section_label(str(item.get("title", "")), 21, Color.WHITE)
	_detail_box.add_child(title)

	var badges := HFlowContainer.new()
	badges.add_theme_constant_override("h_separation", 6)
	badges.add_theme_constant_override("v_separation", 6)
	_detail_box.add_child(badges)
	var id_txt: String = str(item.get("id", ""))
	if id_txt != "":
		badges.add_child(UiKit.make_badge("#" + id_txt, Color("#1e293b"), UiKit.COL_MUTED))
	var week: String = str(item.get("week", ""))
	if week != "":
		badges.add_child(UiKit.make_badge(week, accent.darkened(0.65), accent.lightened(0.25)))
	var cat: String = str(item.get("badge", item.get("category", "")))
	if cat != "":
		badges.add_child(UiKit.make_badge(cat, Color("#1e1b4b"), UiKit.COL_PURPLE_SOFT))
	if bool(item.get("is_exam_required", false)):
		badges.add_child(UiKit.make_badge("★ 시험 지정", Color("#422006"), UiKit.COL_GOLD))

	var ch_title: String = str(item.get("chapter_title", ""))
	if ch_title != "":
		var ch := Label.new()
		ch.text = ch_title
		ch.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
		ch.add_theme_font_size_override("font_size", 12)
		ch.add_theme_color_override("font_color", UiKit.COL_MUTED)
		_detail_box.add_child(ch)

	var summary: String = str(item.get("summary", ""))
	if summary != "":
		var sp := PanelContainer.new()
		sp.add_theme_stylebox_override("panel", UiKit.make_style(Color(0.08, 0.065, 0.14, 0.9), accent.darkened(0.3), 10, 1, 12, 10))
		_detail_box.add_child(sp)
		var sl := Label.new()
		sl.text = "[TIP] " + summary
		sl.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
		sl.add_theme_font_size_override("font_size", 14)
		sp.add_child(sl)


func _add_section_title(text: String, col: Color) -> void:
	_detail_box.add_child(UiKit.make_section_label(text, 16, col))


func _add_bullets(items: Array, prefix: String, col: Color) -> void:
	var box := VBoxContainer.new()
	box.add_theme_constant_override("separation", 6)
	_detail_box.add_child(box)
	for s in items:
		var lb := Label.new()
		lb.text = "%s %s" % [prefix, str(s)]
		lb.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
		lb.add_theme_font_size_override("font_size", 14)
		lb.add_theme_color_override("font_color", col)
		box.add_child(lb)


func _build_cpp_detail(item: Dictionary) -> void:
	_clear_detail()
	_add_header(item, UiKit.COL_PURPLE)

	# Code view with line numbers + highlightable lines
	_code_src = str(item.get("full_code", ""))
	if _code_src.strip_edges() != "":
		_add_section_title(" 전체 코드 (MSVC)", UiKit.COL_PURPLE_SOFT)
		var cv := UiKit.make_code_view(_code_src, 14)
		_detail_box.add_child(cv)
		if cv.get_child_count() > 0 and cv.get_child(0) is RichTextLabel:
			_code_rtl = cv.get_child(0) as RichTextLabel
			_render_code_lines([])

	# Line explanation cards
	var notes: Array = item.get("line_explanations", [])
	if not notes.is_empty():
		_add_section_title(" 줄별 해설 — 카드를 누르면 해당 줄이 강조돼요", UiKit.COL_PINK)
		var notes_box := VBoxContainer.new()
		notes_box.add_theme_constant_override("separation", 8)
		_detail_box.add_child(notes_box)
		for i in range(notes.size()):
			var nd: Dictionary = notes[i] if notes[i] is Dictionary else {}
			var b := Button.new()
			var exam_mark := "★ " if bool(nd.get("is_exam_point", false)) else ""
			b.text = "%sL%s  %s\n%s" % [exam_mark, str(nd.get("lines", "?")), str(nd.get("code_hint", "")), str(nd.get("explanation", ""))]
			b.alignment = HORIZONTAL_ALIGNMENT_LEFT
			b.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
			b.custom_minimum_size = Vector2(0, 52)
			b.size_flags_horizontal = Control.SIZE_EXPAND_FILL
			b.add_theme_font_size_override("font_size", 13)
			_style_note_card(b, false)
			b.pressed.connect(func(): _on_note_pressed(i, nd))
			notes_box.add_child(b)
			_note_cards.append(b)

		_note_panel = PanelContainer.new()
		_note_panel.visible = false
		_note_panel.add_theme_stylebox_override("panel", UiKit.make_style(Color("#24133d"), UiKit.COL_PINK, 14, 2, 14, 12))
		_detail_box.add_child(_note_panel)
		var nh := HBoxContainer.new()
		nh.add_theme_constant_override("separation", 12)
		_note_panel.add_child(nh)
		_note_img = TextureRect.new()
		_note_img.custom_minimum_size = Vector2(96, 110)
		_note_img.mouse_filter = Control.MOUSE_FILTER_IGNORE
		_note_img.expand_mode = TextureRect.EXPAND_IGNORE_SIZE
		_note_img.stretch_mode = TextureRect.STRETCH_KEEP_ASPECT_CENTERED
		_note_img.texture = DataLoader.get_yeje_sprite("explain")
		nh.add_child(_note_img)
		var nv := VBoxContainer.new()
		nv.size_flags_horizontal = Control.SIZE_EXPAND_FILL
		nv.add_theme_constant_override("separation", 6)
		nh.add_child(nv)
		_note_title = UiKit.make_section_label("", 15, UiKit.COL_PURPLE_SOFT)
		nv.add_child(_note_title)
		_note_body = Label.new()
		_note_body.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
		_note_body.add_theme_font_size_override("font_size", 14)
		nv.add_child(_note_body)
		_note_comment = Label.new()
		_note_comment.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
		_note_comment.add_theme_font_size_override("font_size", 13)
		_note_comment.add_theme_color_override("font_color", UiKit.COL_PINK)
		nv.add_child(_note_comment)

	# Expected output terminal
	var out_txt: String = str(item.get("expected_output", ""))
	if out_txt != "":
		_add_section_title(" 실행 결과", UiKit.COL_PURPLE_SOFT)
		_detail_box.add_child(_make_terminal(out_txt))

	var usage: Array = item.get("usage_and_variations", [])
	if not usage.is_empty():
		_add_section_title(" 응용 & 변형 포인트", UiKit.COL_PURPLE_SOFT)
		_add_bullets(usage, "•", UiKit.COL_TEXT)

	var mistakes: Array = item.get("common_mistakes", [])
	if not mistakes.is_empty():
		_add_section_title("[!] 자주 하는 실수", UiKit.COL_DANGER)
		_add_bullets(mistakes, "[!]", Color("#fecdd3"))


func _build_c_detail(item: Dictionary) -> void:
	_clear_detail()
	_add_header(item, UiKit.COL_MINT)

	var body: String = str(item.get("body_bbcode", ""))
	if body == "":
		body = str(item.get("full_code", "")).replace("[", "[lb]")
	if body != "":
		var bp := PanelContainer.new()
		bp.add_theme_stylebox_override("panel", UiKit.make_style(UiKit.COL_SURFACE_ALT, UiKit.COL_BORDER, 12, 1, 14, 12))
		_detail_box.add_child(bp)
		var rtl := RichTextLabel.new()
		rtl.bbcode_enabled = true
		rtl.fit_content = true
		rtl.scroll_active = false
		rtl.selection_enabled = true
		rtl.add_theme_font_size_override("normal_font_size", 14)
		rtl.add_theme_font_size_override("bold_font_size", 14)
		rtl.text = _clean_body(body)
		bp.add_child(rtl)

	var code: String = str(item.get("code", ""))
	if code.strip_edges() != "":
		_add_section_title(" 예제 코드", UiKit.COL_PURPLE_SOFT)
		_detail_box.add_child(UiKit.make_code_view(code, 14))

	var tip: String = str(item.get("tip", item.get("expected_output", "")))
	if tip != "":
		var tp := PanelContainer.new()
		tp.add_theme_stylebox_override("panel", UiKit.make_style(Color("#24133d"), UiKit.COL_PINK, 14, 2, 14, 12))
		_detail_box.add_child(tp)
		var th := HBoxContainer.new()
		th.add_theme_constant_override("separation", 12)
		tp.add_child(th)
		var img := TextureRect.new()
		img.custom_minimum_size = Vector2(80, 92)
		img.mouse_filter = Control.MOUSE_FILTER_IGNORE
		img.expand_mode = TextureRect.EXPAND_IGNORE_SIZE
		img.stretch_mode = TextureRect.STRETCH_KEEP_ASPECT_CENTERED
		img.texture = DataLoader.get_yeje_sprite("happy")
		th.add_child(img)
		var tv := VBoxContainer.new()
		tv.size_flags_horizontal = Control.SIZE_EXPAND_FILL
		th.add_child(tv)
		tv.add_child(UiKit.make_section_label("예제쨩의 한 줄 팁 ♡", 14, UiKit.COL_PINK))
		var tl := Label.new()
		tl.text = tip
		tl.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
		tl.add_theme_font_size_override("font_size", 14)
		tv.add_child(tl)


func _build_openbook_detail() -> void:
	_clear_detail()
	_detail_box.add_child(UiKit.make_section_label("■ 오픈북 HTML 원본", 21, Color.WHITE))
	var info := Label.new()
	info.text = "시험장에서 펼쳐볼 오픈북 원본이에요. 버튼을 누르면 브라우저(새 탭)로 열려요."
	info.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
	info.add_theme_font_size_override("font_size", 14)
	info.add_theme_color_override("font_color", UiKit.COL_MUTED)
	_detail_box.add_child(info)

	var books := DataLoader.get_openbooks()
	if books.is_empty():
		var none := Label.new()
		none.text = "등록된 오픈북이 없어요."
		none.add_theme_color_override("font_color", UiKit.COL_MUTED)
		_detail_box.add_child(none)
	for ob in books:
		var url: String = str(ob.get("url", ""))
		var b := Button.new()
		b.text = " %s  ↗" % str(ob.get("title", "오픈북"))
		b.alignment = HORIZONTAL_ALIGNMENT_LEFT
		b.custom_minimum_size = Vector2(0, 52)
		b.size_flags_horizontal = Control.SIZE_EXPAND_FILL
		UiKit.style_accent_button(b, UiKit.COL_PURPLE_DEEP)
		b.disabled = url == ""
		b.pressed.connect(func():
			SoundManager.play_click()
			UiKit.open_relative_url(url)
		)
		_detail_box.add_child(b)
		var path_lbl := Label.new()
		path_lbl.text = "   " + url
		path_lbl.add_theme_font_override("font", UiKit.font_mono)
		path_lbl.add_theme_font_size_override("font_size", 11)
		path_lbl.add_theme_color_override("font_color", UiKit.COL_MUTED)
		_detail_box.add_child(path_lbl)


# ------------------------------------------------------------------ Line notes

func _style_note_card(b: Button, active: bool) -> void:
	if active:
		b.add_theme_stylebox_override("normal", UiKit.make_style(Color("#3b1d4f"), UiKit.COL_PINK, 10, 2, 12, 9))
		b.add_theme_stylebox_override("hover", UiKit.make_style(Color("#4a2563"), UiKit.COL_PINK, 10, 2, 12, 9))
		b.add_theme_color_override("font_color", Color.WHITE)
	else:
		b.add_theme_stylebox_override("normal", UiKit.make_style(UiKit.COL_SURFACE_ALT, UiKit.COL_BORDER, 10, 1, 12, 9))
		b.add_theme_stylebox_override("hover", UiKit.make_style(Color(0.2, 0.15, 0.4, 0.6), UiKit.COL_PURPLE_SOFT, 10, 2, 12, 9))
		b.add_theme_color_override("font_color", UiKit.COL_TEXT)


func _on_note_pressed(idx: int, nd: Dictionary) -> void:
	SoundManager.play_pet()
	_selected_note_idx = idx
	for i in range(_note_cards.size()):
		_style_note_card(_note_cards[i], i == idx)

	var line_set := _parse_lines(str(nd.get("lines", "")))
	_render_code_lines(line_set)

	if _note_panel != null:
		_note_panel.visible = true
		var exam := bool(nd.get("is_exam_point", false))
		_note_title.text = "L%s  %s%s" % [str(nd.get("lines", "?")), str(nd.get("code_hint", "")), "  ★ 시험 포인트" if exam else ""]
		_note_body.text = str(nd.get("explanation", ""))
		var cmt: String = str(nd.get("npc_comment", ""))
		_note_comment.text = "예제쨩: \"%s\"" % cmt if cmt != "" else "예제쨩: \"이 줄, 시험에 나올 수도 있어! 꼭 기억해 ♡\""
		_note_img.texture = DataLoader.get_yeje_sprite("explain" if idx % 2 == 0 else "happy")
		UiKit.animate_pop(_note_panel)


func _parse_lines(spec: String) -> Array:
	var out: Array = []
	var cleaned := spec.replace("~", "-").replace("–", "-").replace(" ", "")
	for part in cleaned.split(",", false):
		if part.contains("-"):
			var ab := part.split("-", false)
			if ab.size() >= 2 and ab[0].is_valid_int() and ab[1].is_valid_int():
				var a: int = ab[0].to_int()
				var z: int = ab[1].to_int()
				if z < a:
					var tmp := a
					a = z
					z = tmp
				for n in range(a, mini(z, a + 200) + 1):
					out.append(n)
		elif part.is_valid_int():
			out.append(part.to_int())
	return out


func _render_code_lines(highlight: Array) -> void:
	if _code_rtl == null or not is_instance_valid(_code_rtl):
		return
	var hl_lines := UiKit.highlight_cpp_bbcode(_code_src).split("\n")
	var parts := PackedStringArray()
	var width := str(hl_lines.size()).length()
	for i in range(hl_lines.size()):
		var ln := i + 1
		var num := str(ln).lpad(width)
		var body: String = hl_lines[i]
		if highlight.has(ln):
			parts.append("[bgcolor=%s][color=#f9a8d4]%s ▶[/color] %s[/bgcolor]" % [COL_LINE_HL, num, body])
		else:
			parts.append("[color=#475569]%s  [/color] %s" % [num, body])
	_code_rtl.text = "\n".join(parts)


func _make_terminal(text: String) -> PanelContainer:
	var pc := PanelContainer.new()
	pc.add_theme_stylebox_override("panel", UiKit.make_style(Color("#020617"), Color("#14532d"), 10, 1, 12, 10))
	var v := VBoxContainer.new()
	v.add_theme_constant_override("separation", 4)
	pc.add_child(v)
	var head := Label.new()
	head.text = "C:\\yeze> program.exe"
	head.add_theme_font_override("font", UiKit.font_mono)
	head.add_theme_font_size_override("font_size", 12)
	head.add_theme_color_override("font_color", UiKit.COL_MUTED)
	v.add_child(head)
	var lb := Label.new()
	lb.text = text
	lb.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
	lb.add_theme_font_override("font", UiKit.font_mono)
	lb.add_theme_font_size_override("font_size", 14)
	lb.add_theme_color_override("font_color", Color("#4ade80"))
	v.add_child(lb)
	return pc


func _clean_body(src: String) -> String:
	var lines := src.replace("\r\n", "\n").split("\n")
	var out := PackedStringArray()
	var blank_run := 0
	for l in lines:
		var t := l.strip_edges()
		if t == "":
			blank_run += 1
			if blank_run > 1:
				continue
		else:
			blank_run = 0
		out.append(t)
	return "\n".join(out).strip_edges()


# ------------------------------------------------------------------ Layout

func _apply_layout(is_portrait: bool, vp: Vector2) -> void:
	_split.vertical = is_portrait
	if is_portrait:
		_list_panel.custom_minimum_size = Vector2(0, clampf(vp.y * 0.28, 160.0, 280.0))
		_list_panel.size_flags_vertical = Control.SIZE_FILL
		_list_panel.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	else:
		var w := clampf(vp.x * 0.28, 240.0, 360.0)
		_list_panel.custom_minimum_size = Vector2(w, 0)
		_list_panel.size_flags_vertical = Control.SIZE_EXPAND_FILL
		_list_panel.size_flags_horizontal = Control.SIZE_FILL
	_search_edit.placeholder_text = "검색..." if ResponsiveManager.is_compact else "검색: 제목 · 키워드 · 코드 (예: virtual, 템플릿, fopen)"
