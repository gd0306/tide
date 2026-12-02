package cn.gd306.tideenglish.ui

import androidx.compose.animation.core.animateFloatAsState
import androidx.compose.foundation.Canvas
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Text
import androidx.compose.runtime.*
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.StrokeCap
import androidx.compose.ui.graphics.drawscope.Stroke
import androidx.compose.ui.graphics.PathEffect
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.heading
import androidx.compose.ui.semantics.selected
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.dp
import cn.gd306.tideenglish.R
import cn.gd306.tideenglish.core.DailyCheckIn
import cn.gd306.tideenglish.core.SessionRecord
import cn.gd306.tideenglish.core.nowSeconds
import java.time.DayOfWeek
import java.time.LocalDate
import java.time.YearMonth
import java.time.ZoneId
import java.time.format.DateTimeFormatter
import java.time.format.FormatStyle
import java.time.format.TextStyle
import java.util.Locale
import kotlinx.coroutines.delay
import cn.gd306.tideenglish.ui.tideStringResource as stringResource

@Composable
internal fun DailyCheckInScreen(records: List<SessionRecord>, activeCall: SessionRecord?, openTalk: () -> Unit) {
    var now by remember { mutableDoubleStateOf(nowSeconds()) }
    LaunchedEffect(activeCall?.id) {
        while (true) {
            now = nowSeconds()
            delay(if (activeCall == null) 15_000 else 1_000)
        }
    }
    val zone = ZoneId.systemDefault()
    val checkIn = remember(records, now, zone) { DailyCheckIn(records, now = now, zone = zone) }
    val liveSeconds = remember(records, activeCall, now, zone) {
        activeCall?.let { DailyCheckIn(records, it, now, zone).seconds(checkIn.today) } ?: checkIn.seconds(checkIn.today)
    }
    val bottom = WindowInsets.navigationBars.asPaddingValues().calculateBottomPadding()
    Box(Modifier.fillMaxSize(), contentAlignment = Alignment.TopCenter) {
        Column(Modifier.widthIn(max = 540.dp).fillMaxSize().verticalScroll(rememberScrollState())
            .padding(start = 22.dp, end = 22.dp, top = 16.dp, bottom = 108.dp + bottom),
            verticalArrangement = Arrangement.spacedBy(22.dp)) {
            Text(stringResource(R.string.check_in_title), style = MaterialTheme.typography.headlineLarge,
                modifier = Modifier.testTag("check-in-title").semantics { heading() })
            CheckInProgress(checkIn, liveSeconds, activeCall != null, openTalk)
            CheckInCalendar(checkIn)
        }
    }
}

@Composable
private fun CheckInProgress(checkIn: DailyCheckIn, seconds: Int, inCall: Boolean, openTalk: () -> Unit) {
    val done = checkIn.completed(checkIn.today)
    val foreground = MaterialTheme.colorScheme.onPrimary
    val accent = TideEnglishColors.Orange
    val fraction by animateFloatAsState((seconds.toFloat() / DailyCheckIn.GOAL).coerceIn(0f, 1f), label = "check-in progress")
    Column(Modifier.fillMaxWidth().background(accent, RoundedCornerShape(16.dp)).padding(18.dp),
        verticalArrangement = Arrangement.spacedBy(13.dp)) {
        Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(12.dp)) {
            Column(Modifier.weight(1f), verticalArrangement = Arrangement.spacedBy(3.dp)) {
                Text(stringResource(if (done) R.string.check_in_today_done else R.string.check_in_today_time),
                    style = MaterialTheme.typography.titleSmall, color = foreground)
                Text("${clock(seconds)} / 5:00", style = MaterialTheme.typography.headlineMedium,
                    color = foreground, modifier = Modifier.testTag("check-in-progress"))
                Text(when {
                    done -> stringResource(R.string.check_in_goal_reached)
                    seconds >= DailyCheckIn.GOAL -> stringResource(R.string.check_in_saving)
                    else -> stringResource(R.string.check_in_remaining, clock(DailyCheckIn.GOAL - seconds))
                },
                    style = MaterialTheme.typography.bodySmall, color = foreground)
            }
            Box(Modifier.size(70.dp), contentAlignment = Alignment.Center) {
                Canvas(Modifier.matchParentSize().padding(3.dp)) {
                    drawCircle(foreground.copy(alpha = .30f), radius = (size.minDimension - 3.dp.toPx()) / 2,
                        style = Stroke(2.dp.toPx(), pathEffect = PathEffect.dashPathEffect(floatArrayOf(2.dp.toPx(), 4.dp.toPx()))))
                    if (fraction > 0f) drawArc(foreground, -90f, 360f * fraction, useCenter = false,
                        style = Stroke(3.dp.toPx(), cap = StrokeCap.Round))
                }
                TideEnglishIcon(if (done) TideEnglishSymbol.Check else TideEnglishSymbol.Wave, color = foreground)
            }
        }
        HorizontalDivider(color = foreground.copy(alpha = .28f))
        Text(stringResource(R.string.check_in_streak, checkIn.currentStreak), style = MaterialTheme.typography.labelLarge, color = foreground)
        Button(openTalk, modifier = Modifier.testTag("check-in-talk"), shape = RoundedCornerShape(9.dp),
            colors = ButtonDefaults.buttonColors(containerColor = foreground, contentColor = accent)) {
            Text(stringResource(when {
                inCall -> R.string.check_in_return_call
                done -> R.string.check_in_continue
                else -> R.string.check_in_go_talk
            }))
        }
    }
}

