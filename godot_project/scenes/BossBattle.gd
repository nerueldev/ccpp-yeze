extends Control

signal back_to_hub
signal open_wrong_note

const CHOICE_PREFIX := ["A", "B", "C", "D", "E", "F"]

const LINES_START := [
	"보스 등장! 침착하게 코드 한 줄씩 따라가 보자. 내가 옆에 있을게 ♡",
	"여기서 밀리면 안 돼! 이번 문제도 트레이스부터 차근차근!",
	"후훗, 이 문제는 시험에 진짜 잘 나오는 유형이야. 집중!",
]
const LINES_CORRECT := [
	"정답! 보스한테 크리티컬 히트 들어갔어 ♡",
	"역시 {name}! 이 기세로 끝까지 가자!",
	"완벽해! 지금 콤보 끊기지 않게 조심해~",
]
const LINES_WRONG := [
	"으앗, 아깝다…! 괜찮아, 오답노트에 저장해 뒀으니까 나중에 꼭 복습하자!",
	"함정에 걸렸네…! 해설 읽고 다음 문제에서 만회하자구!",
	"틀려도 호감도는 안 깎여! 대신 이 포인트는 꼭 기억해 줘 ♡",
]

var _kind: String = "cpp_boss"
var _questions: Array = []
var _idx: int = 0
var _score: int = 0
var _combo: int = 0
var _max_combo: int = 0
var _wrong_this_run: int = 0
var _answered: bool = false
var _result_recorded: bool = false

var _scroll: ScrollContainer
var _battle_root: BoxContainer
var _side_col: VBoxContainer
var _main_col: VBoxContainer
var _boss_title_lbl: Label
var _hp_bar: ProgressBar
var _hp_lbl: Label
var _combo_lbl: Label
var _progress_lbl: Label
var _progress_bar: ProgressBar
var _yeje_frame: Control
var _support_title: Label
var _support_row: BoxContainer
var _yeje_img: TextureRect
var _bubble_lbl: Label
var _tag_row: HBoxContainer
var _question_lbl: Label
var _code_holder: VBoxContainer
var _choices_grid: GridContainer
var _choice_btns: Array[Button] = []
var _explain_panel: PanelContainer
var _explain_title: Label
var _explain_lbl: Label
var _next_btn: Button

var _result_panel: PanelContainer
var _result_box: VBoxContainer


func _ready() -> void:
	_build_ui()
	ResponsiveManager.layout_changed.connect(_apply_layout)
	_apply_layout(ResponsiveManager.is_portrait, ResponsiveManager.viewport_size)


func setup(kind: String) -> void:
	_kind = kind if DataLoader.BOSSES.has(kind) else "cpp_boss"
	_questions = DataLoader.get_boss_questions(_kind)
	_boss_title_lbl.text = "★ " + DataLoader.boss_name(_kind)
	_start_run()


# ------------------------------------------------------------------ UI build

func _build_ui() -> void:
	_scroll = ScrollContainer.new()
	_scroll.set_anchors_preset(Control.PRESET_FULL_RECT)
	_scroll.horizontal_scroll_mode = ScrollContainer.SCROLL_MODE_DISABLED
	add_child(_scroll)

	var margin := MarginContainer.new()
	margin.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	margin.size_flags_vertical = Control.SIZE_EXPAND_FILL
	margin.add_theme_constant_override("margin_left", 16)
	margin.add_theme_constant_override("margin_right", 16)
	margin.add_theme_constant_override("margin_top", 14)
	margin.add_theme_constant_override("margin_bottom", 22)
	_scroll.add_child(margin)

	var outer := VBoxContainer.new()
	outer.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	outer.add_theme_constant_override("separation", 14)
	margin.add_child(outer)

	_battle_root = BoxContainer.new()
	_battle_root.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	_battle_root.add_theme_constant_override("separation", 16)
	outer.add_child(_battle_root)

	_build_side_column()
	_build_main_column()

	_result_panel = PanelContainer.new()
	_result_panel.visible = false
	_result_panel.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	_result_panel.add_theme_stylebox_override(
		"panel", UiKit.make_style(Color(0.055, 0.05, 0.095, 0.96), UiKit.COL_GOLD, 18, 2, 22, 20)
	)
	outer.add_child(_result_panel)

	_result_box = VBoxContainer.new()
	_result_box.add_theme_constant_override("separation", 12)
	_result_panel.add_child(_result_box)


