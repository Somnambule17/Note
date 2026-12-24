package com.instantsnotes.app.ui

import android.graphics.Bitmap
import android.graphics.BitmapFactory
import android.graphics.Paint
import android.graphics.PorterDuff
import android.graphics.PorterDuffXfermode
import android.util.Base64
import androidx.compose.foundation.Canvas
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.gestures.detectDragGestures
import androidx.compose.foundation.gestures.detectTapGestures
import androidx.compose.foundation.horizontalScroll
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.FilterChip
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.Slider
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableFloatStateOf
import androidx.compose.runtime.mutableStateListOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.StrokeCap
import androidx.compose.ui.graphics.StrokeJoin
import androidx.compose.ui.graphics.asImageBitmap
import androidx.compose.ui.graphics.drawscope.Stroke
import androidx.compose.ui.graphics.nativeCanvas
import androidx.compose.ui.graphics.toArgb
import androidx.compose.ui.input.pointer.pointerInput
import androidx.compose.ui.layout.onSizeChanged
import androidx.compose.ui.unit.IntSize
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import java.io.ByteArrayOutputStream
import kotlin.math.atan2
import kotlin.math.cos
import kotlin.math.hypot
import kotlin.math.min
import kotlin.math.sin

enum class DrawingTool(
    val label: String,
    val alpha: Float,
    val widthMultiplier: Float,
    val isEraser: Boolean = false
) {
    PEN("Stylo", 1.0f, 1.0f),
    MARKER("Marqueur", 0.85f, 2.2f),
    HIGHLIGHTER("Surligneur", 0.34f, 3.8f),
    BRUSH("Pinceau", 0.72f, 2.8f),
    ERASER("Gomme", 1.0f, 3.0f, isEraser = true)
}

private data class DrawStroke(
    val tool: DrawingTool,
    val color: Color,
    val widthPx: Float,
    val points: List<Offset>
)

private val QUICK_COLORS = listOf(
    Color(0xFFF8FAFC),
    Color(0xFF60A5FA),
    Color(0xFF34D399),
    Color(0xFFFBBF24),
    Color(0xFFF87171),
    Color(0xFFA78BFA),
    Color(0xFF0F172A)
)

fun decodeDrawingBitmap(raw: String?): Bitmap? {
    if (raw.isNullOrBlank()) return null
    return runCatching {
        val clean = raw.substringAfter("base64,", raw)
        val bytes = Base64.decode(clean, Base64.DEFAULT)
        BitmapFactory.decodeByteArray(bytes, 0, bytes.size)
    }.getOrNull()
}

private fun encodeStrokesToBase64(
    baseBitmap: Bitmap?,
    strokes: List<DrawStroke>,
    canvasWidth: Int,
    canvasHeight: Int
): String? {
    val w = canvasWidth.coerceAtLeast(320)
    val h = canvasHeight.coerceAtLeast(220)
    if (baseBitmap == null && strokes.isEmpty()) return null
    val bitmap = Bitmap.createBitmap(w, h, Bitmap.Config.ARGB_8888)
    val androidCanvas = android.graphics.Canvas(bitmap)
    if (baseBitmap != null) {
        val dest = android.graphics.Rect(0, 0, w, h)
        androidCanvas.drawBitmap(baseBitmap, null, dest, null)
    }
    strokes.forEach { stroke ->
        if (stroke.points.isEmpty()) return@forEach
        val paint = Paint(Paint.ANTI_ALIAS_FLAG).apply {
            style = Paint.Style.STROKE
            strokeCap = Paint.Cap.ROUND
            strokeJoin = Paint.Join.ROUND
            strokeWidth = stroke.widthPx * stroke.tool.widthMultiplier
            if (stroke.tool.isEraser) {
                xfermode = PorterDuffXfermode(PorterDuff.Mode.CLEAR)
                color = android.graphics.Color.TRANSPARENT
            } else {
                color = stroke.color.copy(alpha = stroke.tool.alpha).toArgb()
            }
        }
        val path = android.graphics.Path()
        val first = stroke.points.first()
        path.moveTo(first.x, first.y)
        if (stroke.points.size == 1) {
            path.lineTo(first.x + 0.5f, first.y + 0.5f)
        } else {
            for (i in 1 until stroke.points.size) {
                val p = stroke.points[i]
                path.lineTo(p.x, p.y)
            }
        }
        androidCanvas.drawPath(path, paint)
    }
    val stream = ByteArrayOutputStream()
    bitmap.compress(Bitmap.CompressFormat.PNG, 92, stream)
    return "data:image/png;base64," + Base64.encodeToString(stream.toByteArray(), Base64.NO_WRAP)
}

