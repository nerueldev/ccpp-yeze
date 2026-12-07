extends VBoxContainer

signal npc_react(mood: String, text: String)

var _root_vb: VBoxContainer
var _sim_id: String = ""
var _state: Dictionary = {}
var _vec_timer: Timer


func _ready() -> void:
	size_flags_horizontal = Control.SIZE_EXPAND_FILL
	add_theme_constant_override("separation", 12)
	_root_vb = self

	_vec_timer = Timer.new()
	_vec_timer.one_shot = true
	add_child(_vec_timer)


func load_simulator(sim_id: String, spec: Dictionary = {}) -> void:
	_sim_id = sim_id
	_state.clear()
	if _vec_timer != null:
		_vec_timer.stop()
	for c in get_children():
		if c != _vec_timer:
			c.queue_free()

	if str(spec.get("kind", "")) == "trace":
		_build_trace(spec)
		return
	match sim_id:
		"c_static": _build_c_static()
		"c_bsearch": _build_c_bsearch()
		"c_ptr_ops": _build_c_ptr_ops()
		"c_swap_dptr": _build_c_swap_dptr()
		"c_str_null": _build_c_str_null()
		"c_union_bj": _build_c_union_bj()
		"c_feof": _build_c_feof()
		"c_fseek": _build_c_fseek()
		"c_linked_list": _build_c_linked_list()
		"cpp_operator": _build_cpp_operator()
		"cpp_inherit": _build_cpp_inherit()
		"cpp_virtual": _build_cpp_virtual()
		"cpp_vector": _build_cpp_vector()
		"cpp_stream": _build_cpp_stream()
		"cpp_exception": _build_cpp_exception()
		_:
			var lb := Label.new()
			lb.text = "준비된 시뮬레이터가 없습니다: " + sim_id
			_root_vb.add_child(lb)


func _make_card(title: String, subtitle: String = "") -> VBoxContainer:
	var pc := PanelContainer.new()
	pc.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	pc.add_theme_stylebox_override("panel", UiKit.make_style(Color(0.055, 0.05, 0.095, 0.94), UiKit.COL_BORDER, 14, 1, 14, 12))
	_root_vb.add_child(pc)

	var vb := VBoxContainer.new()
	vb.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	vb.add_theme_constant_override("separation", 10)
	pc.add_child(vb)

	vb.add_child(UiKit.make_section_label(title, 16, UiKit.COL_TEXT))
	if subtitle != "":
		var sub := Label.new()
		sub.text = subtitle
		sub.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART
		sub.add_theme_font_size_override("font_size", 13)
		sub.add_theme_color_override("font_color", UiKit.COL_MUTED)
		vb.add_child(sub)
	return vb


func _make_log(initial_text: String = "") -> RichTextLabel:
	var pc := PanelContainer.new()
	pc.add_theme_stylebox_override("panel", UiKit.make_style(UiKit.COL_CODE_BG, Color("#263056"), 10, 1, 12, 10))
	var rtl := RichTextLabel.new()
	rtl.bbcode_enabled = true
	rtl.fit_content = true
	rtl.scroll_active = false
	rtl.add_theme_font_override("normal_font", UiKit.font_mono)
	rtl.add_theme_font_size_override("normal_font_size", 13)
	rtl.text = initial_text
	pc.add_child(rtl)
	return rtl


func _attach_log(parent: VBoxContainer, initial_text: String = "") -> RichTextLabel:
	var rtl := _make_log(initial_text)
	parent.add_child(rtl.get_parent())
	return rtl


func _make_cell(top_txt: String, val_txt: String, bot_txt: String, border: Color = UiKit.COL_BORDER, bg: Color = UiKit.COL_SURFACE_ALT, min_w: int = 76) -> PanelContainer:
	var pc := PanelContainer.new()
	pc.custom_minimum_size = Vector2(min_w, 72)
	pc.add_theme_stylebox_override("panel", UiKit.make_style(bg, border, 10, 2, 8, 6))
	var vb := VBoxContainer.new()
	vb.alignment = BoxContainer.ALIGNMENT_CENTER
	vb.add_theme_constant_override("separation", 2)
	pc.add_child(vb)

	var l1 := Label.new()
	l1.text = top_txt
	l1.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	l1.add_theme_font_size_override("font_size", 11)
	l1.add_theme_color_override("font_color", UiKit.COL_MUTED)
	vb.add_child(l1)

	var l2 := Label.new()
	l2.text = val_txt
	l2.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	l2.add_theme_font_override("font", UiKit.font_mono)
	l2.add_theme_font_size_override("font_size", 16)
	l2.add_theme_color_override("font_color", Color.WHITE)
	vb.add_child(l2)

	var l3 := Label.new()
	l3.text = bot_txt
	l3.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	l3.add_theme_font_size_override("font_size", 11)
	l3.add_theme_color_override("font_color", UiKit.COL_PURPLE_SOFT)
	vb.add_child(l3)
	return pc


func _btn_row(parent: VBoxContainer) -> HFlowContainer:
	var f := HFlowContainer.new()
	f.add_theme_constant_override("h_separation", 8)
	f.add_theme_constant_override("v_separation", 8)
	parent.add_child(f)
	return f


func _add_btn(parent: Control, label: String, cb: Callable, accent: Color = Color(0, 0, 0, 0)) -> Button:
	var b := Button.new()
	b.text = label
	b.custom_minimum_size = Vector2(0, 40)
	if accent.a > 0.01:
		UiKit.style_accent_button(b, UiKit.COL_PURPLE_DEEP)
	b.pressed.connect(cb)
	parent.add_child(b)
	return b


# ==================== 1. C STATIC + PRINT_BIN ====================
func _build_c_static() -> void:
	_state = {"calls": 0, "s": 0, "bin_step": 0}
	var c1 := _make_card("◈ 시뮬레이터 1A: static 지역변수 vs auto 지역변수", "sub()를 여러 번 호출하며 데이터 영역(유지)과 스택 영역(매번 리셋)의 차이를 확인하세요.")
	var r1 := _btn_row(c1)
	var mem1 := HFlowContainer.new()
	mem1.add_theme_constant_override("h_separation", 10)
	mem1.add_theme_constant_override("v_separation", 8)
	c1.add_child(mem1)
	var log1 := _attach_log(c1, "▶ sub() 호출 버튼을 눌러보세요!")

	var draw_s1 := func():
		for ch in mem1.get_children():
			ch.queue_free()
		mem1.add_child(_make_cell("데이터 영역(유지)", str(_state["s"]), "static int s", UiKit.COL_MINT, Color("#064e3b"), 126))
		mem1.add_child(_make_cell("스택 영역(리셋)", "0→1→소멸" if int(_state["calls"]) > 0 else "-", "auto int a", UiKit.COL_BORDER, UiKit.COL_SURFACE_ALT, 126))

	draw_s1.call()
	_add_btn(r1, "▶ sub() 호출하기", func():
		SoundManager.play_good()
		var cur_s: int = int(_state["s"])
		_state["calls"] = int(_state["calls"]) + 1
		_state["s"] = cur_s + 1
		draw_s1.call()
		log1.text += "\n[%d회 호출] 출력: \"%d-0 \" (종료 후 static s=%d 유지, auto a 소멸!)" % [_state["calls"], cur_s, _state["s"]]
		npc_react.emit("happy", "%d번째 호출! static s는 이전 값(%d)을 기억해서 1씩 늘어나지만, auto a는 매번 0으로 리셋돼!" % [_state["calls"], cur_s])
	, UiKit.COL_PURPLE)
	_add_btn(r1, "↺ 초기화", func():
		SoundManager.play_click()
		_state["calls"] = 0
		_state["s"] = 0
		draw_s1.call()
		log1.text = "▶ sub() 호출 버튼을 눌러보세요!"
	)

	var c2 := _make_card("◈ 시뮬레이터 1B: 재귀 함수 print_bin(9) 스택 추적", "재귀 호출 뒤에 printf가 있으면 끝까지 내려갔다가 올라오면서 역순(1001)으로 출력됩니다.")
	var r2 := _btn_row(c2)
	var log2 := _attach_log(c2, "초기: print_bin(9) 호출 대기 중...")
	var steps := [
		"① print_bin(9) 진입 → 9>0 참 → print_bin(4) 먼저 호출 (아직 출력 X)",
		"② print_bin(4) 진입 → 4>0 참 → print_bin(2) 먼저 호출",
		"③ print_bin(2) 진입 → 2>0 참 → print_bin(1) 먼저 호출",
		"④ print_bin(1) 진입 → 1>0 참 → print_bin(0) 먼저 호출",
		"⑤ print_bin(0) 진입 → 0>0 거짓! 스택 복귀 시작!",
		"⑥ print_bin(1) 복귀 → 1 % 2 = '1' 출력!",
		"⑦ print_bin(2) 복귀 → 2 % 2 = '0' 출력! (누적: 10)",
		"⑧ print_bin(4) 복귀 → 4 % 2 = '0' 출력! (누적: 100)",
		"⑨ print_bin(9) 복귀 → 9 % 2 = '1' 출력! ★ 최종 결과: 1001 ★"
	]
	_add_btn(r2, "▶ 다음 재귀 스텝", func():
		var st := mini(steps.size(), int(_state["bin_step"]) + 1)
		_state["bin_step"] = st
		log2.text = "\n".join(steps.slice(0, st))
		if st == steps.size():
			SoundManager.play_good()
			npc_react.emit("happy", "짜잔! 재귀 호출 뒤에 printf가 있어서 복귀하며 거꾸로 1001이 출력됐어! ♡")
		else:
			SoundManager.play_next()
	, Color("#059669"))
	_add_btn(r2, "↺ 리셋", func():
		SoundManager.play_click()
		_state["bin_step"] = 0
		log2.text = "초기: print_bin(9) 호출 대기 중..."
	)