@Composable
private fun CheckInCalendar(checkIn: DailyCheckIn) {
    var browsingMonth by rememberSaveable { mutableStateOf<String?>(null) }
    var browsingDate by rememberSaveable { mutableStateOf<String?>(null) }
    val current = YearMonth.from(checkIn.today)
    val month = browsingMonth?.let(YearMonth::parse)?.coerceAtMost(current) ?: current
    val chosen = browsingDate?.let(LocalDate::parse)?.takeIf { YearMonth.from(it) == month && !it.isAfter(checkIn.today) }
        ?: if (month == current) checkIn.today else month.atDay(1)
    val locale = Locale.forLanguageTag(LocalInterfaceLanguage.current.tag)
    val monthLabel = month.atDay(1).format(DateTimeFormatter.ofPattern(if (locale.language == "zh") "yyyy年M月" else "MMMM yyyy", locale))
    val offset = month.atDay(1).dayOfWeek.value - 1
    val weeks = (offset + month.lengthOfMonth() + 6) / 7
    Column(Modifier.fillMaxWidth().background(TideEnglishColors.Surface, RoundedCornerShape(16.dp)).padding(14.dp),
        verticalArrangement = Arrangement.spacedBy(9.dp)) {
        Row(verticalAlignment = Alignment.CenterVertically) {
            Text(monthLabel, Modifier.weight(1f).testTag("check-in-month").semantics { heading() }, style = MaterialTheme.typography.titleLarge)
            SoftRoundButton(TideEnglishSymbol.Back, stringResource(R.string.check_in_previous_month),
                onClick = { browsingMonth = month.minusMonths(1).toString(); browsingDate = null }, diameter = 44.dp)
            SoftRoundButton(TideEnglishSymbol.ChevronRight, stringResource(R.string.check_in_next_month),
                onClick = { browsingMonth = month.plusMonths(1).takeUnless { it == current }?.toString(); browsingDate = null },
                enabled = month < current, diameter = 44.dp)
        }
        Row(Modifier.fillMaxWidth()) {
            for (weekday in DayOfWeek.entries) {
                Text(weekday.getDisplayName(TextStyle.SHORT_STANDALONE, locale), Modifier.weight(1f),
                    color = TideEnglishColors.Secondary, style = MaterialTheme.typography.labelSmall, textAlign = TextAlign.Center)
            }
        }
        for (week in 0 until weeks) {
            Row(Modifier.fillMaxWidth()) {
                for (column in 0..6) {
                    val number = week * 7 + column - offset + 1
                    if (number in 1..month.lengthOfMonth()) {
                        val day = month.atDay(number)
                        CheckInDay(day, checkIn, day == chosen, locale, Modifier.weight(1f)) { browsingDate = day.toString() }
                    } else Spacer(Modifier.weight(1f))
                }
            }
        }
        HorizontalDivider(color = TideEnglishColors.Ink.copy(alpha = .15f))
        Text(chosen.format(DateTimeFormatter.ofLocalizedDate(FormatStyle.MEDIUM).withLocale(locale)),
            style = MaterialTheme.typography.titleSmall)
        Text(daySummary(chosen, checkIn), style = MaterialTheme.typography.bodySmall, color = TideEnglishColors.Secondary,
            modifier = Modifier.testTag("check-in-day-detail"))
    }
}

@Composable
private fun CheckInDay(day: LocalDate, checkIn: DailyCheckIn, chosen: Boolean, locale: Locale, modifier: Modifier, select: () -> Unit) {
    val done = checkIn.completed(day)
    val future = day.isAfter(checkIn.today)
    val accent = TideEnglishColors.Orange
    val foreground = if (done) MaterialTheme.colorScheme.onPrimary else if (future) TideEnglishColors.Secondary else TideEnglishColors.Ink
    val shape = RoundedCornerShape(9.dp)
    val label = "${day.format(DateTimeFormatter.ofLocalizedDate(FormatStyle.MEDIUM).withLocale(locale))}, ${daySummary(day, checkIn)}"
    Box(modifier.heightIn(min = 44.dp).padding(2.dp).clip(shape)
        .then(if (done) Modifier.background(accent) else if (chosen) Modifier.background(TideEnglishColors.Sage) else Modifier)
        .then(if (chosen) Modifier.border(1.dp, accent, shape) else Modifier)
        .clickable(enabled = !future, role = Role.Button, onClick = select)
        .semantics { contentDescription = label; selected = chosen }, contentAlignment = Alignment.Center) {
        Column(horizontalAlignment = Alignment.CenterHorizontally, modifier = Modifier.padding(vertical = 3.dp)) {
            Text(day.dayOfMonth.toString(), style = MaterialTheme.typography.labelMedium, color = foreground)
            Box(Modifier.size(9.dp), contentAlignment = Alignment.Center) {
                if (done) TideEnglishIcon(TideEnglishSymbol.Check, Modifier.size(9.dp), color = foreground)
                else if (checkIn.seconds(day) > 0) Canvas(Modifier.size(4.dp)) { drawCircle(accent) }
            }
        }
    }
}

@Composable
private fun daySummary(day: LocalDate, checkIn: DailyCheckIn): String {
    val seconds = checkIn.seconds(day)
    return if (seconds == 0) stringResource(if (day.isAfter(checkIn.today)) R.string.check_in_upcoming else R.string.check_in_no_time)
    else stringResource(if (checkIn.completed(day)) R.string.check_in_day_complete else R.string.check_in_day_pending, clock(seconds))
}

private fun clock(seconds: Int): String = "${seconds / 60}:${(seconds % 60).toString().padStart(2, '0')}"