@Composable
fun DrawingPad(
    noteId: String,
    initialBase64: String?,
    onDrawingChange: (String?) -> Unit,
    modifier: Modifier = Modifier,
    compact: Boolean = false
) {
    var tool by remember { mutableStateOf(DrawingTool.PEN) }
    var hue by remember { mutableFloatStateOf(210f) }
    var saturation by remember { mutableFloatStateOf(0.85f) }
    var brightness by remember { mutableFloatStateOf(0.98f) }
    var strokeWidth by remember { mutableFloatStateOf(6f) }
    var showWheel by remember { mutableStateOf(false) }

    val activeColor = remember(hue, saturation, brightness) {
        Color(android.graphics.Color.HSVToColor(floatArrayOf(hue, saturation, brightness)))
    }

    var baseBitmap by remember(noteId) { mutableStateOf(decodeDrawingBitmap(initialBase64)) }
    val strokes = remember(noteId) { mutableStateListOf<DrawStroke>() }
    var currentPoints by remember(noteId) { mutableStateOf<List<Offset>>(emptyList()) }
    var canvasSize by remember { mutableStateOf(IntSize(640, 400)) }

    fun emitSnapshot() {
        val encoded = encodeStrokesToBase64(baseBitmap, strokes, canvasSize.width, canvasSize.height)
        onDrawingChange(encoded)
    }

    Column(
        modifier = modifier.fillMaxWidth(),
        verticalArrangement = Arrangement.spacedBy(8.dp)
    ) {
        // Stylos / outils
        Row(
            modifier = Modifier
                .fillMaxWidth()
                .horizontalScroll(rememberScrollState()),
            horizontalArrangement = Arrangement.spacedBy(6.dp)
        ) {
            DrawingTool.entries.forEach { t ->
                FilterChip(
                    selected = tool == t,
                    onClick = { tool = t },
                    label = { Text(t.label, fontSize = 12.sp) }
                )
            }
        }

        // Palette rapide + bouton roue chromatique
        Row(
            modifier = Modifier.fillMaxWidth(),
            verticalAlignment = Alignment.CenterVertically,
            horizontalArrangement = Arrangement.spacedBy(8.dp)
        ) {
            QUICK_COLORS.forEach { swatch ->
                Box(
                    modifier = Modifier
                        .size(26.dp)
                        .clip(CircleShape)
                        .background(swatch)
                        .border(
                            width = if (swatch == activeColor && !tool.isEraser) 2.5.dp else 1.dp,
                            color = if (swatch == activeColor && !tool.isEraser) {
                                MaterialTheme.colorScheme.primary
                            } else {
                                Color.White.copy(alpha = 0.25f)
                            },
                            shape = CircleShape
                        )
                        .clickable {
                            val hsv = FloatArray(3)
                            android.graphics.Color.colorToHSV(swatch.toArgb(), hsv)
                            hue = hsv[0]
                            saturation = hsv[1]
                            brightness = hsv[2]
                            if (tool.isEraser) tool = DrawingTool.PEN
                        }
                )
            }
            OutlinedButton(
                onClick = { showWheel = !showWheel },
                modifier = Modifier.height(34.dp)
            ) {
                Text(if (showWheel) "Masquer roue" else "Roue", fontSize = 12.sp)
            }
        }

        // Roue chromatique HSV interactive
        if (showWheel) {
            Row(
                modifier = Modifier
                    .fillMaxWidth()
                    .clip(RoundedCornerShape(16.dp))
                    .background(Color(0xFF0E1524))
                    .border(1.dp, Color(0xFF23304A), RoundedCornerShape(16.dp))
                    .padding(12.dp),
                verticalAlignment = Alignment.CenterVertically,
                horizontalArrangement = Arrangement.spacedBy(14.dp)
            ) {
                HsvColorWheel(
                    hue = hue,
                    saturation = saturation,
                    brightness = brightness,
                    onPick = { h, s ->
                        hue = h
                        saturation = s
                        if (tool.isEraser) tool = DrawingTool.PEN
                    },
                    modifier = Modifier.size(if (compact) 112.dp else 136.dp)
                )
                Column(
                    modifier = Modifier.weight(1f),
                    verticalArrangement = Arrangement.spacedBy(6.dp)
                ) {
                    Row(
                        verticalAlignment = Alignment.CenterVertically,
                        horizontalArrangement = Arrangement.spacedBy(8.dp)
                    ) {
                        Box(
                            modifier = Modifier
                                .size(24.dp)
                                .clip(CircleShape)
                                .background(activeColor)
                                .border(1.dp, Color.White.copy(alpha = 0.5f), CircleShape)
                        )
                        Text(
                            text = String.format("#%06X", 0xFFFFFF and activeColor.toArgb()),
                            fontSize = 12.sp,
                            color = Color.White
                        )
                    }
                    Text("Luminosité", fontSize = 11.sp, color = Color(0xFF94A3B8))
                    Slider(
                        value = brightness,
                        onValueChange = { brightness = it },
                        valueRange = 0.15f..1f
                    )
                }
            }
        }

        // Épaisseur + Annuler / Effacer
        Row(
            modifier = Modifier.fillMaxWidth(),
            verticalAlignment = Alignment.CenterVertically,
            horizontalArrangement = Arrangement.spacedBy(8.dp)
        ) {
            Text("${strokeWidth.toInt()}px", fontSize = 11.sp, color = MaterialTheme.colorScheme.onSurfaceVariant)
            Slider(
                value = strokeWidth,
                onValueChange = { strokeWidth = it },
                valueRange = 2f..20f,
                modifier = Modifier.weight(1f)
            )
            OutlinedButton(
                onClick = {
                    if (strokes.isNotEmpty()) {
                        strokes.removeAt(strokes.lastIndex)
                        emitSnapshot()
                    }
                },
                enabled = strokes.isNotEmpty()
            ) {
                Text("Annuler", fontSize = 12.sp)
            }
            OutlinedButton(
                onClick = {
                    strokes.clear()
                    baseBitmap = null
                    currentPoints = emptyList()
                    onDrawingChange(null)
                }
            ) {
                Text("Effacer", fontSize = 12.sp)
            }
        }

        // Zone de dessin au doigt
        val canvasModifier = if (compact) {
            Modifier
                .fillMaxWidth()
                .height(260.dp)
        } else {
            Modifier
                .fillMaxWidth()
                .weight(1f)
                .heightIn(min = 240.dp)
        }
        Box(
            modifier = canvasModifier
                .clip(RoundedCornerShape(18.dp))
                .background(Color(0xFF0A101C))
                .border(1.dp, Color(0xFF26334B), RoundedCornerShape(18.dp))
                .onSizeChanged { canvasSize = it }
                .pointerInput(tool, activeColor, strokeWidth) {
                    detectDragGestures(
                        onDragStart = { offset -> currentPoints = listOf(offset) },
                        onDrag = { change, _ ->
                            change.consume()
                            currentPoints = currentPoints + change.position
                        },
                        onDragEnd = {
                            if (currentPoints.isNotEmpty()) {
                                strokes.add(DrawStroke(tool, activeColor, strokeWidth, currentPoints))
                                currentPoints = emptyList()
                                emitSnapshot()
                            }
                        },
                        onDragCancel = { currentPoints = emptyList() }
                    )
                }
        ) {
            Canvas(modifier = Modifier.fillMaxSize()) {
                val nativeCanvas = drawContext.canvas.nativeCanvas
                val saveLayer = nativeCanvas.saveLayer(null, null)
                baseBitmap?.let { bmp ->
                    drawImage(
                        image = bmp.asImageBitmap(),
                        dstSize = IntSize(size.width.toInt(), size.height.toInt())
                    )
                }
                val allStrokes = if (currentPoints.isNotEmpty()) {
                    strokes + DrawStroke(tool, activeColor, strokeWidth, currentPoints)
                } else {
                    strokes
                }
                allStrokes.forEach { stroke ->
                    if (stroke.points.isEmpty()) return@forEach
                    val path = androidx.compose.ui.graphics.Path()
                    val first = stroke.points.first()
                    path.moveTo(first.x, first.y)
                    for (i in 1 until stroke.points.size) {
                        path.lineTo(stroke.points[i].x, stroke.points[i].y)
                    }
                    if (stroke.tool.isEraser) {
                        drawPath(
                            path = path,
                            color = Color.Transparent,
                            style = Stroke(
                                width = stroke.widthPx * stroke.tool.widthMultiplier,
                                cap = StrokeCap.Round,
                                join = StrokeJoin.Round
                            ),
                            blendMode = androidx.compose.ui.graphics.BlendMode.Clear
                        )
                    } else {
                        drawPath(
                            path = path,
                            color = stroke.color.copy(alpha = stroke.tool.alpha),
                            style = Stroke(
                                width = stroke.widthPx * stroke.tool.widthMultiplier,
                                cap = StrokeCap.Round,
                                join = StrokeJoin.Round
                            )
                        )
                    }
                }
                nativeCanvas.restoreToCount(saveLayer)
            }
        }
    }
}