# ==================== 2. C BINARY SEARCH ====================
func _build_c_bsearch() -> void:
	var arr := [2, 6, 11, 13, 18, 20, 22, 27, 29, 30, 34, 38, 41, 42, 45, 47]
	_state = {"low": 0, "high": 15, "mid": -1, "done": false, "step": 0}
	var c := _make_card("◈ 시뮬레이터 2: 이진탐색 (key = 34) 실시간 추적기", "low, mid, high 범위가 매 스텝마다 절반씩 좁혀지는 과정을 확인하세요.")
	var row := _btn_row(c)
	var grid := HFlowContainer.new()
	grid.add_theme_constant_override("h_separation", 6)
	grid.add_theme_constant_override("v_separation", 6)
	c.add_child(grid)
	var log := _attach_log(c, "목표 key = 34 | 시작 범위: low=0, high=15")

	var draw_arr := func():
		for ch in grid.get_children():
			ch.queue_free()
		var lo: int = int(_state["low"])
		var hi: int = int(_state["high"])
		var md: int = int(_state["mid"])
		for i in range(arr.size()):
			var in_r := i >= lo and i <= hi
			var is_m := i == md
			var border := UiKit.COL_MINT if (is_m and arr[i] == 34) else (UiKit.COL_GOLD if is_m else (UiKit.COL_BORDER if in_r else Color("#1e293b")))
			var bg := Color("#064e3b") if (is_m and arr[i] == 34) else (Color("#422006") if is_m else (UiKit.COL_SURFACE_ALT if in_r else Color("#0b0f1d")))
			var top_t := "mid" if is_m else "[%d]" % i
			grid.add_child(_make_cell(top_t, str(arr[i]), "★" if (is_m and arr[i] == 34) else "", border, bg, 54))

	draw_arr.call()
	_add_btn(row, "▶ 다음 탐색 스텝", func():
		if bool(_state["done"]):
			return
		_state["step"] = int(_state["step"]) + 1
		var lo: int = int(_state["low"])
		var hi: int = int(_state["high"])
		var md := int((lo + hi) / 2)
		_state["mid"] = md
		var val: int = arr[md]
		if val == 34:
			_state["done"] = true
			SoundManager.play_good()
			log.text += "\n[%d회] [%d..%d] mid=%d, list[%d]=34 == 34 → ★ 탐색 성공! 인덱스 10 반환 ★" % [_state["step"], lo, hi, md, md]
			npc_react.emit("happy", "4번 만에 인덱스 10에서 34를 찾았어! 정렬된 배열이라 절반씩 잘라내니까 엄청 빠르지? ♡")
		elif 34 > val:
			SoundManager.play_next()
			log.text += "\n[%d회] [%d..%d] mid=%d, list[%d]=%d < 34 → 오른쪽! low=%d" % [_state["step"], lo, hi, md, md, val, md + 1]
			_state["low"] = md + 1
		else:
			SoundManager.play_next()
			log.text += "\n[%d회] [%d..%d] mid=%d, list[%d]=%d > 34 → 왼쪽! high=%d" % [_state["step"], lo, hi, md, md, val, md - 1]
			_state["high"] = md - 1
		draw_arr.call()
	, UiKit.COL_PURPLE)
	_add_btn(row, "↺ 리셋", func():
		SoundManager.play_click()
		_state = {"low": 0, "high": 15, "mid": -1, "done": false, "step": 0}
		log.text = "목표 key = 34 | 시작 범위: low=0, high=15"
		draw_arr.call()
	)


# ==================== 3. C POINTER *p++ 4 OPS ====================
func _build_c_ptr_ops() -> void:
	_state = {"a": [10, 20, 30, 40, 50], "p": 0, "v": "-", "changed": -1}
	var c := _make_card("◈ 시뮬레이터 3: ★ *p++ / (*p)++ / *++p / ++*p 라이브 메모리 ★", "화살표 p가 이동하는지 vs 상자 숫자가 +1 되는지 직접 눌러 확인하세요!")
	var row := _btn_row(c)
	var mem := HFlowContainer.new()
	mem.add_theme_constant_override("h_separation", 8)
	mem.add_theme_constant_override("v_separation", 8)
	c.add_child(mem)
	var log := _attach_log(c, "초기 상태: p = a (a[0] 가리킴), v = 미정 | 버튼을 눌러보세요!")

	var draw_mem := func():
		for ch in mem.get_children():
			ch.queue_free()
		var a: Array = _state["a"]
		var p: int = int(_state["p"])
		var chg: int = int(_state["changed"])
		for i in range(a.size()):
			var is_p := (i == p)
			var is_c := (i == chg)
			var bcol := UiKit.COL_MINT if is_p else (UiKit.COL_GOLD if is_c else UiKit.COL_BORDER)
			var bg := Color("#064e3b") if is_p else (Color("#422006") if is_c else UiKit.COL_SURFACE_ALT)
			var top_t := "▼ p (a+%d)" % i if is_p else "0x%d" % (1000 + i * 4)
			mem.add_child(_make_cell(top_t, str(a[i]), "a[%d]" % i, bcol, bg, 86))
		mem.add_child(_make_cell("결과 변수", str(_state["v"]), "int v", UiKit.COL_GOLD, Color("#1e1b4b"), 86))

	var run_op := func(op: int):
		var a: Array = _state["a"]
		var p: int = int(_state["p"])
		_state["changed"] = -1
		if op == 1:
			if p >= 4:
				SoundManager.play_bad()
				npc_react.emit("error", "잠깐!! a[4] 끝이라 더 이동하면 배열 밖(UB)으로 나가! 리셋해 줘!")
				return
			_state["v"] = a[p]
			_state["p"] = p + 1
			SoundManager.play_next()
			log.text = "실행: v = *p++;\n① 현재 *p(%d)를 v에 대입 → ② 화살표 p가 a[%d]로 이동! (배열 값 변화 없음)" % [_state["v"], _state["p"]]
			npc_react.emit("explain", "v = *p++! 값 %d를 먼저 꺼내고, 화살표 p가 다음 칸 a[%d]로 이동했어!" % [_state["v"], _state["p"]])
		elif op == 2:
			_state["v"] = a[p]
			a[p] = int(a[p]) + 1
			_state["changed"] = p
			SoundManager.play_good()
			log.text = "실행: v = (*p)++;\n① 현재 *p(%d)를 v에 대입 → ② p는 그대로! a[%d] 값만 %d(+1)로 증가!" % [_state["v"], p, a[p]]
			npc_react.emit("happy", "v = (*p)++! 괄호 덕분에 화살표는 가만히 있고 상자 속 값만 %d로 +1 됐어!" % a[p])
		elif op == 3:
			if p >= 4:
				SoundManager.play_bad()
				npc_react.emit("error", "잠깐!! 배열 끝이라 더 오른쪽으로 못 가! 리셋해 줘!")
				return
			_state["p"] = p + 1
			_state["v"] = a[_state["p"]]
			SoundManager.play_next()
			log.text = "실행: v = *++p;\n① 화살표 p를 먼저 a[%d]로 이동 → ② 이동한 칸의 값(%d)을 v에 대입!" % [_state["p"], _state["v"]]
			npc_react.emit("default", "v = *++p! 전위 ++p가 먼저 화살표를 a[%d]로 옮긴 뒤 %d를 읽었어!" % [_state["p"], _state["v"]])
		elif op == 4:
			a[p] = int(a[p]) + 1
			_state["v"] = a[p]
			_state["changed"] = p
			SoundManager.play_good()
			log.text = "실행: v = ++*p;\n① 현재 칸 a[%d] 값을 먼저 %d(+1)로 증가 → ② 증가된 값(%d)을 v에 대입! (p 그대로)" % [p, a[p], a[p]]
			npc_react.emit("happy", "v = ++*p! 상자 값을 먼저 %d로 올린 뒤 v에 넣었어! 화살표는 그대로지? ♡" % a[p])
		draw_mem.call()

	draw_mem.call()
	_add_btn(row, "v = *p++", func(): run_op.call(1), UiKit.COL_PURPLE)
	_add_btn(row, "v = (*p)++", func(): run_op.call(2), Color("#059669"))
	_add_btn(row, "v = *++p", func(): run_op.call(3), UiKit.COL_SKY.darkened(0.2))
	_add_btn(row, "v = ++*p", func(): run_op.call(4), Color("#db2777"))
	_add_btn(row, "↺ 리셋", func():
		SoundManager.play_click()
		_state = {"a": [10, 20, 30, 40, 50], "p": 0, "v": "-", "changed": -1}
		log.text = "초기 상태: p = a (a[0] 가리킴), v = 미정 | 버튼을 눌러보세요!"
		draw_mem.call()
	)