func _build_side_column() -> void:
	_side_col = VBoxContainer.new()
	_side_col.custom_minimum_size = Vector2(300, 0)
	_side_col.add_theme_constant_override("separation", 12)
	_battle_root.add_child(_side_col)

	# Boss status card
	var boss_card := PanelContainer.new()
	boss_card.add_theme_stylebox_override(
		"panel", UiKit.make_style(Color(0.16, 0.05, 0.12, 0.95), UiKit.COL_DANGER, 16, 2, 14, 12)
	)
	_side_col.add_child(boss_card)

	var bv := VBoxContainer.new()
	bv.add_theme_constant_override("separation", 8)
	boss_card.add_child(bv)

	var top := HBoxContainer.new()
	bv.add_child(top)
	_boss_title_lbl = UiKit.make_section_label("★ 최종 보스", 17, Color("#fecdd3"))
	_boss_title_lbl.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	top.add_child(_boss_title_lbl)
	_hp_lbl = Label.new()
	_hp_lbl.add_theme_font_override("font", UiKit.font_bold)
	_hp_lbl.add_theme_font_size_override("font_size", 13)
	_hp_lbl.add_theme_color_override("font_color", UiKit.COL_DANGER)
	top.add_child(_hp_lbl)

	_hp_bar = ProgressBar.new()
	_hp_bar.min_value = 0
	_hp_bar.max_value = 100
	_hp_bar.value = 100
	_hp_bar.show_percentage = false
	_hp_bar.custom_minimum_size = Vector2(0, 16)
	_hp_bar.add_theme_stylebox_override("fill", UiKit.make_style(UiKit.COL_DANGER, Color(0, 0, 0, 0), 99, 0, 0, 0))
	bv.add_child(_hp_bar)

	var stat_row := HBoxContainer.new()
	stat_row.add_theme_constant_override("separation", 8)
	bv.add_child(stat_row)
	_progress_lbl = Label.new()
	_progress_lbl.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	_progress_lbl.add_theme_font_size_override("font_size", 13)
	_progress_lbl.add_theme_color_override("font_color", UiKit.COL_TEXT)
	stat_row.add_child(_progress_lbl)
	_combo_lbl = Label.new()
	_combo_lbl.add_theme_font_override("font", UiKit.font_bold)
	_combo_lbl.add_theme_font_size_override("font_size", 14)
	_combo_lbl.add_theme_color_override("font_color", UiKit.COL_GOLD)
	stat_row.add_child(_combo_lbl)

	_progress_bar = ProgressBar.new()
	_progress_bar.min_value = 0
	_progress_bar.max_value = 15
	_progress_bar.show_percentage = false
	_progress_bar.custom_minimum_size = Vector2(0, 8)
	_progress_bar.add_theme_stylebox_override("fill", UiKit.make_style(UiKit.COL_PURPLE, Color(0, 0, 0, 0), 99, 0, 0, 0))
	bv.add_child(_progress_bar)

	# Yeje-chan card
	var yeje_card := PanelContainer.new()
	yeje_card.add_theme_stylebox_override(
		"panel", UiKit.make_style(Color(0.055, 0.05, 0.095, 0.94), UiKit.COL_PURPLE, 18, 2, 14, 14)
	)
	_side_col.add_child(yeje_card)

	var yv := VBoxContainer.new()
	yv.add_theme_constant_override("separation", 10)
	yeje_card.add_child(yv)
	_support_title = UiKit.make_section_label("C++ 예제쨩 ♡ 서포트 중", 15, UiKit.COL_PURPLE_SOFT)
	yv.add_child(_support_title)

	# Face and speech: stacked beside the question on wide screens, side by
	# side on a phone so the question stays on the first screen.
	_support_row = BoxContainer.new()
	_support_row.vertical = true
	_support_row.add_theme_constant_override("separation", 10)
	yv.add_child(_support_row)

	_yeje_img = TextureRect.new()
	_yeje_img.texture = DataLoader.get_yeje_sprite("determined")
	_yeje_frame = UiKit.make_face_frame(_yeje_img, Vector2(140, 182))
	_support_row.add_child(_yeje_frame)

	var bubble := PanelContainer.new()
	bubble.add_theme_stylebox_override("panel", UiKit.make_style(UiKit.COL_CODE_BG, UiKit.COL_BORDER, 12, 1, 12, 10))
	bubble.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	bubble.size_flags_vertical = Control.SIZE_SHRINK_CENTER
	_support_row.add_child(bubble)
	_bubble_lbl = Label.new()
	_bubble_lbl.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
	_bubble_lbl.add_theme_font_size_override("font_size", 13)
	bubble.add_child(_bubble_lbl)


