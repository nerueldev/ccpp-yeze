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
		font_scale = clampf(sz.x / 460.0, 0.88, 1.15)
	else:
		font_scale = clampf(minf(sz.x / 1180.0, sz.y / 680.0), 0.85, 1.15)
	layout_changed.emit(is_portrait, viewport_size)


func scaled(px: int) -> int:
	return maxi(11, int(round(float(px) * font_scale)))