# ==================== 4. C SWAP & DOUBLE POINTER ====================
func _build_c_swap_dptr() -> void:
	_state = {"a": 100, "b": 200, "x": 10}
	var c1 := _make_card("◈ 시뮬레이터 4A: swapV(a, b) vs swap(&a, &b)", "값 전달은 복사본만 바꾸고, 포인터(주소) 전달만 main()의 원본을 바꿉니다.")
	var r1 := _btn_row(c1)
	var m1 := HFlowContainer.new()
	m1.add_theme_constant_override("h_separation", 10)
	c1.add_child(m1)
	var log1 := _attach_log(c1, "원본 a=100, b=200 상태에서 두 호출 방식을 비교해 보세요!")

	var draw_m1 := func():
		for ch in m1.get_children():
			ch.queue_free()
		m1.add_child(_make_cell("main() 원본", str(_state["a"]), "int a", UiKit.COL_MINT, UiKit.COL_SURFACE_ALT, 110))
		m1.add_child(_make_cell("main() 원본", str(_state["b"]), "int b", UiKit.COL_SKY, UiKit.COL_SURFACE_ALT, 110))
	draw_m1.call()

	_add_btn(r1, "[X] swapV(a, b) (값 전달)", func():
		SoundManager.play_bad()
		log1.text = "[color=#fb7185][X] swapV(a, b): 복사본만 바뀜! main() 원본 a=%d, b=%d 그대로![/color]" % [_state["a"], _state["b"]]
		npc_react.emit("error", "앗! 값 전달 swapV(a, b)는 복사본만 바꿔서 main 원본이 하나도 안 바뀌었어!!")
	, Color("#9f1239"))
	_add_btn(r1, "[O] swap(&a, &b) (포인터)", func():
		SoundManager.play_good()
		var tmp: int = int(_state["a"])
		_state["a"] = int(_state["b"])
		_state["b"] = tmp
		draw_m1.call()
		log1.text = "[color=#34d399][O] swap(&a, &b) 성공! *px, *py가 원본 메모리에 직접 접근 → a=%d, b=%d![/color]" % [_state["a"], _state["b"]]
		npc_react.emit("happy", "완벽해!! 주소를 넘겨주니까 원본이 a=%d, b=%d로 짠! 바뀌었지? ♡" % [_state["a"], _state["b"]])
	, Color("#059669"))

	var c2 := _make_card("◈ 시뮬레이터 4B: 이중 포인터 (pp → p → x) 2단 점프", "23강 2차원 동적배열 int **img의 기본 원리!")
	var r2 := _btn_row(c2)
	var m2 := HFlowContainer.new()
	m2.add_theme_constant_override("h_separation", 8)
	c2.add_child(m2)
	var draw_m2 := func():
		for ch in m2.get_children():
			ch.queue_free()
		m2.add_child(_make_cell("0x3000", "0x2000", "int **pp (&p)", UiKit.COL_PURPLE, UiKit.COL_SURFACE_ALT, 110))
		m2.add_child(_make_cell("0x2000", "0x1000", "int *p (&x)", UiKit.COL_SKY, UiKit.COL_SURFACE_ALT, 110))
		m2.add_child(_make_cell("0x1000", str(_state["x"]), "int x", UiKit.COL_GOLD, Color("#422006"), 100))
	draw_m2.call()

	_add_btn(r2, "**pp = 99; 실행", func():
		SoundManager.play_good()
		_state["x"] = 99
		draw_m2.call()
		npc_react.emit("explain", "화살표 2단 점프로 x가 99로 바뀌었어! 이게 이중 포인터 **pp의 핵심이야 ♡")
	, UiKit.COL_PURPLE)
	_add_btn(r2, "*p = 777; 실행", func():
		SoundManager.play_good()
		_state["x"] = 777
		draw_m2.call()
		npc_react.emit("happy", "*p로 직접 접근해도 같은 x가 777로 변경돼! pp→p→x가 한 몸이거든 ♡")
	, Color("#059669"))


# ==================== 5. C STRING NULL TERMINATOR ====================
func _build_c_str_null() -> void:
	var c := _make_card("◈ 시뮬레이터 5: 문자 '#' 제거 & '\\0' 누락 폭발 체험", "원본 \"##HELLO##\"에서 '#'을 빼고 dst에 복사할 때 끝 깃발('\\0') 유무를 비교하세요.")
	var r := _btn_row(c)
	var mem := HFlowContainer.new()
	mem.add_theme_constant_override("h_separation", 6)
	mem.add_theme_constant_override("v_separation", 6)
	c.add_child(mem)
	var log := _attach_log(c, "버튼을 눌러 '\\0' 포함 vs 누락 결과를 비교해 보세요!")

	var run_str := func(with_null: bool, silent: bool):
		for ch in mem.get_children():
			ch.queue_free()
		var letters := ["H", "E", "L", "L", "O"]
		for i in range(letters.size()):
			mem.add_child(_make_cell("dst[%d]" % i, "'%s'" % letters[i], "복사됨", UiKit.COL_MINT, Color("#064e3b"), 66))
		if with_null:
			mem.add_child(_make_cell("dst[5]", "'\\0'", "★ 끝 깃발", UiKit.COL_GOLD, Color("#422006"), 74))
			log.text = "[color=#34d399][O] dst[5] = '\\0'; 포함!\nprintf(\"%s\", dst) → \"HELLO\" (깔끔하게 종료!)[/color]"
			if not silent:
				SoundManager.play_good()
				npc_react.emit("happy", "맞아!! dst[j] = '\\0' 깃발이 세워져 있으니까 \"HELLO\"만 깔끔하게 출력돼 ♡")
		else:
			var garb := ["?", "@", "¶", "§"]
			for k in range(garb.size()):
				mem.add_child(_make_cell("dst[%d]" % (5 + k), garb[k], "쓰레기!", UiKit.COL_DANGER, Color("#4c0519"), 66))
			log.text = "[color=#fb7185][X] dst[5] = '\\0' 누락!!\nprintf(\"%s\", dst)가 끝을 못 찾아 쓰레기 메모리 출력 → \"HELLO?@¶§...\" (UB!)[/color]"
			if not silent:
				SoundManager.play_bad()
				npc_react.emit("error", "으악!! dst[j] = '\\0'을 빼먹었더니 쓰레기값이 폭발해 버렸어!! 시험장에서 절대 잊지 마!")

	run_str.call(true, true)
	_add_btn(r, "[O] dst[j] = '\\0' 포함 실행", func(): run_str.call(true, false), Color("#059669"))
	_add_btn(r, "[X] '\\0' 깜빡하고 실행!", func(): run_str.call(false, false), Color("#9f1239"))


