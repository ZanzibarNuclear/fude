<script setup lang="ts">
import type { ForecastResponse } from '~/utils/types'

type DayGroup = {
  /** Local calendar day key YYYY-MM-DD */
  key: string
  label: string
  total: number
  hours: { hour: string; label: string; count: number }[]
}

const props = defineProps<{
  forecast: ForecastResponse | null
  loading?: boolean
}>()

const expanded = ref<string | null>(null)

function dayKey(d: Date): string {
  const y = d.getFullYear()
  const m = String(d.getMonth() + 1).padStart(2, '0')
  const day = String(d.getDate()).padStart(2, '0')
  return `${y}-${m}-${day}`
}

function dayLabel(d: Date, todayKey: string, tomorrowKey: string): string {
  const key = dayKey(d)
  if (key === todayKey) return 'Today'
  if (key === tomorrowKey) return 'Tomorrow'
  return d.toLocaleDateString(undefined, { weekday: 'short', month: 'short', day: 'numeric' })
}

function hourLabel(d: Date): string {
  return d.toLocaleTimeString(undefined, { hour: 'numeric' })
}

const days = computed((): DayGroup[] => {
  const hours = props.forecast?.hours ?? []
  if (!hours.length) return []

  const now = new Date()
  const todayKey = dayKey(now)
  const tomorrow = new Date(now)
  tomorrow.setDate(tomorrow.getDate() + 1)
  const tomorrowKey = dayKey(tomorrow)

  const map = new Map<string, DayGroup>()

  for (const bucket of hours) {
    if (bucket.count <= 0) continue
    const d = new Date(bucket.hour)
    const key = dayKey(d)
    let group = map.get(key)
    if (!group) {
      group = {
        key,
        label: dayLabel(d, todayKey, tomorrowKey),
        total: 0,
        hours: [],
      }
      map.set(key, group)
    }
    group.total += bucket.count
    group.hours.push({
      hour: bucket.hour,
      label: hourLabel(d),
      count: bucket.count,
    })
  }

  // Stable chronological order
  return [...map.values()].sort((a, b) => a.key.localeCompare(b.key))
})

const maxDayTotal = computed(() =>
  days.value.reduce((m, d) => Math.max(m, d.total), 0),
)

const maxHourCount = computed(() => {
  let m = 0
  for (const d of days.value) {
    for (const h of d.hours) m = Math.max(m, h.count)
  }
  return m
})

function toggle(key: string) {
  expanded.value = expanded.value === key ? null : key
}

function barWidth(count: number, max: number): string {
  if (max <= 0 || count <= 0) return '0%'
  return `${Math.max(6, Math.round((count / max) * 100))}%`
}
</script>

<template>
  <section class="card forecast" aria-labelledby="forecast-heading">
    <div class="forecast-head">
      <h2 id="forecast-heading">Next 48 hours</h2>
      <span v-if="forecast && !loading" class="muted forecast-total">
        {{ forecast.total }} upcoming
      </span>
    </div>

    <p v-if="loading" class="muted forecast-empty">Loading forecast…</p>
    <p v-else-if="!forecast || days.length === 0" class="muted forecast-empty">
      No reviews scheduled in the next 48 hours.
    </p>

    <ul v-else class="day-list" role="list">
      <li v-for="day in days" :key="day.key" class="day-item">
        <button
          type="button"
          class="day-row"
          :aria-expanded="expanded === day.key"
          :aria-controls="`forecast-hours-${day.key}`"
          @click="toggle(day.key)"
        >
          <span class="day-label">{{ day.label }}</span>
          <span class="day-bar-track" aria-hidden="true">
            <span
              class="day-bar"
              :style="{ width: barWidth(day.total, maxDayTotal) }"
            />
          </span>
          <span class="day-count">{{ day.total }}</span>
          <span class="day-chevron" aria-hidden="true">{{
            expanded === day.key ? '▾' : '▸'
          }}</span>
        </button>

        <ul
          v-if="expanded === day.key"
          :id="`forecast-hours-${day.key}`"
          class="hour-list"
          role="list"
        >
          <li v-for="h in day.hours" :key="h.hour" class="hour-row">
            <span class="hour-label">{{ h.label }}</span>
            <span class="hour-bar-track" aria-hidden="true">
              <span
                class="hour-bar"
                :style="{ width: barWidth(h.count, maxHourCount) }"
              />
            </span>
            <span class="hour-count">{{ h.count }}</span>
          </li>
        </ul>
      </li>
    </ul>
  </section>
</template>

<style scoped>
.forecast-head {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: 0.75rem;
  margin-bottom: 0.5rem;
}
.forecast-head h2 {
  margin: 0;
  font-size: 1rem;
}
.forecast-total {
  font-size: 0.85rem;
  white-space: nowrap;
}
.forecast-empty {
  margin: 0;
  font-size: 0.9rem;
}
.day-list,
.hour-list {
  list-style: none;
  margin: 0;
  padding: 0;
}
.day-item + .day-item {
  margin-top: 0.25rem;
}
.day-row {
  appearance: none;
  width: 100%;
  display: grid;
  grid-template-columns: 5.5rem 1fr auto 1rem;
  gap: 0.5rem;
  align-items: center;
  padding: 0.4rem 0.15rem;
  border: none;
  background: transparent;
  font: inherit;
  color: inherit;
  cursor: pointer;
  border-radius: 8px;
  text-align: left;
}
.day-row:hover {
  background: #faf9f7;
}
.day-label {
  font-weight: 600;
  font-size: 0.9rem;
}
.day-count,
.hour-count {
  font-variant-numeric: tabular-nums;
  font-weight: 700;
  font-size: 0.9rem;
  min-width: 1.5rem;
  text-align: right;
}
.day-chevron {
  color: var(--muted);
  font-size: 0.75rem;
  text-align: center;
}
.day-bar-track,
.hour-bar-track {
  display: block;
  height: 0.45rem;
  background: #f0ebe4;
  border-radius: 999px;
  overflow: hidden;
}
.day-bar,
.hour-bar {
  display: block;
  height: 100%;
  background: var(--accent);
  border-radius: 999px;
  opacity: 0.85;
}
.hour-list {
  margin: 0.15rem 0 0.35rem;
  padding: 0.25rem 0 0.15rem 0.35rem;
  border-left: 2px solid var(--border);
  margin-left: 0.35rem;
}
.hour-row {
  display: grid;
  grid-template-columns: 4.5rem 1fr auto;
  gap: 0.5rem;
  align-items: center;
  padding: 0.28rem 0.15rem;
}
.hour-label {
  font-size: 0.85rem;
  color: var(--muted);
}
.hour-bar {
  background: #52b788;
  opacity: 1;
}
</style>
