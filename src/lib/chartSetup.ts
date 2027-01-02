import {
  BarElement,
  CategoryScale,
  Chart as ChartJS,
  LinearScale,
  Tooltip,
} from 'chart.js';

ChartJS.register(CategoryScale, LinearScale, BarElement, Tooltip);

export const CHART_SAGE = '#8f9d77';
export const CHART_SAGE_TODAY = '#4E8768';
export const CHART_TICK = '#9AABBA';
export const CHART_GRID = 'rgba(255, 255, 255, 0.06)';