func _build_main_column() -> void:
	_main_col = VBoxContainer.new()
	_main_col.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	_main_col.add_theme_constant_override("separation", 12)
	_battle_root.add_child(_main_col)

	var q_card := PanelContainer.new()
	q_card.add_theme_stylebox_override(
		"panel", UiKit.make_style(Color(0.055, 0.05, 0.095, 0.95), UiKit.COL_BORDER, 16, 1, 16, 14)
	)
	_main_col.add_child(q_card)

	var qv := VBoxContainer.new()
	qv.add_theme_constant_override("separation", 10)
	q_card.add_child(qv)

	_tag_row = HBoxContainer.new()
	_tag_row.add_theme_constant_override("separation", 6)
	qv.add_child(_tag_row)

	_question_lbl = UiKit.make_section_label("", 18, Color.WHITE)
	qv.add_child(_question_lbl)

	_code_holder = VBoxContainer.new()
	qv.add_child(_code_holder)

	_choices_grid = GridContainer.new()
	_choices_grid.columns = 2
	_choices_grid.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	_choices_grid.add_theme_constant_override("h_separation", 10)
	_choices_grid.add_theme_constant_override("v_separation", 10)
	_main_col.add_child(_choices_grid)

	_explain_panel = PanelContainer.new()
	_explain_panel.visible = false
	_main_col.add_child(_explain_panel)

	var ev := VBoxContainer.new()
	ev.add_theme_constant_override("separation", 8)
	_explain_panel.add_child(ev)
	_explain_title = UiKit.make_section_label("", 16, UiKit.COL_MINT)
	ev.add_child(_explain_title)
	_explain_lbl = Label.new()
	_explain_lbl.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
	_explain_lbl.add_theme_font_size_override("font_size", 14)
	ev.add_child(_explain_lbl)

	_next_btn = Button.new()
	_next_btn.custom_minimum_size = Vector2(0, 46)
	UiKit.style_accent_button(_next_btn, UiKit.COL_PURPLE)
	_next_btn.pressed.connect(_on_next_pressed)
	ev.add_child(_next_btn)


# ------------------------------------------------------------------ Flow

func _start_run() -> void:
	_idx = 0
	_score = 0
	_combo = 0
	_max_combo = 0
	_wrong_this_run = 0
	_result_recorded = false
	_battle_root.visible = true
	_result_panel.visible = false
	_hp_bar.value = 100
	_progress_bar.max_value = maxi(1, _questions.size())
	_set_yeje("determined", LINES_START[0])
	if _questions.is_empty():
		_question_lbl.text = "보스전 문제 데이터를 불러오지 못했어요."
		_choices_grid.visible = false
		_update_status()
		return
	_choices_grid.visible = true
	_show_question()


func _total() -> int:
	return _questions.size()


