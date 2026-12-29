package com.safelock.app.ui.components

import androidx.compose.foundation.Canvas
import androidx.compose.foundation.gestures.detectDragGestures
import androidx.compose.foundation.gestures.detectTapGestures
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.size
import androidx.compose.material3.Button
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.graphics.StrokeCap
import androidx.compose.ui.input.pointer.pointerInput
import androidx.compose.ui.unit.dp
import kotlin.math.hypot

@Composable
fun PatternLockGrid(
    enabled: Boolean = true,
    isError: Boolean = false,
    minDots: Int = 4,
    actionLabel: String = "Confirm",
    onPatternComplete: (String) -> Unit
) {
    var selected by remember { mutableStateOf<List<Int>>(emptyList()) }
    var dragPos by remember { mutableStateOf<Offset?>(null) }

    val primaryColor = if (isError) MaterialTheme.colorScheme.error else MaterialTheme.colorScheme.primary
    val inactiveRing = MaterialTheme.colorScheme.outline.copy(alpha = 0.55f)
    val inactiveDot = MaterialTheme.colorScheme.onSurfaceVariant.copy(alpha = 0.7f)

    fun dotCenter(index: Int, width: Float, height: Float): Offset {
        val col = index % 3
        val row = index / 3
        val stepX = width / 3f
        val stepY = height / 3f
        return Offset(stepX * col + stepX / 2f, stepY * row + stepY / 2f)
    }

    fun hitNode(pos: Offset, width: Float, height: Float): Int? {
        val hitRadius = minOf(width, height) / 7f
        for (i in 0..8) {
            val c = dotCenter(i, width, height)
            if (hypot(pos.x - c.x, pos.y - c.y) <= hitRadius) return i
        }
        return null
    }

    Column(
        horizontalAlignment = Alignment.CenterHorizontally,
        verticalArrangement = Arrangement.spacedBy(10.dp)
    ) {
        Canvas(
            modifier = Modifier
                .size(234.dp)
                .pointerInput(enabled) {
                    if (!enabled) return@pointerInput
                    detectTapGestures { offset ->
                        val w = size.width.toFloat()
                        val h = size.height.toFloat()
                        val hit = hitNode(offset, w, h)
                        if (hit != null && hit !in selected) {
                            selected = selected + hit
                        }
                    }
                }
                .pointerInput(enabled) {
                    if (!enabled) return@pointerInput
                    detectDragGestures(
                        onDragStart = { start ->
                            val w = size.width.toFloat()
                            val h = size.height.toFloat()
                            dragPos = start
                            val hit = hitNode(start, w, h)
                            if (hit != null) selected = listOf(hit)
                        },
                        onDrag = { change, _ ->
                            change.consume()
                            val w = size.width.toFloat()
                            val h = size.height.toFloat()
                            dragPos = change.position
                            val hit = hitNode(change.position, w, h)
                            if (hit != null && hit !in selected) {
                                selected = selected + hit
                            }
                        },
                        onDragEnd = {
                            dragPos = null
                            if (selected.size >= minDots) {
                                val serialized = selected.joinToString("-")
                                selected = emptyList()
                                onPatternComplete(serialized)
                            }
                        },
                        onDragCancel = {
                            dragPos = null
                        }
                    )
                }
        ) {
            val w = size.width
            val h = size.height

            // Lines between selected nodes
            for (i in 0 until selected.size - 1) {
                drawLine(
                    color = primaryColor.copy(alpha = 0.85f),
                    start = dotCenter(selected[i], w, h),
                    end = dotCenter(selected[i + 1], w, h),
                    strokeWidth = 10f,
                    cap = StrokeCap.Round
                )
            }
            val last = selected.lastOrNull()
            val curDrag = dragPos
            if (last != null && curDrag != null) {
                drawLine(
                    color = primaryColor.copy(alpha = 0.45f),
                    start = dotCenter(last, w, h),
                    end = curDrag,
                    strokeWidth = 8f,
                    cap = StrokeCap.Round
                )
            }

            // 9 nodes
            for (i in 0..8) {
                val center = dotCenter(i, w, h)
                val active = i in selected
                drawCircle(
                    color = if (active) primaryColor.copy(alpha = 0.2f) else inactiveRing.copy(alpha = 0.14f),
                    radius = if (active) 30f else 22f,
                    center = center
                )
                drawCircle(
                    color = if (active) primaryColor else inactiveDot,
                    radius = if (active) 12f else 8f,
                    center = center
                )
            }
        }

        Row(horizontalArrangement = Arrangement.spacedBy(10.dp)) {
            OutlinedButton(
                enabled = enabled && selected.isNotEmpty(),
                onClick = { selected = emptyList() }
            ) {
                Text("Clear")
            }
            Button(
                enabled = enabled && selected.size >= minDots,
                onClick = {
                    val serialized = selected.joinToString("-")
                    selected = emptyList()
                    onPatternComplete(serialized)
                }
            ) {
                Text("$actionLabel (${selected.size})")
            }
        }
    }
}