# ==================== 6. C UNION & BLACKJACK ====================
func _build_c_union_bj() -> void:
	_state = {"bytes": ["00", "00", "00", "00"]}
	var c1 := _make_card("◈ 시뮬레이터 6A: union (공용체) 4바이트 공유 덮어쓰기", "union U { int i; char c; } — 모든 멤버가 같은 시작 주소(byte 0)를 공유합니다.")
	var r1 := _btn_row(c1)
	var m1 := HFlowContainer.new()
	m1.add_theme_constant_override("h_separation", 8)
	c1.add_child(m1)
	var log1 := _attach_log(c1, "u.c = 'A' 저장 후 u.i = 10000을 저장하면 byte 0이 어떻게 변하는지 확인하세요!")

	var draw_u := func(hi_idx: int):
		for ch in m1.get_children():
			ch.queue_free()
		var bs: Array = _state["bytes"]
		for i in range(4):
			var label := "u.c 공유!" if i == 0 else "u.i"
			var col := UiKit.COL_DANGER if (hi_idx == 2) else (UiKit.COL_MINT if (hi_idx == 1 and i == 0) else UiKit.COL_BORDER)
			m1.add_child(_make_cell("byte %d" % i, str(bs[i]), label, col, UiKit.COL_SURFACE_ALT, 86))
	draw_u.call(0)

	_add_btn(r1, "u.c = 'A' (65) 저장", func():
		SoundManager.play_next()
		_state["bytes"] = ["41('A')", "00", "00", "00"]
		draw_u.call(1)
		log1.text = "u.c = 'A'(0x41) 저장 → byte 0에 0x41 기록! printf(\"%c\", u.c) → 'A'"
		npc_react.emit("default", "공용체 u.c = 'A'를 넣었어! 이제 u.i = 10000 버튼을 눌러보면 어떻게 될까?")
	, UiKit.COL_PURPLE)
	_add_btn(r1, "u.i = 10000 저장 (덮어씀!)", func():
		SoundManager.play_bad()
		_state["bytes"] = ["10", "27", "00", "00"]
		draw_u.call(2)
		log1.text = "[color=#fb7185]u.i = 10000 (0x00002710, 리틀엔디언: 10 27 00 00) 저장!\n기존 byte 0의 'A'(0x41)가 0x10으로 덮어씌워졌어요![/color]"
		npc_react.emit("explain", "봤지?! union은 같은 4바이트 방을 나눠 써서 u.i를 넣는 순간 u.c의 'A'가 덮어씌워져!")
	, Color("#9f1239"))

	var c2 := _make_card("◈ 시뮬레이터 6B: 12주차 Prob5 블랙잭 2장 점수 계산기", "J/Q/K=10, A=11 (단 합이 21 초과이고 A가 있으면 -10 보정)")
	var r2 := _btn_row(c2)
	var log2 := _attach_log(c2, "카드 조합을 눌러 calc_score() 결과를 확인하세요!")
	var bj := func(a: int, b: int):
		SoundManager.play_good()
		var v1 := 10 if a > 10 else (11 if a == 1 else a)
		var v2 := 10 if b > 10 else (11 if b == 1 else b)
		var tot := v1 + v2
		var note := "%d + %d = %d" % [v1, v2, tot]
		if tot > 21 and (a == 1 or b == 1):
			tot -= 10
			note += " (>21 & A 포함 → -10!) → 최종 %d점!" % tot
		else:
			note += " → 최종 %d점!" % tot
		log2.text = "calc_score(%d, %d): %s" % [a, b, note]
		npc_react.emit("happy", "12주차 Prob5 블랙잭 공식! 결과는 %d점이야 ♡" % tot)

	_add_btn(r2, "A(1) + A(1)", func(): bj.call(1, 1), Color("#059669"))
	_add_btn(r2, "A(1) + K(13)", func(): bj.call(1, 13), Color("#059669"))
	_add_btn(r2, "Q(12) + J(11)", func(): bj.call(12, 11), Color("#059669"))
	_add_btn(r2, "A(1) + 9", func(): bj.call(1, 9), Color("#059669"))


# ==================== 7. C FEOF BUG ====================
func _build_c_feof() -> void:
	var c := _make_card("◈ 시뮬레이터 7: while(!feof(fp)) 중복 출력 버그 vs 정석", "파일 끝 개행('\\n') 유무에 따라 while(!feof)가 어떻게 망가지는지 비교하세요.")
	var r := _btn_row(c)
	var log := _attach_log(c, "버튼을 눌러 루프 회차별 추적을 확인하세요!")
	_add_btn(r, "[X] while(!feof) + \"10 30\\n\"", func():
		SoundManager.play_bad()
		log.text = "[color=#fb7185][X] 파일: \"10 30\\n\" + while(!feof(fp))[/color]\n[1회] feof==0 → fscanf 성공(x=10) → 출력 \"10 \"\n[2회] feof==0 → fscanf 성공(x=30, 뒤 '\\n' 남아 feof==0!) → 출력 \"30 \"\n[3회] feof==0 또 진입!! → fscanf 실패(EOF) → x는 30 유지 → 출력 \"30 \" (중복!!)\n최종 출력: \"10 30 30 \""
		npc_react.emit("error", "으앗!! 30 뒤에 숨어있는 '\\n' 때문에 루프에 한 번 더 들어가서 30이 두 번 찍혀버렸어!!")
	, Color("#9f1239"))
	_add_btn(r, "[!] while(!feof) + \"10 30\"(개행X)", func():
		SoundManager.play_next()
		log.text = "[color=#fbbf24][!] 파일: \"10 30\" (끝 개행 없음) + while(!feof(fp))[/color]\n[1회] x=10 → \"10 \"\n[2회] x=30 읽다가 바로 파일 끝(feof!=0 켜짐) → \"30 \"\n최종 출력: \"10 30 \" (우연히 맞았을 뿐 위험!)"
		npc_react.emit("explain", "끝에 개행이 없으면 우연히 맞지만, 시험 문제 파일 끝에 개행이 있는지 꼭 확인해야 해!")
	)
	_add_btn(r, "[O] 정석 while(fscanf(...)==1)", func():
		SoundManager.play_good()
		log.text = "[color=#34d399][O] 정석: while (fscanf(fp, \"%d\", &x) == 1)[/color]\n[1회] 반환 1 → \"10 \"\n[2회] 반환 1 → \"30 \"\n[3회] 반환 EOF → 즉시 종료!\n최종 출력: \"10 30 \" (개행 유무와 무관하게 100% 정확!)"
		npc_react.emit("happy", "역시 정석이 최고지!! fscanf(...) == 읽을 개수는 개행 유무와 상관없이 100% 정확해 ♡")
	, Color("#059669"))


# ==================== 8. C FSEEK CURSOR ====================
func _build_c_fseek() -> void:
	var txt := "ABCDEFGHIJKLMNOPQRSTUVWXYZ"
	_state = {"pos": 0, "feof": 0, "out": ""}
	var c := _make_card("◈ 시뮬레이터 8: fseek / fgetc / ftell / rewind 커서 이동기", "파일 내용 A~Z (26바이트)! 커서 위치(ftell)와 읽히는 문자를 실시간 체험하세요.")
	var r := _btn_row(c)
	var strip := HFlowContainer.new()
	strip.add_theme_constant_override("h_separation", 4)
	strip.add_theme_constant_override("v_separation", 4)
	c.add_child(strip)
	var log := _attach_log(c, "")

	var draw_s := func():
		for ch in strip.get_children():
			ch.queue_free()
		var pos: int = int(_state["pos"])
		for i in range(txt.length() + 1):
			var ch_s := txt[i] if i < txt.length() else "EOF"
			var cur := (i == pos)
			var pc := PanelContainer.new()
			pc.custom_minimum_size = Vector2(34, 42)
			pc.add_theme_stylebox_override("panel", UiKit.make_style(Color("#064e3b") if cur else UiKit.COL_SURFACE_ALT, UiKit.COL_MINT if cur else UiKit.COL_BORDER, 6, 2 if cur else 1, 2, 2))
			var lb := Label.new()
			lb.text = "%d\n%s" % [i, ch_s]
			lb.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
			lb.add_theme_font_override("font", UiKit.font_mono)
			lb.add_theme_font_size_override("font_size", 11)
			lb.add_theme_color_override("font_color", UiKit.COL_GOLD if cur else UiKit.COL_TEXT)
			pc.add_child(lb)
			strip.add_child(pc)
		log.text = "현재 커서 ftell(fp) = %d | feof(fp) = %d | 누적 출력: \"%s\"" % [pos, int(_state["feof"]), str(_state["out"])]

	draw_s.call()
	_add_btn(r, "fseek(fp, 3, SEEK_SET)", func():
		SoundManager.play_next()
		_state["pos"] = 3
		_state["feof"] = 0
		draw_s.call()
		npc_react.emit("explain", "SEEK_SET 기준 3바이트 이동 → 인덱스 3('D') 앞을 가리켜!")
	, UiKit.COL_PURPLE)
	_add_btn(r, "fseek(fp, -1, SEEK_END)", func():
		SoundManager.play_next()
		_state["pos"] = 25
		_state["feof"] = 0
		draw_s.call()
		npc_react.emit("explain", "SEEK_END에서 -1 → 마지막 문자 인덱스 25('Z') 앞이야!")
	, UiKit.COL_PURPLE)
	_add_btn(r, "fseek(fp, -2, SEEK_END)", func():
		SoundManager.play_next()
		_state["pos"] = 24
		_state["feof"] = 0
		draw_s.call()
		npc_react.emit("explain", "SEEK_END에서 -2 → 인덱스 24('Y') 앞! fgetc 하면 'Y'가 읽혀!")
	, UiKit.COL_PURPLE)
	_add_btn(r, "fgetc(fp) 읽기", func():
		var pos: int = int(_state["pos"])
		if pos >= txt.length():
			_state["feof"] = 1
			SoundManager.play_bad()
			draw_s.call()
			npc_react.emit("error", "EOF에 도달해서 fgetc가 EOF(-1)를 반환하고 feof 플래그가 1이 됐어!")
		else:
			var ch := txt[pos]
			_state["out"] = str(_state["out"]) + ch
			_state["pos"] = pos + 1
			SoundManager.play_good()
			draw_s.call()
			npc_react.emit("happy", "문자 '%s'를 읽고 커서가 %d로 1칸 전진했어! ♡" % [ch, pos + 1])
	, Color("#059669"))
	_add_btn(r, "rewind(fp)", func():
		SoundManager.play_click()
		_state = {"pos": 0, "feof": 0, "out": ""}
		draw_s.call()
		npc_react.emit("default", "rewind(fp)로 커서를 맨 앞(0)으로 되돌리고 feof 플래그도 0으로 초기화했어!")
	)


