import { Bar } from 'react-chartjs-2';
import {
  CHART_GRID,
  CHART_SAGE,
  CHART_SAGE_TODAY,
  CHART_TICK,
} from '../lib/chartSetup';

interface CountBarsProps {
  labels: string[];
  values: number[];
  highlightIndex?: number;
  ariaLabel: string;
}

export function CountBars({ labels, values, highlightIndex, ariaLabel }: CountBarsProps) {
  const max = Math.max(1, ...values);

  return (
    <div className="relative h-[132px] w-full" role="img" aria-label={ariaLabel}>
      <Bar
        data={{
          labels,
          datasets: [
            {
              data: values,
              backgroundColor: values.map((_, index) =>
                index === highlightIndex ? CHART_SAGE_TODAY : CHART_SAGE
              ),
              borderRadius: 6,
              borderSkipped: false,
              maxBarThickness: 28,
            },
          ],
        }}
        options={{
          responsive: true,
          maintainAspectRatio: false,
          animation: false,
          plugins: {
            legend: { display: false },
            tooltip: {
              displayColors: false,
              callbacks: {
                label: (item) => `${item.parsed.y} `,
              },
            },
          },
          scales: {
            x: {
              grid: { display: false },
              ticks: {
                color: CHART_TICK,
                font: { size: 10, family: 'Manrope, sans-serif' },
                maxRotation: 0,
              },
              border: { display: false },
            },
            y: {
              beginAtZero: true,
              suggestedMax: max,
              ticks: {
                color: CHART_TICK,
                precision: 0,
                font: { size: 10, family: 'Manrope, sans-serif' },
                stepSize: max <= 4 ? 1 : undefined,
              },
              grid: { color: CHART_GRID },
              border: { display: false },
            },
          },
        }}
      />
    </div>
  );
}
