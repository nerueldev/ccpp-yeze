extends Node
## Phone-style drag scrolling for every ScrollContainer.
##
## Godot only drag-scrolls a ScrollContainer when the finger lands on the
## container itself. Cards, code blocks and buttons stop the event, so on a
## phone most of a page could not be scrolled. This node sees touches first
## (it sits last under the root, and _input runs bottom-up), finds the
## scrollable container under the finger, scrolls it, flings on release, and
## cancels the tap so a swipe never presses a button or advances dialogue.

const DRAG_START := 10.0       # px before a touch counts as a swipe
const FLING_DECAY := 4.5       # 1/s, exponential slow-down after release
const FLING_MIN := 30.0        # px/s, below this the fling stops

var _down := false
var _moved := false
var _injecting := false
var _start := Vector2.ZERO
var _axis := 1                 # 0 horizontal, 1 vertical
var _target: ScrollContainer = null
var _vel := 0.0
var _last_us := 0
var _fling: ScrollContainer = null
var _fling_axis := 1
var _fling_v := 0.0


func _ready() -> void:
	process_mode = Node.PROCESS_MODE_ALWAYS
	get_tree().node_added.connect(_on_node_added)
	# Move behind the main scene so this node's _input runs before the scene's.
	_move_last.call_deferred()


func _move_last() -> void:
	var p := get_parent()
	if p:
		p.move_child(self, p.get_child_count() - 1)


func _on_node_added(n: Node) -> void:
	if n is ScrollContainer:
		# Turn off the built-in touch drag; this node drives scrolling instead,
		# so the two never fight over the same swipe.
		(n as ScrollContainer).scroll_deadzone = 1000000
	elif n.get_parent() == get_tree().root and n != self:
		_move_last.call_deferred()


func _input(event: InputEvent) -> void:
	if _injecting:
		return
	if event is InputEventScreenTouch:
		var st := event as InputEventScreenTouch
		if st.index != 0:
			return
		if st.pressed:
			_down = true
			_moved = false
			_target = null
			_start = st.position
			_vel = 0.0
			_fling = null
		else:
			if _moved:
				get_viewport().set_input_as_handled()
				if _target and is_instance_valid(_target) and absf(_vel) > FLING_MIN * 4.0:
					_fling = _target
					_fling_axis = _axis
					_fling_v = clampf(_vel, -4000.0, 4000.0)
			_down = false
			_target = null
	elif event is InputEventScreenDrag:
		var sd := event as InputEventScreenDrag
		if sd.index != 0 or not _down:
			return
		if not _moved:
			var d := sd.position - _start
			if d.length() < DRAG_START:
				return
			_moved = true
			_axis = 0 if absf(d.x) > absf(d.y) else 1
			_target = _find_scroll(_start, _axis)
			_cancel_gui_press()
			_last_us = Time.get_ticks_usec()
		get_viewport().set_input_as_handled()
		if _target and is_instance_valid(_target):
			var delta := sd.relative.x if _axis == 0 else sd.relative.y
			_scroll_by(_target, _axis, -delta)
			var now := Time.get_ticks_usec()
			var dt := maxf(0.001, float(now - _last_us) / 1000000.0)
			_last_us = now
			_vel = lerpf(_vel, -delta / dt, 0.35)
	elif event is InputEventMouseMotion:
		# Touch-emulated motion arrives before the drag event; keep it away
		# from buttons and sliders once the finger is swiping.
		if _moved and _down:
			get_viewport().set_input_as_handled()
	elif event is InputEventMouseButton:
		var mb := event as InputEventMouseButton
		if mb.button_index == MOUSE_BUTTON_LEFT and not mb.pressed and _moved:
			# The emulated release comes before the touch release: swallow it so a
			# swipe does not count as a tap.
			get_viewport().set_input_as_handled()
		elif mb.pressed:
			_fling = null


func _process(delta: float) -> void:
	if _fling == null:
		return
	if not is_instance_valid(_fling) or not _fling.is_visible_in_tree():
		_fling = null
		return
	if not _scroll_by(_fling, _fling_axis, _fling_v * delta):
		_fling = null
		return
	_fling_v *= exp(-FLING_DECAY * delta)
	if absf(_fling_v) < FLING_MIN:
		_fling = null


## Scrolls by px along axis. Returns false when already at the edge.
func _scroll_by(sc: ScrollContainer, axis: int, px: float) -> bool:
	var bar: ScrollBar = sc.get_h_scroll_bar() if axis == 0 else sc.get_v_scroll_bar()
	var before := bar.value
	bar.value = clampf(before + px, bar.min_value, maxf(bar.min_value, bar.max_value - bar.page))
	return not is_equal_approx(before, bar.value)


func _can_scroll(sc: ScrollContainer, axis: int) -> bool:
	if axis == 0:
		if sc.horizontal_scroll_mode == ScrollContainer.SCROLL_MODE_DISABLED:
			return false
		var hb := sc.get_h_scroll_bar()
		return hb.max_value - hb.page > 1.0
	if sc.vertical_scroll_mode == ScrollContainer.SCROLL_MODE_DISABLED:
		return false
	var vb := sc.get_v_scroll_bar()
	return vb.max_value - vb.page > 1.0


func _screen_rect(c: Control) -> Rect2:
	var xf := c.get_global_transform_with_canvas()
	return Rect2(xf.origin, c.size * xf.get_scale())


## The innermost (latest in tree order, i.e. drawn on top) scrollable container
## under the point that can move along the swipe axis.
func _find_scroll(pos: Vector2, axis: int) -> ScrollContainer:
	var all := get_tree().root.find_children("*", "ScrollContainer", true, false)
	for i in range(all.size() - 1, -1, -1):
		var sc := all[i] as ScrollContainer
		if sc == null or not sc.is_visible_in_tree():
			continue
		if not _screen_rect(sc).has_point(pos):
			continue
		if _can_scroll(sc, axis):
			return sc
	# The finger started on a fixed part of the screen (character, header,
	# speech bubble): scroll the screen's main list, as phone apps do.
	var best: ScrollContainer = null
	var best_area := 0.0
	for n in all:
		var sc := n as ScrollContainer
		if sc == null or not sc.is_visible_in_tree() or not _can_scroll(sc, axis):
			continue
		var r := _screen_rect(sc)
		if r.get_area() > best_area:
			best_area = r.get_area()
			best = sc
	return best


## Un-press whatever control took the touch, without firing it. BaseButton
## decides "released inside" from the last motion event, not the release
## position, so move the pointer far away first and release there.
func _cancel_gui_press() -> void:
	var far := Vector2(-100000, -100000)
	var mm := InputEventMouseMotion.new()
	mm.button_mask = MOUSE_BUTTON_MASK_LEFT
	mm.position = far
	mm.global_position = far
	var mb := InputEventMouseButton.new()
	mb.button_index = MOUSE_BUTTON_LEFT
	mb.pressed = false
	mb.position = far
	mb.global_position = far
	_injecting = true
	get_viewport().push_input(mm)
	get_viewport().push_input(mb)
	_injecting = false