func _show_question() -> void:
	_answered = false
	_explain_panel.visible = false
	var q: Dictionary = _questions[_idx]

	for c in _tag_row.get_children():
		c.queue_free()
	_tag_row.add_child(UiKit.make_badge("Q%d" % (_idx + 1), Color("#4c0519"), Color("#fecdd3")))
	var tag_txt: String = str(q.get("tag", ""))
	if tag_txt != "":
		_tag_row.add_child(UiKit.make_badge(tag_txt, Color("#1e1b4b"), UiKit.COL_PURPLE_SOFT))

	_question_lbl.text = UiKit.strip_bbcode(str(q.get("question", "")))

	for c in _code_holder.get_children():
		c.queue_free()
	var code_txt: String = str(q.get("code", ""))
	_code_holder.visible = code_txt.strip_edges() != ""
	if _code_holder.visible:
		_code_holder.add_child(UiKit.make_code_view(code_txt, 14))

	for b in _choice_btns:
		b.queue_free()
	_choice_btns.clear()
	var choices: Array = q.get("choices", [])
	for i in range(choices.size()):
		var btn := Button.new()
		var prefix: String = CHOICE_PREFIX[i] if i < CHOICE_PREFIX.size() else str(i + 1)
		btn.text = "%s.  %s" % [prefix, str(choices[i])]
		btn.alignment = HORIZONTAL_ALIGNMENT_LEFT
		btn.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
		btn.custom_minimum_size = Vector2(0, 52)
		btn.size_flags_horizontal = Control.SIZE_EXPAND_FILL
		btn.add_theme_font_size_override("font_size", 15)
		UiKit.style_choice_button(btn, "idle")
		btn.pressed.connect(func(): _on_choice(i))
		_choices_grid.add_child(btn)
		_choice_btns.append(btn)

	if _idx > 0:
		_set_yeje(["focus", "determined", "smug", "thinking"][_idx % 4], LINES_START[_idx % LINES_START.size()])
	_update_status()
	_scroll.scroll_vertical = 0


func _on_choice(chosen: int) -> void:
	if _answered or _idx >= _total():
		return
	_answered = true
	var q: Dictionary = _questions[_idx]
	var answer: int = int(q.get("answer_index", 0))
	var ok := chosen == answer
	var qid: String = str(q.get("id", ""))

	for i in range(_choice_btns.size()):
		var b: Button = _choice_btns[i]
		b.disabled = true
		if i == answer:
			UiKit.style_choice_button(b, "correct")
		elif i == chosen:
			UiKit.style_choice_button(b, "wrong")

	# Records progress; wrong answers go to WrongNote without affection penalty.
	GameState.record_quiz_answer(qid, chosen, ok)

	var expl: String = str(q.get("explanation", ""))
	if ok:
		_score += 1
		_combo += 1
		_max_combo = maxi(_max_combo, _combo)
		SoundManager.play_good()
		var line: String = str(q.get("npc_correct", ""))
		if line == "":
			line = LINES_CORRECT[_score % LINES_CORRECT.size()]
		if _combo >= 3:
			line = "%d 콤보!! " % _combo + line
		_set_yeje(["excited", "triumph", "proud", "laugh"][_score % 4], line)
		UiKit.react_face(_yeje_img, "excited")
		_explain_title.text = "✓ 정답! 보스에게 데미지!"
		_explain_title.add_theme_color_override("font_color", UiKit.COL_MINT)
		_explain_panel.add_theme_stylebox_override(
			"panel", UiKit.make_style(Color("#052e2b"), UiKit.COL_MINT, 14, 2, 16, 14)
		)
		_animate_hp()
	else:
		_combo = 0
		_wrong_this_run += 1
		SoundManager.play_bad()
		var wline: String = str(q.get("npc_wrong", ""))
		if wline == "":
			wline = LINES_WRONG[_wrong_this_run % LINES_WRONG.size()]
		var wex: String = ["teary", "welling", "pout", "surprised"][_wrong_this_run % 4]
		_set_yeje(wex, wline)
		UiKit.react_face(_yeje_img, "shocked" if wex == "surprised" else wex)
		var ans_txt: String = str(q.get("answer_text", ""))
		if ans_txt == "":
			var choices: Array = q.get("choices", [])
			if answer >= 0 and answer < choices.size():
				ans_txt = str(choices[answer])
		_explain_title.text = "[X] 오답… 정답은 %s (오답노트에 저장됨)" % ans_txt
		_explain_title.add_theme_color_override("font_color", UiKit.COL_DANGER)
		_explain_panel.add_theme_stylebox_override(
			"panel", UiKit.make_style(Color("#2a0a16"), UiKit.COL_DANGER, 14, 2, 16, 14)
		)

	_explain_lbl.text = UiKit.strip_bbcode(expl) if expl != "" else "해설이 없는 문제예요."
	_next_btn.text = "다음 문제 ▶" if _idx + 1 < _total() else "결과 보기 ★"
	_explain_panel.visible = true
	UiKit.animate_pop(_explain_panel)
	_update_status()


