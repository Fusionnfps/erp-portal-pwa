import { Component, OnDestroy, ViewChild, ElementRef, AfterViewInit } from '@angular/core';
import { CsvDataService } from '../../services/csv-data.service';
import { Chart, registerables } from 'chart.js';
Chart.register(...registerables);

const COLORS: any = { blue: '#4e8cff', cyan: '#22d3ee', green: '#34d399', purple: '#a78bfa', orange: '#fb923c', pink: '#f472b6', red: '#f87171', blueAlpha: 'rgba(78,140,255,0.2)', greenAlpha: 'rgba(52,211,153,0.2)', purpleAlpha: 'rgba(167,139,250,0.2)', orangeAlpha: 'rgba(251,146,60,0.2)' };
function formatCurrency(val: number): string { if (val >= 1e6) return '$' + (val / 1e6).toFixed(1) + 'M'; if (val >= 1e3) return '$' + (val / 1e3).toFixed(0) + 'K'; return '$' + val; }

@Component({ selector: 'app-customers', standalone: true, templateUrl: './customers.html', styleUrl: './customers.css' })
export class CustomersComponent implements AfterViewInit, OnDestroy {
  @ViewChild('radarChart') radarRef!: ElementRef<HTMLCanvasElement>;
  @ViewChild('npsLineChart') npsLineRef!: ElementRef<HTMLCanvasElement>;
  @ViewChild('segmentDoughnutChart') segmentDoughnutRef!: ElementRef<HTMLCanvasElement>;
  @ViewChild('ticketsBarChart') ticketsBarRef!: ElementRef<HTMLCanvasElement>;
  @ViewChild('ltvPolarChart') ltvPolarRef!: ElementRef<HTMLCanvasElement>;

  private charts: Chart[] = [];
  kpiSat = '—'; kpiNps = '—'; kpiRetention = '—'; kpiTickets = '—';

  constructor(private csvService: CsvDataService) {}