# ==================== 9. C LINKED LIST INSERT ====================
func _build_c_linked_list() -> void:
	var c := _make_card("◈ 시뮬레이터 9: 연결 리스트 중간 삽입 (정석 vs 무한루프!)", "초기 리스트 10(a) → 20 → NULL 에서 a 뒤에 15(n)를 삽입할 때 포인터 연결 순서의 차이를 확인하세요.")
	var r := _btn_row(c)
	var nodes := HFlowContainer.new()
	nodes.add_theme_constant_override("h_separation", 8)
	nodes.add_theme_constant_override("v_separation", 8)
	c.add_child(nodes)
	var log := _attach_log(c, "")

	var draw_list := func(mode: String, silent: bool):
		for ch in nodes.get_children():
			ch.queue_free()
		if mode == "init" or mode == "del":
			nodes.add_child(_make_cell("head / a", "10", "link → 20", UiKit.COL_MINT, UiKit.COL_SURFACE_ALT, 92))
			nodes.add_child(_make_cell("node", "20", "link → NULL", UiKit.COL_BORDER, UiKit.COL_SURFACE_ALT, 92))
			log.text = "초기: head → [10] → [20] → NULL" if mode == "init" else "× 15 노드 삭제(free) 후 복구: head → [10] → [20] → NULL"
		elif mode == "good":
			nodes.add_child(_make_cell("head / a", "10", "link → 15", UiKit.COL_MINT, Color("#064e3b"), 92))
			nodes.add_child(_make_cell("★ 새 노드 n", "15", "link → 20", UiKit.COL_GOLD, Color("#422006"), 96))
			nodes.add_child(_make_cell("node", "20", "link → NULL", UiKit.COL_MINT, UiKit.COL_SURFACE_ALT, 92))
			log.text = "[color=#34d399][O] 정석 순서: ① n->link = a->link; (15→20 먼저!) → ② a->link = n; (10→15)\n결과: head → [10] → [15] → [20] → NULL (완벽!)[/color]"
			if not silent:
				SoundManager.play_good()
				npc_react.emit("happy", "완벽해!! 새 노드의 뒤(n->link)부터 먼저 연결해야 기존 20을 잃어버리지 않아! ♡")
		elif mode == "bad":
			nodes.add_child(_make_cell("head / a", "10", "link → 15", UiKit.COL_DANGER, Color("#4c0519"), 92))
			nodes.add_child(_make_cell("[!] 무한루프!", "15", "link → 자기자신!", UiKit.COL_DANGER, Color("#4c0519"), 116))
			nodes.add_child(_make_cell("[X] 메모리 누수", "20", "고아 노드!", Color("#64748b"), Color("#0b0f1d"), 96))
			log.text = "[color=#fb7185][X] 역순 실행: ① a->link = n; (20 주소 분실!) → ② n->link = a->link; (n->link = n 자기참조!)\n결과: 15 → 15 → 15 무한루프 폭발 + 20 노드 영구 유실![/color]"
			if not silent:
				SoundManager.play_bad()
				npc_react.emit("error", "으악!! a->link를 먼저 덮어쓰면 20의 주소를 잃어버리고 n이 자기 자신을 가리켜 무한루프가 터져!!")

	draw_list.call("init", true)
	_add_btn(r, "[O] 정석: n->link=a->link; a->link=n;", func(): draw_list.call("good", false), Color("#059669"))
	_add_btn(r, "[X] 역순: a->link=n; n->link=a->link;", func(): draw_list.call("bad", false), Color("#9f1239"))
	_add_btn(r, "× 15 삭제", func(): SoundManager.play_click(); draw_list.call("del", false))
	_add_btn(r, "↺ 초기화", func(): SoundManager.play_click(); draw_list.call("init", false))


# ==================== 10. C++ OPERATOR CONVERTER ====================
func _build_cpp_operator() -> void:
	var c := _make_card("◈ 시뮬레이터 10: C++ 연산자 호출 변환기 (Chap9)", "멤버 함수 vs 프렌드(비멤버) 함수에 따라 컴파일러가 연산식을 어떻게 호출하는지 확인하세요.")
	var ops := {
		"a + b": ["+", ["b"], "Power"],
		"a += b": ["+=", ["b"], "Power&"],
		"a + 2": ["+", ["2"], "Power"],
		"2 + a": ["+", ["a"], "Power"],
		"++a": ["++", [], "Power&"],
		"a++": ["++", ["0"], "Power"]
	}
	var ctrl := _btn_row(c)
	var opt_expr := OptionButton.new()
	opt_expr.custom_minimum_size = Vector2(140, 40)
	for k in ops.keys():
		opt_expr.add_item(k)
	ctrl.add_child(opt_expr)

	var opt_kind := OptionButton.new()
	opt_kind.custom_minimum_size = Vector2(150, 40)
	opt_kind.add_item("멤버 함수")
	opt_kind.add_item("프렌드 함수")
	ctrl.add_child(opt_kind)

	var facts := HFlowContainer.new()
	facts.add_theme_constant_override("h_separation", 8)
	c.add_child(facts)
	var log := _attach_log(c, "")

	var update_op := func(speak: bool):
		var expr_s := opt_expr.get_item_text(opt_expr.selected)
		var info: Array = ops[expr_s]
		var member := (opt_kind.selected == 0)
		var lhs := "2" if expr_s == "2 + a" else "a"
		var invalid := (lhs == "2" and member)
		var args: Array = (info[1] as Array).duplicate() if member else ([lhs] + (info[1] as Array))
		var call_s := ("%s." % lhs if member else "") + "operator%s(%s)" % [info[0], ", ".join(args)]
		var msg := "점 앞의 a가 호출 객체야. 괄호 안의 명시적 인수 개수를 세어 봐." if member else "비멤버 프렌드 함수라서 왼쪽 피연산자도 첫 인수로 전달돼."
		if invalid:
			msg = "왼쪽의 int(2)에는 멤버 함수가 없어! 비멤버 friend operator+(int, const Power&)로만 구현할 수 있어."
		elif expr_s == "a++":
			msg = "끝의 0은 후위 형식을 구분하는 더미 int야! 증가 전 복사본을 값으로 돌려줘."
		elif str(info[2]) == "Power&":
			msg += " 바뀐 *this를 참조(Power&)로 돌려줘서 연쇄 연산이 가능해."

		for ch in facts.get_children():
			ch.queue_free()
		facts.add_child(_make_cell("명시적 인수", "%d개" % args.size(), "매개변수 수", UiKit.COL_PURPLE, UiKit.COL_SURFACE_ALT, 110))
		facts.add_child(_make_cell("반환형", "호출 불가!" if invalid else str(info[2]), "return type", UiKit.COL_DANGER if invalid else UiKit.COL_MINT, UiKit.COL_SURFACE_ALT, 120))
		log.text = "[b]%s[/b]  →  [color=%s]%s[/color]\n\n%s" % [expr_s, "#fb7185" if invalid else "#34d399", call_s, msg]
		if speak:
			if invalid:
				SoundManager.play_bad()
				npc_react.emit("error", msg)
			else:
				SoundManager.play_next()
				npc_react.emit("explain", msg)

	opt_expr.item_selected.connect(func(_i): update_op.call(true))
	opt_kind.item_selected.connect(func(_i): update_op.call(true))
	update_op.call(false)