@Composable
fun ColorWheelPaletteRow(
    label: String,
    hexValue: String,
    swatches: List<String>,
    onColorChange: (String) -> Unit,
    modifier: Modifier = Modifier
) {
    var showWheel by remember { mutableStateOf(false) }
    val initialHsv = remember {
        val c = runCatching { android.graphics.Color.parseColor(hexValue) }
            .getOrDefault(android.graphics.Color.parseColor("#152036"))
        FloatArray(3).also { android.graphics.Color.colorToHSV(c, it) }
    }
    var hue by remember { mutableFloatStateOf(initialHsv[0]) }
    var saturation by remember { mutableFloatStateOf(initialHsv[1]) }
    var brightness by remember { mutableFloatStateOf(initialHsv[2].coerceAtLeast(0.15f)) }

    Column(
        modifier = modifier.fillMaxWidth(),
        verticalArrangement = Arrangement.spacedBy(8.dp)
    ) {
        Text(label, fontSize = 13.sp, color = MaterialTheme.colorScheme.onSurfaceVariant)
        Row(
            modifier = Modifier
                .fillMaxWidth()
                .horizontalScroll(rememberScrollState()),
            verticalAlignment = Alignment.CenterVertically,
            horizontalArrangement = Arrangement.spacedBy(8.dp)
        ) {
            swatches.forEach { hex ->
                val swatchInt = runCatching { android.graphics.Color.parseColor(hex) }
                    .getOrDefault(android.graphics.Color.BLACK)
                val selected = hexValue.equals(hex, ignoreCase = true)
                Box(
                    modifier = Modifier
                        .size(28.dp)
                        .clip(CircleShape)
                        .background(Color(swatchInt))
                        .border(
                            width = if (selected) 2.5.dp else 1.dp,
                            color = if (selected) MaterialTheme.colorScheme.primary else Color.White.copy(alpha = 0.35f),
                            shape = CircleShape
                        )
                        .clickable {
                            val hsv = FloatArray(3)
                            android.graphics.Color.colorToHSV(swatchInt, hsv)
                            hue = hsv[0]
                            saturation = hsv[1]
                            brightness = hsv[2].coerceAtLeast(0.1f)
                            onColorChange(hex.uppercase())
                        }
                )
            }
            OutlinedButton(
                onClick = { showWheel = !showWheel },
                modifier = Modifier.height(34.dp)
            ) {
                Text(if (showWheel) "Masquer roue" else "Roue", fontSize = 12.sp)
            }
        }
        if (showWheel) {
            Row(
                modifier = Modifier
                    .fillMaxWidth()
                    .clip(RoundedCornerShape(16.dp))
                    .background(Color(0xFF0E1524))
                    .border(1.dp, Color(0xFF23304A), RoundedCornerShape(16.dp))
                    .padding(12.dp),
                verticalAlignment = Alignment.CenterVertically,
                horizontalArrangement = Arrangement.spacedBy(14.dp)
            ) {
                HsvColorWheel(
                    hue = hue,
                    saturation = saturation,
                    brightness = brightness,
                    onPick = { h, s ->
                        hue = h
                        saturation = s
                        val c = android.graphics.Color.HSVToColor(floatArrayOf(h, s, brightness))
                        onColorChange(String.format("#%06X", 0xFFFFFF and c))
                    },
                    modifier = Modifier.size(128.dp)
                )
                Column(
                    modifier = Modifier.weight(1f),
                    verticalArrangement = Arrangement.spacedBy(6.dp)
                ) {
                    val activeInt = android.graphics.Color.HSVToColor(floatArrayOf(hue, saturation, brightness))
                    Row(
                        verticalAlignment = Alignment.CenterVertically,
                        horizontalArrangement = Arrangement.spacedBy(8.dp)
                    ) {
                        Box(
                            modifier = Modifier
                                .size(24.dp)
                                .clip(CircleShape)
                                .background(Color(activeInt))
                                .border(1.dp, Color.White.copy(alpha = 0.5f), CircleShape)
                        )
                        Text(
                            text = String.format("#%06X", 0xFFFFFF and activeInt),
                            fontSize = 12.sp,
                            color = Color.White
                        )
                    }
                    Text("Luminosité", fontSize = 11.sp, color = Color(0xFF94A3B8))
                    Slider(
                        value = brightness,
                        onValueChange = { b ->
                            brightness = b
                            val c = android.graphics.Color.HSVToColor(floatArrayOf(hue, saturation, b))
                            onColorChange(String.format("#%06X", 0xFFFFFF and c))
                        },
                        valueRange = 0.1f..1f
                    )
                }
            }
        }
    }
}