func _on_next_pressed() -> void:
	if not _answered:
		return
	SoundManager.play_next()
	_idx += 1
	if _idx >= _total():
		_show_result()
	else:
		_show_question()


func _animate_hp() -> void:
	var total := maxi(1, _total())
	var target := 100.0 * float(total - _score) / float(total)
	var tw := create_tween().set_trans(Tween.TRANS_CUBIC).set_ease(Tween.EASE_OUT)
	tw.tween_property(_hp_bar, "value", target, 0.45)
	_hp_bar.modulate = Color(1.6, 1.6, 1.6)
	var flash := create_tween()
	flash.tween_property(_hp_bar, "modulate", Color.WHITE, 0.35)


func _update_status() -> void:
	var total := _total()
	var shown: int = mini(_idx + 1, maxi(1, total))
	_progress_lbl.text = "문제 %d / %d  ·  정답 %d" % [shown, total, _score]
	_progress_bar.value = _idx + (1 if _answered else 0)
	_combo_lbl.text = "★ %d 콤보" % _combo if _combo > 0 else "콤보 0"
	var hp_pct := 100
	if total > 0:
		hp_pct = int(round(100.0 * float(total - _score) / float(total)))
	_hp_lbl.text = "HP %d%%" % hp_pct


func _set_yeje(mood: String, text: String) -> void:
	_yeje_img.texture = DataLoader.get_yeje_sprite(mood)
	_bubble_lbl.text = UiKit.strip_bbcode(GameState.personalize(text))


# ------------------------------------------------------------------ Result

func _rank_for(score: int, total: int) -> String:
	if total <= 0:
		return "C"
	var ratio := float(score) / float(total)
	if ratio >= 0.93:
		return "S"
	if ratio >= 0.8:
		return "A"
	if ratio >= 0.6:
		return "B"
	return "C"


