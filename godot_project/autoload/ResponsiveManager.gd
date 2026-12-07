extends Node

signal layout_changed(is_portrait: bool, viewport_size: Vector2)

var viewport_size: Vector2 = Vector2(1280, 720)
var is_portrait: bool = false
var is_compact: bool = false
var font_scale: float = 1.0


func _ready() -> void:
	get_viewport().size_changed.connect(_on_size_changed)
	call_deferred("_on_size_changed")


func _on_size_changed() -> void:
	var root := get_tree().root
	if root == null:
		return
	var win_sz := Vector2(DisplayServer.window_get_size())
	if win_sz.x <= 1.0 or win_sz.y <= 1.0:
		win_sz = root.get_visible_rect().size
	var portrait_now := win_sz.y > win_sz.x * 1.03
	# canvas_items stretch already fits 1280x720. In portrait that fit is
	# width-bound and tiny, so zoom until the logical width is ~420px.
	var target_scale := 1.0
	var fit := maxf(minf(win_sz.x / 1280.0, win_sz.y / 720.0), 0.001)
	if portrait_now:
		target_scale = clampf((win_sz.x / 420.0) / fit, 1.0, 4.0)
	else:
		# A phone on its side is ~340-430 CSS px tall: fitting 720 logical px
		# into that halves every font. Zoom so text keeps a readable size.
		var dpr := maxf(1.0, DisplayServer.screen_get_scale())
		var css_h := win_sz.y / dpr
		if css_h < 560.0:
			var want_h := clampf(css_h * 1.4, 440.0, 720.0)
			target_scale = clampf((win_sz.y / fit) / want_h, 1.0, 2.0)
	if absf(root.content_scale_factor - target_scale) > 0.05:
		root.content_scale_factor = target_scale
		call_deferred("_emit_layout")
		return
	_emit_layout()


func _emit_layout() -> void:
	var vp := get_viewport()
	if vp == null:
		return
	var sz := vp.get_visible_rect().size
	if sz.x <= 1.0 or sz.y <= 1.0:
		return
	viewport_size = sz
	is_portrait = sz.y > sz.x * 1.03
	is_compact = sz.x < 780.0 or sz.y < 520.0
	if is_portrait:
		font_scale = clampf(sz.x / 520.0, 0.95, 1.15)
	else:
		font_scale = clampf(minf(sz.x / 1180.0, sz.y / 680.0), 0.88, 1.15)
	layout_changed.emit(is_portrait, viewport_size)


func scaled(px: int) -> int:
	return maxi(11, int(round(float(px) * font_scale)))