@Composable
fun HsvColorWheel(
    hue: Float,
    saturation: Float,
    brightness: Float,
    onPick: (Float, Float) -> Unit,
    modifier: Modifier = Modifier
) {
    fun updateFromOffset(offset: Offset, size: IntSize) {
        val cx = size.width / 2f
        val cy = size.height / 2f
        val radius = min(cx, cy).coerceAtLeast(1f)
        val dx = offset.x - cx
        val dy = offset.y - cy
        val angle = (Math.toDegrees(atan2(dy.toDouble(), dx.toDouble())).toFloat() + 360f) % 360f
        val sat = (hypot(dx, dy) / radius).coerceIn(0f, 1f)
        onPick(angle, sat)
    }

    var wheelSize by remember { mutableStateOf(IntSize(136, 136)) }
    val wheelBitmap = remember(wheelSize, brightness) {
        val dim = min(wheelSize.width, wheelSize.height).coerceIn(64, 260)
        val bmp = Bitmap.createBitmap(dim, dim, Bitmap.Config.ARGB_8888)
        val cx = dim / 2f
        val cy = dim / 2f
        val radius = dim / 2f
        for (y in 0 until dim) {
            for (x in 0 until dim) {
                val dx = x - cx
                val dy = y - cy
                val dist = hypot(dx, dy)
                if (dist <= radius) {
                    val h = (Math.toDegrees(atan2(dy.toDouble(), dx.toDouble())).toFloat() + 360f) % 360f
                    val s = (dist / radius).coerceIn(0f, 1f)
                    bmp.setPixel(x, y, android.graphics.Color.HSVToColor(floatArrayOf(h, s, brightness)))
                }
            }
        }
        bmp.asImageBitmap()
    }

    Box(
        modifier = modifier
            .clip(CircleShape)
            .onSizeChanged { wheelSize = it }
            .pointerInput(Unit) {
                detectTapGestures { offset -> updateFromOffset(offset, wheelSize) }
            }
            .pointerInput(Unit) {
                detectDragGestures { change, _ ->
                    change.consume()
                    updateFromOffset(change.position, wheelSize)
                }
            }
    ) {
        Canvas(modifier = Modifier.fillMaxSize()) {
            drawImage(wheelBitmap, dstSize = IntSize(size.width.toInt(), size.height.toInt()))
            val radius = min(size.width, size.height) / 2f
            val rad = Math.toRadians(hue.toDouble())
            val cursorX = size.width / 2f + (cos(rad) * saturation * radius).toFloat()
            val cursorY = size.height / 2f + (sin(rad) * saturation * radius).toFloat()
            drawCircle(
                color = Color.White,
                radius = 7.dp.toPx(),
                center = Offset(cursorX, cursorY),
                style = Stroke(width = 2.5.dp.toPx())
            )
        }
    }
}