func _show_result() -> void:
	var total := _total()
	var prev_best := int(GameState.boss_best.get(_kind, 0))
	if not _result_recorded:
		_result_recorded = true
		GameState.record_boss_score(_kind, _score, total)

	_battle_root.visible = false
	_result_panel.visible = true
	for c in _result_box.get_children():
		c.queue_free()

	var rank := _rank_for(_score, total)
	var rank_col := UiKit.COL_GOLD
	match rank:
		"S":
			rank_col = UiKit.COL_GOLD
		"A":
			rank_col = UiKit.COL_MINT
		"B":
			rank_col = UiKit.COL_SKY
		_:
			rank_col = UiKit.COL_PINK

	var mood := ("triumph" if rank == "S" else "proud") if rank in ["S", "A"] else ("relieved" if rank == "B" else "teary")
	var top := BoxContainer.new()
	top.vertical = ResponsiveManager.is_portrait
	top.add_theme_constant_override("separation", 16)
	_result_box.add_child(top)

	var img := TextureRect.new()
	img.texture = DataLoader.get_yeje_sprite(mood)
	top.add_child(UiKit.make_face_frame(img, Vector2(140, 182)))

	var info := VBoxContainer.new()
	info.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	info.add_theme_constant_override("separation", 8)
	top.add_child(info)

	var boss_name := DataLoader.boss_name(_kind)
	info.add_child(UiKit.make_section_label("%s 결과" % boss_name, 20, Color.WHITE))

	var rank_lbl := Label.new()
	rank_lbl.text = "RANK %s" % rank
	rank_lbl.add_theme_font_override("font", UiKit.font_bold)
	rank_lbl.add_theme_font_size_override("font_size", 52)
	rank_lbl.add_theme_color_override("font_color", rank_col)
	info.add_child(rank_lbl)

	var score_lbl := UiKit.make_section_label("점수 %d / %d  ·  최대 콤보 %d" % [_score, total, _max_combo], 18, UiKit.COL_TEXT)
	info.add_child(score_lbl)

	var best_now := int(GameState.boss_best.get(_kind, 0))
	var best_txt := "최고 기록 %d / %d" % [best_now, total]
	if _score > prev_best:
		best_txt += "  ★ 신기록!"
	var best_lbl := Label.new()
	best_lbl.text = best_txt
	best_lbl.add_theme_font_size_override("font_size", 14)
	best_lbl.add_theme_color_override("font_color", UiKit.COL_GOLD)
	info.add_child(best_lbl)

	var comment := Label.new()
	comment.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
	comment.add_theme_font_size_override("font_size", 14)
	match rank:
		"S":
			comment.text = "완벽 그 자체! 이 실력이면 시험도 예외 없이 A+이야 ♡"
		"A":
			comment.text = "대단해! 조금만 더 다듬으면 S랭크도 금방이야. 틀린 문제만 오답노트로 확인하자!"
		"B":
			comment.text = "좋은 흐름이야! 오답노트에서 틀린 문제를 다시 풀면 확 올라갈 거야."
		_:
			comment.text = "괜찮아, 보스는 원래 강한 법이야! 오답노트로 복습하고 다시 도전하자 ♡ (호감도는 그대로야!)"
	info.add_child(comment)

	if total > 0 and float(_score) / float(total) >= 0.7:
		var unlock_lbl := Label.new()
		unlock_lbl.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
		unlock_lbl.add_theme_font_size_override("font_size", 13)
		unlock_lbl.add_theme_color_override("font_color", UiKit.COL_MINT)
		var unlock_route := str(DataLoader.get_route(DataLoader.boss_route(_kind)).get("code", ""))
		unlock_lbl.text = "★ 70%% 이상 달성! %s 루트 클리어 & 추억 CG 해금 조건 충족!" % unlock_route
		info.add_child(unlock_lbl)

	if _wrong_this_run > 0:
		var wrong_lbl := Label.new()
		wrong_lbl.text = "이번 보스전에서 틀린 %d문제가 오답노트에 저장됐어요." % _wrong_this_run
		wrong_lbl.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
		wrong_lbl.add_theme_font_size_override("font_size", 13)
		wrong_lbl.add_theme_color_override("font_color", UiKit.COL_MUTED)
		info.add_child(wrong_lbl)

	var btn_row := HFlowContainer.new()
	btn_row.add_theme_constant_override("h_separation", 10)
	btn_row.add_theme_constant_override("v_separation", 10)
	_result_box.add_child(btn_row)

	var b_retry := Button.new()
	b_retry.text = "↺ 다시 도전"
	b_retry.custom_minimum_size = Vector2(150, 46)
	UiKit.style_accent_button(b_retry, UiKit.COL_PURPLE)
	b_retry.pressed.connect(func():
		SoundManager.play_next()
		_start_run()
	)
	btn_row.add_child(b_retry)

	var b_wrong := Button.new()
	b_wrong.text = "◆ 오답노트 (%d)" % GameState.wrong_ids.size()
	b_wrong.custom_minimum_size = Vector2(150, 46)
	UiKit.style_accent_button(b_wrong, UiKit.COL_PURPLE_DEEP)
	b_wrong.pressed.connect(func():
		SoundManager.play_click()
		open_wrong_note.emit()
	)
	btn_row.add_child(b_wrong)

	var b_hub := Button.new()
	b_hub.text = " 허브로"
	b_hub.custom_minimum_size = Vector2(150, 46)
	b_hub.pressed.connect(func():
		SoundManager.play_click()
		back_to_hub.emit()
	)
	btn_row.add_child(b_hub)

	if rank in ["S", "A"]:
		SoundManager.play_unlock()
	else:
		SoundManager.play_good()
	UiKit.animate_pop(_result_panel)
	_scroll.scroll_vertical = 0


# ------------------------------------------------------------------ Layout

func _apply_layout(is_portrait: bool, _vp: Vector2) -> void:
	_battle_root.vertical = is_portrait
	_side_col.custom_minimum_size = Vector2(0 if is_portrait else 300, 0)
	_yeje_frame.custom_minimum_size = Vector2(64, 84) if is_portrait else Vector2(140, 182)
	_support_row.vertical = not is_portrait
	_support_title.visible = not is_portrait
	_choices_grid.columns = 1 if (is_portrait or ResponsiveManager.is_compact) else 2
	for c in _result_box.get_children():
		if c.get_class() == "BoxContainer":
			(c as BoxContainer).vertical = is_portrait