# ==================== 11. C++ INHERITANCE ACCESS ====================
func _build_cpp_inherit() -> void:
	var c := _make_card("◈ 시뮬레이터 11: 상속 접근지정자 시뮬레이터 (Chap10)", "Base 멤버 접근 수준과 Derived 상속 방식 조합에 따른 내부/외부 접근 가능 여부를 확인하세요.")
	var access := ["public", "protected", "private"]
	var ctrl := _btn_row(c)
	var opt_mem := OptionButton.new()
	opt_mem.custom_minimum_size = Vector2(160, 40)
	var opt_mode := OptionButton.new()
	opt_mode.custom_minimum_size = Vector2(160, 40)
	for a in access:
		opt_mem.add_item("Base 멤버: " + a)
		opt_mode.add_item("상속 방식: " + a)
	ctrl.add_child(opt_mem)
	ctrl.add_child(opt_mode)

	var facts := HFlowContainer.new()
	facts.add_theme_constant_override("h_separation", 8)
	c.add_child(facts)
	var log := _attach_log(c, "")

	var update_inh := func(speak: bool):
		var m_idx: int = opt_mem.selected
		var d_idx: int = opt_mode.selected
		var inside: bool = (m_idx != 2)
		var eff: String = str(access[maxi(m_idx, d_idx)])
		var outside: bool = inside and eff == "public"
		var msg := "Derived 내부에서는 %s 수준으로 접근 가능하고, main()에서는 public만 읽을 수 있어." % eff if inside else "Base의 private 멤버는 어떤 상속 방식을 써도 Derived에서 이름으로 직접 접근할 수 없어!"

		for ch in facts.get_children():
			ch.queue_free()
		facts.add_child(_make_cell("Derived 내부", ("가능 (%s)" % eff) if inside else "접근 불가", "파생 클래스", UiKit.COL_MINT if inside else UiKit.COL_DANGER, UiKit.COL_SURFACE_ALT, 145))
		facts.add_child(_make_cell("main() 외부", "접근 가능" if outside else "접근 불가", "Derived d; d.x", UiKit.COL_MINT if outside else UiKit.COL_DANGER, UiKit.COL_SURFACE_ALT, 145))
		log.text = "class Base { %s: int x; };\nclass Derived : %s Base {};\n\n%s" % [access[m_idx], access[d_idx], msg]
		if speak:
			SoundManager.play_next() if inside else SoundManager.play_bad()
			npc_react.emit("explain" if inside else "error", msg)

	opt_mem.item_selected.connect(func(_i): update_inh.call(true))
	opt_mode.item_selected.connect(func(_i): update_inh.call(true))
	update_inh.call(false)


# ==================== 12. C++ VIRTUAL DYNAMIC BINDING ====================
func _build_cpp_virtual() -> void:
	_state = {"called": false}
	var c := _make_card("◈ 시뮬레이터 12: virtual 동적 바인딩 시뮬레이터 (Chap11)", "업캐스팅 포인터 Base* pBase = &derived; 에서 pBase->f()가 어느 함수를 부르는지 확인하세요!")
	var ctrl := _btn_row(c)
	var opt_v := OptionButton.new()
	opt_v.custom_minimum_size = Vector2(150, 40)
	opt_v.add_item("virtual ON")
	opt_v.add_item("virtual OFF")
	ctrl.add_child(opt_v)

	var flow := HFlowContainer.new()
	flow.add_theme_constant_override("h_separation", 8)
	c.add_child(flow)
	var log := _attach_log(c, "")

	var draw_v := func(called: bool, speak: bool):
		_state["called"] = called
		var dyn := (opt_v.selected == 0)
		var dest := "Derived::f()" if dyn else "Base::f()"
		var msg := ("virtual이 있으므로 실행 시점(동적 바인딩)에 실제 객체 Derived::f()를 호출해!" if dyn else "virtual이 없어서 컴파일 시점(정적 바인딩)에 포인터 타입 Base::f()로 고정돼!") if called else "pBase->f() 호출 버튼을 눌러 바인딩 흐름을 확인해 봐!"

		for ch in flow.get_children():
			ch.queue_free()
		flow.add_child(_make_cell("1단계", "pBase->f()", "포인터 Base*", UiKit.COL_PURPLE, UiKit.COL_SURFACE_ALT, 120))
		flow.add_child(_make_cell("2단계", "실제 객체 확인" if dyn else "포인터 타입 확인", "런타임" if dyn else "컴파일타임", UiKit.COL_SKY, UiKit.COL_SURFACE_ALT, 138))
		flow.add_child(_make_cell("3단계 결과", dest if called else "대기 중", "호출 함수", UiKit.COL_MINT if (called and dyn) else (UiKit.COL_GOLD if called else UiKit.COL_BORDER), Color("#064e3b") if (called and dyn) else UiKit.COL_SURFACE_ALT, 130))
		log.text = "struct Base { %svoid f(); };\nstruct Derived : Base { void f()%s; };\nDerived d; Base* pBase = &d; pBase->f();\n\n%s" % ["virtual " if dyn else "", " override" if dyn else "", msg]
		if speak:
			SoundManager.play_good() if (called and dyn) else SoundManager.play_next()
			npc_react.emit("happy" if (called and dyn) else "explain", msg)

	opt_v.item_selected.connect(func(_i): draw_v.call(false, true))
	_add_btn(ctrl, "▶ pBase->f() 호출!", func(): draw_v.call(true, true), UiKit.COL_PURPLE)
	draw_v.call(false, false)


# ==================== 13. C++ VECTOR + SORT + FOR_EACH ====================
func _build_cpp_vector() -> void:
	_state = {"vals": [17, 10, 13, 18, 15, 11], "cursor": -1}
	var c := _make_card("◈ 시뮬레이터 13: vector + sort + for_each 시각화 (Chap12)", "정수를 추가하거나 오름/내림차순 정렬 후 for_each 람다 순회를 눈으로 확인하세요.")
	var ctrl := _btn_row(c)
	var inp := LineEdit.new()
	inp.text = "12"
	inp.placeholder_text = "정수 입력"
	inp.custom_minimum_size = Vector2(96, 40)
	ctrl.add_child(inp)

	var boxes := HFlowContainer.new()
	boxes.add_theme_constant_override("h_separation", 6)
	boxes.add_theme_constant_override("v_separation", 6)
	c.add_child(boxes)
	var log := _attach_log(c, "")

	var draw_vec := func(code_s: String, msg: String, speak: bool):
		for ch in boxes.get_children():
			ch.queue_free()
		var vals: Array = _state["vals"]
		var cur: int = int(_state["cursor"])
		for i in range(vals.size()):
			var act := (i == cur)
			boxes.add_child(_make_cell("[%d]" % i, str(vals[i]), "방문!" if act else "int", UiKit.COL_MINT if act else UiKit.COL_BORDER, Color("#064e3b") if act else UiKit.COL_SURFACE_ALT, 68))
		var printed := ""
		if cur >= 0:
			var slice := PackedStringArray()
			for k in range(mini(cur + 1, vals.size())):
				slice.append(str(vals[k]))
			printed = "\n출력: " + " ".join(slice)
		log.text = "%s\nsize() = %d%s\n%s" % [code_s, vals.size(), printed, msg]
		if speak:
			npc_react.emit("explain", msg)

	_add_btn(ctrl, "push_back", func():
		_vec_timer.stop()
		_state["cursor"] = -1
		var s := inp.text.strip_edges()
		if not s.is_valid_int():
			SoundManager.play_bad()
			npc_react.emit("error", "정수만 입력해 줘! 예: 12, -5, 42")
			return
		var n := int(s)
		(_state["vals"] as Array).append(n)
		SoundManager.play_good()
		draw_vec.call("v.push_back(%d);" % n, "%d을 벡터 맨 뒤에 추가했어!" % n, true)
	, UiKit.COL_PURPLE)
	_add_btn(ctrl, "sort 오름차순", func():
		_vec_timer.stop()
		_state["cursor"] = -1
		(_state["vals"] as Array).sort()
		SoundManager.play_next()
		draw_vec.call("sort(v.begin(), v.end());", "기본 sort는 작은 원소를 앞에 놓는 오름차순이야!", true)
	, Color("#059669"))
	_add_btn(ctrl, "sort 내림차순", func():
		_vec_timer.stop()
		_state["cursor"] = -1
		(_state["vals"] as Array).sort_custom(func(a, b): return a > b)
		SoundManager.play_next()
		draw_vec.call("sort(v.begin(), v.end(), greater<int>());", "greater<int>()를 넣으면 큰 원소가 앞에 오는 내림차순!", true)
	, Color("#0284c7"))
	_add_btn(ctrl, "for_each 출력", func():
		_vec_timer.stop()
		_state["cursor"] = -1
		var step_fn: Callable
		step_fn = func():
			var vals: Array = _state["vals"]
			_state["cursor"] = int(_state["cursor"]) + 1
			var cur: int = int(_state["cursor"])
			if cur >= vals.size():
				return
			SoundManager.play_click()
			var last := (cur == vals.size() - 1)
			draw_vec.call("for_each(v.begin(), v.end(), [](int x){ cout << x << ' '; });", "마지막 원소까지 모두 출력했어! ♡" if last else "람다로 앞에서부터 하나씩 방문 중...", last)
			if not last:
				for conn in _vec_timer.timeout.get_connections():
					_vec_timer.timeout.disconnect(conn["callable"])
				_vec_timer.timeout.connect(step_fn)
				_vec_timer.start(0.28)
		step_fn.call()
	, Color("#db2777"))
	_add_btn(ctrl, "↺ 리셋", func():
		_vec_timer.stop()
		SoundManager.play_click()
		_state = {"vals": [17, 10, 13, 18, 15, 11], "cursor": -1}
		draw_vec.call("vector<int> v{17, 10, 13, 18, 15, 11};", "초기 벡터로 되돌렸어!", false)
	)
	draw_vec.call("vector<int> v{17, 10, 13, 18, 15, 11};", "값을 추가하거나 정렬한 뒤 for_each 출력을 눌러봐!", false)


