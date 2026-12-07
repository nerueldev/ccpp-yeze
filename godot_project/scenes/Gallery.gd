extends Control

signal back_to_hub
signal replay_ending(route_id: String)

var _cg_grid: GridContainer
var _expr_grid: HFlowContainer
var _lightbox: ColorRect
var _lb_img: TextureRect
var _lb_title: Label
var _lb_sub: Label
var _preview_img: TextureRect
var _preview_quote: Label
var _preview_name: Label

const EXPR_QUOTES := {
	"neutral": "{name}, 오늘도 같이 코딩할 준비 됐지?",
	"soft_smile": "천천히 해도 괜찮아. 한 줄씩 같이 읽어보자.",
	"smug": "후훗, 이 정도 문제는 나한테 맡기라구.",
	"tease": "어라~ 방금 세미콜론 빼먹은 거 봤다?",
	"laugh": "아하하! 그 오타 너무 귀엽잖아!",
	"excited": "정답!! 역시 {name}은 최고야!",
	"wink": "이건 우리 둘만 아는 시험 꿀팁이야 ♡",
	"lovestruck": "{name}의 코드는… 왠지 두근거려 ♡",
	"shy": "그, 그렇게 빤히 보면 컴파일이 안 되잖아…",
	"bashful": "칭찬은… 조금만 더 해줘도 돼.",
	"thinking": "음… 이 포인터는 지금 어딜 가리키고 있을까?",
	"focus": "잠깐, 지금 디버깅 중이야. 집중!",
	"determined": "좋아, 이번 단원은 오늘 끝낸다!",
	"proud": "봐봐, 끝까지 해냈잖아. 뿌듯하지?",
	"surprised": "어? 그게 그렇게 동작한다고?",
	"shocked": "배열 인덱스가 10이라고?! 범위 초과야!!",
	"confused": "어라라… 출력이 왜 이렇게 나와…?",
	"puzzled": "이 문법, 어디서 본 것 같은데…?",
	"pout": "흥, 오답노트 안 보면 삐질 거야.",
	"sulk": "…virtual 또 빼먹었지. 몰라.",
	"frustrated": "으으, 같은 실수 세 번째라구!",
	"angry": "free 안 하고 끝내면 진짜 화낸다!",
	"panic": "컴파일 에러 238개?! 으아아악!!",
	"teary": "아깝다… 거의 다 맞았는데…",
	"crying": "흐엉… segmentation fault…",
	"welling": "{name}이 끝까지 해줘서… 나 감동했어.",
	"sleepy": "후아암… 밤샘은 디버깅의 적이야…",
	"dozing": "쿨… 쿨… return 0;…",
	"relieved": "휴, 드디어 빌드 성공이다…!",
	"blank": "…… (메모리 해제됨)",
	"mischief": "히힛, 이 코드에 함정 하나 숨겨놨지롱.",
	"triumph": "보스 격파! 이게 바로 우리 실력이야!",
}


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
	preview_row.add_theme_constant_override("separation", 18)
	sv.add_child(preview_row)

	var pf := Panel.new()
	pf.custom_minimum_size = Vector2(118, 153)
	pf.clip_children = CanvasItem.CLIP_CHILDREN_AND_DRAW
	pf.add_theme_stylebox_override("panel", UiKit.raw_style(Color("#e9e2fb"), Color(0, 0, 0, 0), 8, 0, 0, 0))
	preview_row.add_child(pf)
	_preview_img = TextureRect.new()
	_preview_img.texture = DataLoader.get_yeje_sprite("soft_smile")
	_preview_img.expand_mode = TextureRect.EXPAND_IGNORE_SIZE
	_preview_img.stretch_mode = TextureRect.STRETCH_KEEP_ASPECT_COVERED
	_preview_img.set_anchors_preset(Control.PRESET_FULL_RECT)
	pf.add_child(_preview_img)

	var qv := VBoxContainer.new()
	qv.add_theme_constant_override("separation", 6)
	qv.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	qv.size_flags_vertical = Control.SIZE_SHRINK_CENTER
	preview_row.add_child(qv)
	_preview_name = UiKit.make_caps_label("%d EXPRESSIONS" % DataLoader.EXPRESSIONS.size(), 12, UiKit.COL_PURPLE_SOFT)
	qv.add_child(_preview_name)
	_preview_quote = Label.new()
	_preview_quote.text = "얼굴을 누르면 예제쨩의 표정과 대사를 볼 수 있어요."
	_preview_quote.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
	_preview_quote.add_theme_font_size_override("font_size", 15)
	qv.add_child(_preview_quote)

	_expr_grid = HFlowContainer.new()
	_expr_grid.add_theme_constant_override("h_separation", 8)
	_expr_grid.add_theme_constant_override("v_separation", 8)
	sv.add_child(_expr_grid)

	for e in DataLoader.EXPRESSIONS:
		var eid: String = e[0]
		var elabel: String = e[1]
		var tile := Button.new()
		tile.custom_minimum_size = Vector2(66, 86)
		tile.tooltip_text = elabel
		tile.focus_mode = Control.FOCUS_NONE
		tile.mouse_default_cursor_shape = Control.CURSOR_POINTING_HAND
		for st in ["normal", "hover", "pressed", "hover_pressed", "focus"]:
			var sb := UiKit.raw_style(Color("#e9e2fb") if st == "normal" else Color.WHITE, Color(0, 0, 0, 0), 6, 0, 0, 0)
			tile.add_theme_stylebox_override(st, sb)
		tile.clip_children = CanvasItem.CLIP_CHILDREN_AND_DRAW
		var ti := TextureRect.new()
		ti.texture = DataLoader.get_yeje_sprite(eid)
		ti.expand_mode = TextureRect.EXPAND_IGNORE_SIZE
		ti.stretch_mode = TextureRect.STRETCH_KEEP_ASPECT_COVERED
		ti.set_anchors_preset(Control.PRESET_FULL_RECT)
		ti.mouse_filter = Control.MOUSE_FILTER_IGNORE
		tile.add_child(ti)
		tile.pressed.connect(func():
			SoundManager.play_pet()
			_preview_img.texture = DataLoader.get_yeje_sprite(eid)
			_preview_name.text = elabel
			_preview_quote.text = GameState.personalize(str(EXPR_QUOTES.get(eid, "")))
			var holder := _preview_img.get_parent() as Control
			holder.pivot_offset = holder.size * 0.5
			if eid in ["panic", "shocked", "angry", "frustrated"]:
				UiKit.animate_shake(holder)
			else:
				UiKit.animate_pop(holder)
		)
		_expr_grid.add_child(tile)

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