  ngAfterViewInit() {
    this.csvService.getCustomersData().subscribe(data => {
      Chart.defaults.color = '#8b92a8'; Chart.defaults.borderColor = 'rgba(42, 47, 66, 0.5)'; Chart.defaults.font.family = "'Inter', sans-serif";

      const avgSat = (data.reduce((s: number, r: any) => s + r.satisfaction_score, 0) / data.length).toFixed(1);
      const latestNPS = data.filter((r: any) => r.month === 'Dec');
      const avgNPS = latestNPS.length ? (latestNPS.reduce((s: number, r: any) => s + r.nps, 0) / latestNPS.length).toFixed(0) : '—';
      const avgRet = (data.reduce((s: number, r: any) => s + r.retention_rate, 0) / data.length).toFixed(1);
      const totalResolved = data.reduce((s: number, r: any) => s + r.tickets_resolved, 0);
      this.kpiSat = avgSat; this.kpiNps = avgNPS; this.kpiRetention = avgRet + '%'; this.kpiTickets = totalResolved.toLocaleString();

      const segments = ['Enterprise', 'Mid-Market', 'SMB', 'Startup'];
      const dimensions = ['quality_score', 'service_score', 'price_score', 'delivery_score', 'support_score'];
      const dimLabels = ['Quality', 'Service', 'Price', 'Delivery', 'Support'];
      const segColors = [COLORS.blue, COLORS.green, COLORS.purple, COLORS.orange];
      const segAlphas = [COLORS.blueAlpha, COLORS.greenAlpha, COLORS.purpleAlpha, COLORS.orangeAlpha];
      const monthOrder = ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];

      // Chart 1: Radar — Satisfaction Dimensions
      const radarDatasets = segments.map((seg, i) => {
        const segData = data.filter((r: any) => r.segment === seg);
        const avgScores = dimensions.map(d => segData.reduce((s: number, r: any) => s + r[d], 0) / segData.length);
        return { label: seg, data: avgScores, borderColor: segColors[i], backgroundColor: segAlphas[i], borderWidth: 2, pointRadius: 3, pointBackgroundColor: segColors[i] };
      });
      this.charts.push(new Chart(this.radarRef.nativeElement, {
        type: 'radar', data: { labels: dimLabels, datasets: radarDatasets },
        options: { responsive: true, maintainAspectRatio: false, plugins: { legend: { position: 'bottom', labels: { usePointStyle: true, padding: 12, font: { size: 11 } } } }, scales: { r: { beginAtZero: false, min: 60, max: 100, grid: { color: 'rgba(42,47,66,0.3)' }, angleLines: { color: 'rgba(42,47,66,0.3)' }, pointLabels: { font: { size: 11 } } } } }
      }));

      // Chart 2: Line — NPS Trend
      const npsDatasets = segments.map((seg, i) => {
        const segData = data.filter((r: any) => r.segment === seg);
        const npsVals = monthOrder.map(m => { const row = segData.find((r: any) => r.month === m); return row ? row.nps : null; });
        return { label: seg, data: npsVals, borderColor: segColors[i], backgroundColor: 'transparent', borderWidth: 2.5, tension: 0.4, pointRadius: 3, pointHoverRadius: 5, pointBackgroundColor: segColors[i] };
      });
      this.charts.push(new Chart(this.npsLineRef.nativeElement, {
        type: 'line', data: { labels: monthOrder, datasets: npsDatasets },
        options: { responsive: true, maintainAspectRatio: false, plugins: { legend: { position: 'top', labels: { usePointStyle: true, padding: 15 } } }, scales: { y: { title: { display: true, text: 'NPS Score', color: '#8b92a8' }, grid: { color: 'rgba(42,47,66,0.3)' } }, x: { grid: { display: false } } } }
      }));

      // Chart 3: Doughnut — Customer Segmentation by LTV
      const segLTV: any = {};
      segments.forEach(seg => { const segData = data.filter((r: any) => r.segment === seg); segLTV[seg] = segData.reduce((s: number, r: any) => s + r.lifetime_value, 0) / segData.length; });
      this.charts.push(new Chart(this.segmentDoughnutRef.nativeElement, {
        type: 'doughnut', data: { labels: segments, datasets: [{ data: segments.map(s => segLTV[s]), backgroundColor: segColors, borderColor: '#1e2233', borderWidth: 3, hoverOffset: 8 }] },
        options: { responsive: true, maintainAspectRatio: false, cutout: '65%', plugins: { legend: { position: 'bottom', labels: { usePointStyle: true, padding: 12, font: { size: 11 } } }, tooltip: { callbacks: { label: (ctx: any) => ctx.label + ': ' + formatCurrency(ctx.parsed) + ' avg LTV' } } } }
      }));

      // Chart 4: Bar — Tickets Opened vs Resolved
      const monthTicketsOpen: any = {}, monthTicketsRes: any = {};
      data.forEach((r: any) => { monthTicketsOpen[r.month] = (monthTicketsOpen[r.month] || 0) + r.tickets_opened; monthTicketsRes[r.month] = (monthTicketsRes[r.month] || 0) + r.tickets_resolved; });
      this.charts.push(new Chart(this.ticketsBarRef.nativeElement, {
        type: 'bar', data: { labels: monthOrder, datasets: [
          { label: 'Opened', data: monthOrder.map(m => monthTicketsOpen[m] || 0), backgroundColor: COLORS.orange, borderRadius: 6, borderSkipped: false, barPercentage: 0.7 },
          { label: 'Resolved', data: monthOrder.map(m => monthTicketsRes[m] || 0), backgroundColor: COLORS.green, borderRadius: 6, borderSkipped: false, barPercentage: 0.7 }
        ] },
        options: { responsive: true, maintainAspectRatio: false, plugins: { legend: { position: 'top', labels: { usePointStyle: true, padding: 20 } } }, scales: { y: { grid: { color: 'rgba(42,47,66,0.3)' } }, x: { grid: { display: false } } } }
      }));

      // Chart 5: Polar Area — Avg LTV by Segment
      this.charts.push(new Chart(this.ltvPolarRef.nativeElement, {
        type: 'polarArea', data: { labels: segments, datasets: [{ data: segments.map(s => segLTV[s]), backgroundColor: [COLORS.blueAlpha, COLORS.greenAlpha, COLORS.purpleAlpha, COLORS.orangeAlpha], borderColor: segColors, borderWidth: 2 }] },
        options: { responsive: true, maintainAspectRatio: false, plugins: { legend: { position: 'bottom', labels: { usePointStyle: true, padding: 15 } }, tooltip: { callbacks: { label: (ctx: any) => ctx.label + ': ' + formatCurrency(ctx.parsed.r) } } }, scales: { r: { grid: { color: 'rgba(42,47,66,0.3)' }, ticks: { display: false } } } }
      }));
    });
  }

  ngOnDestroy() { this.charts.forEach(c => c.destroy()); }
}