# ==================== 14. C++ STREAM & FILE I/O TRACER ====================
func _build_cpp_stream() -> void:
	var io := {
		"cout << obj": [
			["Point obj{3, 4};", "객체 안의 좌표는 3과 4야."],
			["cout << obj;", "사용자가 정의한 operator<<(ostream&, const Point&)를 호출해."],
			["out << p.x << \",\" << p.y;", "문자 3,4가 출력 스트림 버퍼로 들어가."],
			["cout.flush();", "버퍼를 비워 화면에 3,4를 표시해."]
		],
		"cin >> obj": [
			["입력: 3 4", "키보드 입력이 입력 버퍼에 들어 있어."],
			["cin >> obj;", "operator>>(istream&, Point&)에 obj의 참조를 전달해."],
			["in >> p.x >> p.y;", "입력 스트림이 두 정수를 차례로 읽어."],
			["obj.x == 3 && obj.y == 4", "참조로 받았으므로 원래 객체의 값이 바뀌었어!"]
		],
		"ifstream get()": [
			["파일 내용: A B", "파일에는 A, 공백, B가 들어 있어."],
			["ifstream fin(\"input.txt\");", "파일을 입력 스트림에 연결해."],
			["char ch; fin.get(ch);", "첫 문자 'A'를 ch에 저장해."],
			["fin.get(ch);", "get()은 공백도 건너뛰지 않아! 이번 ch는 공백(' ')이야."],
			["fin.get(ch);", "'B'를 읽었어. 다음 읽기 시도는 파일 끝(EOF)에서 실패해."]
		],
		"getline + vector": [
			["파일: red fox\\nblue", "첫 줄에는 단어 사이에 공백이 있어."],
			["ifstream fin(\"input.txt\");", "파일을 열고 빈 vector<string>을 준비해."],
			["getline(fin, line);", "줄바꿈 전까지 통째로 읽어 line에 \"red fox\"가 들어가."],
			["v.push_back(line);", "첫 줄 전체를 v[0]에 저장해."],
			["if (getline(fin, line)) v.push_back(line);", "두 번째 줄 \"blue\"가 v[1]에 들어가!"]
		]
	}
	_state = {"step": 0}
	var c := _make_card("◈ 시뮬레이터 14: 스트림·파일 I/O 단계별 트레이서 (Chap13)", "연산자 <<, >>와 get(), getline()이 버퍼를 어떻게 처리하는지 단계별로 추적하세요.")
	var ctrl := _btn_row(c)
	var opt := OptionButton.new()
	opt.custom_minimum_size = Vector2(180, 40)
	for k in io.keys():
		opt.add_item(k)
	ctrl.add_child(opt)
	var flow := HFlowContainer.new()
	flow.add_theme_constant_override("h_separation", 6)
	flow.add_theme_constant_override("v_separation", 6)
	c.add_child(flow)
	var log := _attach_log(c, "")

	var draw_tr := func(speak: bool):
		var key := opt.get_item_text(opt.selected)
		var steps: Array = io[key]
		var st := clampi(int(_state["step"]), 0, steps.size() - 1)
		_state["step"] = st
		for ch in flow.get_children():
			ch.queue_free()
		for i in range(steps.size()):
			var cur := (i == st)
			var done := (i < st)
			flow.add_child(_make_cell("%d단계" % (i + 1), str(steps[i][0]), "진행 중" if cur else ("완료" if done else "대기"), UiKit.COL_MINT if cur else (UiKit.COL_PURPLE if done else UiKit.COL_BORDER), Color("#064e3b") if cur else UiKit.COL_SURFACE_ALT, 130))
		log.text = "[b][%d / %d][/b]  [color=#34d399]%s[/color]\n%s" % [st + 1, steps.size(), str(steps[st][0]), str(steps[st][1])]
		if speak:
			SoundManager.play_good() if st == steps.size() - 1 else SoundManager.play_next()
			npc_react.emit("happy" if st == steps.size() - 1 else "explain", str(steps[st][1]))

	opt.item_selected.connect(func(_i): _state["step"] = 0; draw_tr.call(true))
	_add_btn(ctrl, "▶ 다음 단계", func(): _state["step"] = int(_state["step"]) + 1; draw_tr.call(true), UiKit.COL_PURPLE)
	_add_btn(ctrl, "↺ 처음부터", func(): SoundManager.play_click(); _state["step"] = 0; draw_tr.call(false))
	draw_tr.call(false)


