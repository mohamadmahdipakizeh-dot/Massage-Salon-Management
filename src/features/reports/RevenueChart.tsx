import type { ReportPeriod } from '../../lib/reports/reportPeriods'
import type { DailyRow } from '../../lib/reports/reportStats'
import {
  buildChartPoints,
  CHART_HEIGHT,
  CHART_PADDING,
  CHART_WIDTH,
  getLabelStep,
  getNiceMax,
} from './chartGeometry'
import {
  CHART_EMPTY,
  CHART_TITLE,
  CHART_UNIT_NOTE,
  formatAmount,
  formatJalaliDayNumber,
  getChartDescription,
  getChartPointText,
} from './reportsMessages'

interface RevenueChartProps {
  period: ReportPeriod
  // One row for every day of the period (including days without revenue).
  rows: readonly DailyRow[]
}

// The horizontal grid lines, as fractions of the maximum (0 = bottom line).
const GRID_FRACTIONS = [0, 0.5, 1]

// A point-to-point line chart of the revenue of each day, drawn with plain SVG
// (no chart library). Time flows from right to left, like the rest of the
// right-to-left app. Each point has a tooltip with its day and amount; the
// daily table below the chart holds the same numbers as text.
function RevenueChart({ period, rows }: RevenueChartProps) {
  const revenues = rows.map((row) => row.revenueToman)
  const hasRevenue = revenues.some((value) => value > 0)

  return (
    <section className="reports-card" aria-labelledby="reports-chart-title">
      <h2 id="reports-chart-title" className="reports-section-title">
        {CHART_TITLE}
      </h2>

      {!hasRevenue ? (
        <p className="reports-empty">{CHART_EMPTY}</p>
      ) : (
        <ChartDrawing period={period} rows={rows} revenues={revenues} />
      )}
    </section>
  )
}

interface ChartDrawingProps {
  period: ReportPeriod
  rows: readonly DailyRow[]
  revenues: readonly number[]
}

// The SVG itself. It is only drawn when at least one day has revenue.
function ChartDrawing({ period, rows, revenues }: ChartDrawingProps) {
  const max = getNiceMax(Math.max(...revenues))
  const points = buildChartPoints(revenues, max)
  const labelStep = getLabelStep(rows.length)

  const bottom = CHART_HEIGHT - CHART_PADDING.bottom
  const innerHeight = bottom - CHART_PADDING.top
  const lineText = points.map((point) => `${point.x},${point.y}`).join(' ')

  return (
    <>
      <p className="reports-chart__unit">{CHART_UNIT_NOTE}</p>
      <svg
        className="reports-chart"
        viewBox={`0 0 ${CHART_WIDTH} ${CHART_HEIGHT}`}
        role="img"
        aria-label={getChartDescription(period)}
        // The drawing is positioned with absolute coordinates, so it is kept
        // left to right inside; the right-to-left order is in the coordinates.
        style={{ direction: 'ltr' }}
      >
        {/* Grid lines and the amounts of the vertical axis. */}
        {GRID_FRACTIONS.map((fraction) => {
          const y = bottom - fraction * innerHeight
          return (
            <g key={fraction}>
              <line
                className="reports-chart__grid"
                x1={CHART_PADDING.left}
                x2={CHART_WIDTH - CHART_PADDING.right}
                y1={y}
                y2={y}
              />
              <text
                className="reports-chart__axis-text"
                x={CHART_PADDING.left - 8}
                y={y + 4}
                textAnchor="end"
              >
                {formatAmount(max * fraction)}
              </text>
            </g>
          )
        })}

        {/* The line that joins the points. */}
        <polyline className="reports-chart__line" points={lineText} />

        {/* The points, with a tooltip each, and the day numbers below. */}
        {points.map((point, index) => {
          const row = rows[index]
          if (row === undefined) {
            return null
          }
          return (
            <g key={row.date}>
              <circle className="reports-chart__point" cx={point.x} cy={point.y} r={4}>
                <title>{getChartPointText(row.date, row.revenueToman)}</title>
              </circle>
              {index % labelStep === 0 && (
                <text
                  className="reports-chart__axis-text"
                  x={point.x}
                  y={CHART_HEIGHT - 10}
                  textAnchor="middle"
                >
                  {formatJalaliDayNumber(row.date)}
                </text>
              )}
            </g>
          )
        })}
      </svg>
    </>
  )
}

export default RevenueChart