# ==================== 15. C++ TRY-THROW-CATCH TRACER ====================
func _build_cpp_exception() -> void:
	var cases := {
		"5": [
			["try { check(5); }", "try 블록 안에서 check(5)를 호출해."],
			["return 10 / 5;", "입력이 양수라 예외 없이 정상적으로 2를 반환해!"],
			["정상 종료", "throw가 없으므로 모든 catch 블록을 건너뛰고 계속 실행해."]
		],
		"0": [
			["try { check(0); }", "try 안에서 0을 넘겨 check(0)을 호출해."],
			["throw 0;", "0으로 나누기 전에 int 예외를 던져! 남은 문장은 즉시 건너뛰어."],
			["catch (int code)", "던진 타입(int)과 정확히 일치하는 catch(int) 블록이 받아 처리해!"],
			["처리 후 계속", "catch를 빠져나와 try-catch 다음 문장으로 정상 복귀해."]
		],
		"-3": [
			["try { check(-3); }", "음수 -3을 넘겨 check(-3)을 호출해."],
			["throw -3;", "음수 예외도 int 타입으로 던져!"],
			["catch (int code)", "int 처리기로 이동! 받은 예외 값은 -3이야."],
			["처리 후 계속", "예외 처리 후 다음 문장으로 계속 진행해."]
		],
		"\"abc\"": [
			["try { check(\"abc\"); }", "문자열 리터럴 입력을 검사해."],
			["throw \"abc\";", "문자열 리터럴을 던져! 타입은 const char*야."],
			["catch (const char* s)", "const char* 처리기가 정확히 매칭되어 받아 처리해!"],
			["처리 후 계속", "예외 처리 완료 후 정상 흐름으로 복귀해."]
		],
		"NULL": [
			["try { check(NULL); }", "NULL 포인터 예외 케이스를 검사해."],
			["throw static_cast<void*>(NULL);", "NULL을 void*로 변환해서 포인터 예외를 던져!"],
			["catch (void* ptr)", "void* 포인터 처리기가 받아 안전하게 처리해!"],
			["처리 후 계속", "예외 처리 완료 후 프로그램이 크래시 없이 계속돼!"]
		]
	}
	_state = {"step": 0}
	var c := _make_card("◈ 시뮬레이터 15: try → throw → catch 예외 전파 트레이서 (Chap14)", "던진 예외의 자료형에 따라 정확히 어떤 catch 블록으로 점프하는지 단계별로 추적하세요!")
	var ctrl := _btn_row(c)
	var opt := OptionButton.new()
	opt.custom_minimum_size = Vector2(150, 40)
	for k in ["5", "0", "-3", "\"abc\"", "NULL"]:
		opt.add_item("입력값: " + k)
	ctrl.add_child(opt)
	var flow := HFlowContainer.new()
	flow.add_theme_constant_override("h_separation", 6)
	flow.add_theme_constant_override("v_separation", 6)
	c.add_child(flow)
	var log := _attach_log(c, "")

	var keys := ["5", "0", "-3", "\"abc\"", "NULL"]
	var draw_ex := func(speak: bool):
		var key: String = keys[opt.selected]
		var steps: Array = cases[key]
		var st := clampi(int(_state["step"]), 0, steps.size() - 1)
		_state["step"] = st
		for ch in flow.get_children():
			ch.queue_free()
		for i in range(steps.size()):
			var cur := (i == st)
			var is_throw := str(steps[i][0]).begins_with("throw")
			var col := UiKit.COL_DANGER if (cur and is_throw) else (UiKit.COL_MINT if cur else UiKit.COL_BORDER)
			var bg := Color("#4c0519") if (cur and is_throw) else (Color("#064e3b") if cur else UiKit.COL_SURFACE_ALT)
			flow.add_child(_make_cell("%d단계" % (i + 1), str(steps[i][0]), "실행 중" if cur else "", col, bg, 140))
		log.text = "[b][%d / %d][/b]  %s\n%s" % [st + 1, steps.size(), str(steps[st][0]), str(steps[st][1])]
		if speak:
			var is_throw := str(steps[st][0]).begins_with("throw")
			if is_throw:
				SoundManager.play_bad()
				npc_react.emit("error", str(steps[st][1]))
			elif st == steps.size() - 1:
				SoundManager.play_good()
				npc_react.emit("happy", str(steps[st][1]))
			else:
				SoundManager.play_next()
				npc_react.emit("explain", str(steps[st][1]))

	opt.item_selected.connect(func(_i): _state["step"] = 0; draw_ex.call(true))
	_add_btn(ctrl, "▶ 다음 단계", func(): _state["step"] = int(_state["step"]) + 1; draw_ex.call(true), UiKit.COL_PURPLE)
	_add_btn(ctrl, "↺ 처음부터", func(): SoundManager.play_click(); _state["step"] = 0; draw_ex.call(false))
	draw_ex.call(false)


# ==================== DATA-DRIVEN CODE TRACER ====================
# spec: {title, desc, code, scenarios:[{label, steps:[{line, vars:{}, out, note}]}]}
#   or  {title, desc, code, steps:[...]} for a single run.
func _build_trace(spec: Dictionary) -> void:
	var card := _make_card("◈ " + str(spec.get("title", "코드 추적")), str(spec.get("desc", "다음 ▶을 눌러 한 줄씩 실행해 봐요. 변수 값과 출력이 어떻게 바뀌는지 따라가 보세요.")))
	var scenarios: Array = spec.get("scenarios", [])
	if scenarios.is_empty():
		scenarios = [{"label": "", "steps": spec.get("steps", [])}]
	var code_lines: PackedStringArray = str(spec.get("code", "")).split("\n")
	_state = {"sc": 0, "i": 0}

	var sc_row: HFlowContainer = null
	if scenarios.size() > 1:
		sc_row = _btn_row(card)

	var code_pc := PanelContainer.new()
	var sb := UiKit.raw_style(Color(0.035, 0.03, 0.07, 0.92), Color(0, 0, 0, 0), 6, 0, 12, 10)
	sb.border_width_left = 3
	sb.border_color = Color(UiKit.COL_PURPLE, 0.55)
	code_pc.add_theme_stylebox_override("panel", sb)
	var code_rtl := RichTextLabel.new()
	code_rtl.bbcode_enabled = true
	code_rtl.fit_content = true
	code_rtl.scroll_active = false
	code_rtl.add_theme_font_override("normal_font", UiKit.font_mono)
	code_rtl.add_theme_font_override("bold_font", UiKit.font_mono)
	code_rtl.add_theme_font_size_override("normal_font_size", 13)
	code_rtl.add_theme_font_size_override("bold_font_size", 13)
	code_rtl.add_theme_constant_override("line_separation", 3)
	code_rtl.add_theme_color_override("default_color", Color("#cfc9e6"))
	code_pc.add_child(code_rtl)
	card.add_child(code_pc)

	card.add_child(UiKit.make_caps_label("VARIABLES", 11, UiKit.COL_PURPLE_SOFT))
	var vars_row := HFlowContainer.new()
	vars_row.add_theme_constant_override("h_separation", 8)
	vars_row.add_theme_constant_override("v_separation", 8)
	card.add_child(vars_row)

	card.add_child(UiKit.make_caps_label("OUTPUT", 11, UiKit.COL_PURPLE_SOFT))
	var out_log := _attach_log(card, "")
	var note := UiKit.make_label("", 14, Color("#f1eefb"))
	card.add_child(note)

	var nav := _btn_row(card)
	var step_lbl := UiKit.make_label("", 12, UiKit.COL_DIM)
	step_lbl.autowrap_mode = TextServer.AUTOWRAP_OFF

	var render := func():
		var steps: Array = scenarios[int(_state["sc"])].get("steps", [])
		if steps.is_empty():
			return
		var i: int = clampi(int(_state["i"]), 0, steps.size() - 1)
		var st: Dictionary = steps[i]
		var cur := int(st.get("line", 0))
		var bb := ""
		for li in code_lines.size():
			var ln: String = code_lines[li]
			var num := "%2d  " % (li + 1)
			if li + 1 == cur:
				bb += "[bgcolor=#6b54c955][color=#ffffff]%s▶ %s[/color][/bgcolor]\n" % [num, ln.replace("[", "[lb]")]
			else:
				bb += "[color=#5d5878]%s[/color]  %s\n" % [num, UiKit.highlight_cpp_bbcode(ln)]
		code_rtl.text = bb.strip_edges(false, true)
		for c in vars_row.get_children():
			c.queue_free()
		var vars: Dictionary = st.get("vars", {})
		var prev: Dictionary = steps[i - 1].get("vars", {}) if i > 0 else {}
		for k in vars.keys():
			var changed: bool = (not prev.has(k)) or str(prev[k]) != str(vars[k])
			vars_row.add_child(_make_cell(str(k), str(vars[k]), "변경!" if changed and i > 0 else "", UiKit.COL_PURPLE_SOFT if changed and i > 0 else UiKit.COL_BORDER, UiKit.COL_SURFACE_ALT, 72))
		var out := ""
		for j in i + 1:
			out += str(steps[j].get("out", ""))
		out_log.text = "[color=#6ee7c5]" + (out.replace("[", "[lb]") if out != "" else "(아직 출력 없음)") + "[/color]"
		note.text = GameState.personalize(str(st.get("note", "")))
		step_lbl.text = "  STEP %d / %d" % [i + 1, steps.size()]

	_add_btn(nav, "처음으로", func():
		_state["i"] = 0
		render.call()
	)
	_add_btn(nav, "◀ 이전", func():
		_state["i"] = maxi(0, int(_state["i"]) - 1)
		render.call()
	)
	_add_btn(nav, "다음 ▶", func():
		var steps: Array = scenarios[int(_state["sc"])].get("steps", [])
		if int(_state["i"]) < steps.size() - 1:
			_state["i"] = int(_state["i"]) + 1
			SoundManager.play_click()
			render.call()
			if int(_state["i"]) == steps.size() - 1:
				npc_react.emit("proud", str(spec.get("done", "끝까지 추적 완료! 이 흐름 그대로 시험지에 손으로 따라가면 돼 ♡")))
	, UiKit.COL_PURPLE)
	nav.add_child(step_lbl)

	if sc_row != null:
		for si in scenarios.size():
			var idx := si
			_add_btn(sc_row, str(scenarios[si].get("label", "실행 %d" % (si + 1))), func():
				_state["sc"] = idx
				_state["i"] = 0
				SoundManager.play_click()
				render.call()
			)
	render.call()
