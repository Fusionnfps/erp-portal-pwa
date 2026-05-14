import { Component, OnDestroy, ViewChild, ElementRef, AfterViewInit } from '@angular/core';
import { CsvDataService } from '../../services/csv-data.service';
import { Chart, registerables } from 'chart.js';
Chart.register(...registerables);

const COLORS: any = { blue: '#4e8cff', cyan: '#22d3ee', green: '#34d399', purple: '#a78bfa', orange: '#fb923c', pink: '#f472b6', red: '#f87171', blueAlpha: 'rgba(78,140,255,0.2)', greenAlpha: 'rgba(52,211,153,0.2)', purpleAlpha: 'rgba(167,139,250,0.2)', orangeAlpha: 'rgba(251,146,60,0.2)', pinkAlpha: 'rgba(244,114,182,0.2)', cyanAlpha: 'rgba(34,211,238,0.2)' };
function formatCurrency(val: number): string { if (val >= 1e6) return '$' + (val / 1e6).toFixed(1) + 'M'; if (val >= 1e3) return '$' + (val / 1e3).toFixed(0) + 'K'; return '$' + val; }

@Component({ selector: 'app-production', standalone: true, templateUrl: './production.html', styleUrl: './production.css' })
export class ProductionComponent implements AfterViewInit, OnDestroy {
  @ViewChild('outputBarChart') outputBarRef!: ElementRef<HTMLCanvasElement>;
  @ViewChild('downtimeDoughnutChart') downtimeDoughnutRef!: ElementRef<HTMLCanvasElement>;
  @ViewChild('oeeLineChart') oeeLineRef!: ElementRef<HTMLCanvasElement>;
  @ViewChild('defectBubbleChart') defectBubbleRef!: ElementRef<HTMLCanvasElement>;
  @ViewChild('costStackedChart') costStackedRef!: ElementRef<HTMLCanvasElement>;

  private charts: Chart[] = [];
  kpiOutput = '—'; kpiOee = '—'; kpiDefect = '—'; kpiUtil = '—';

  constructor(private csvService: CsvDataService) {}

  ngAfterViewInit() {
    this.csvService.getProductionData().subscribe(data => {
      Chart.defaults.color = '#8b92a8'; Chart.defaults.borderColor = 'rgba(42, 47, 66, 0.5)'; Chart.defaults.font.family = "'Inter', sans-serif";

      this.kpiOutput = data.reduce((s: number, r: any) => s + r.units_produced, 0).toLocaleString();
      this.kpiOee = (data.reduce((s: number, r: any) => s + r.oee, 0) / data.length).toFixed(1) + '%';
      this.kpiDefect = (data.reduce((s: number, r: any) => s + r.scrap_rate, 0) / data.length).toFixed(2) + '%';
      this.kpiUtil = (data.reduce((s: number, r: any) => s + r.utilization_rate, 0) / data.length).toFixed(1) + '%';

      const monthOrder = ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];
      const products = ['Widget A', 'Widget B', 'Gadget X', 'Gadget Y'];
      const prodColors = [COLORS.blue, COLORS.green, COLORS.purple, COLORS.orange];

      // Chart 1: Bar — Monthly Output by Product
      const barDatasets = products.map((prod, i) => {
        const vals = monthOrder.map(m => { const row = data.find((r: any) => r.month === m && r.product === prod); return row ? row.units_produced : 0; });
        return { label: prod, data: vals, backgroundColor: prodColors[i], borderRadius: 4, borderSkipped: false };
      });
      this.charts.push(new Chart(this.outputBarRef.nativeElement, {
        type: 'bar', data: { labels: monthOrder, datasets: barDatasets },
        options: { responsive: true, maintainAspectRatio: false, plugins: { legend: { position: 'top', labels: { usePointStyle: true, padding: 15 } } }, scales: { y: { ticks: { callback: (v: any) => v.toLocaleString() }, grid: { color: 'rgba(42,47,66,0.3)' } }, x: { grid: { display: false } } } }
      }));

      // Chart 2: Doughnut — Downtime Causes
      const downtimeCauses: any = {};
      data.forEach((r: any) => { if (r.downtime_cause) downtimeCauses[r.downtime_cause] = (downtimeCauses[r.downtime_cause] || 0) + r.downtime_cause_hours; });
      this.charts.push(new Chart(this.downtimeDoughnutRef.nativeElement, {
        type: 'doughnut', data: { labels: Object.keys(downtimeCauses), datasets: [{ data: Object.values(downtimeCauses) as number[], backgroundColor: [COLORS.blue, COLORS.green, COLORS.purple, COLORS.orange, COLORS.pink], borderColor: '#1e2233', borderWidth: 3, hoverOffset: 8 }] },
        options: { responsive: true, maintainAspectRatio: false, cutout: '60%', plugins: { legend: { position: 'bottom', labels: { usePointStyle: true, padding: 12, font: { size: 11 } } }, tooltip: { callbacks: { label: (ctx: any) => ctx.label + ': ' + ctx.parsed + ' hrs' } } } }
      }));

      // Chart 3: Line — OEE Trend
      const oeeDatasets = products.map((prod, i) => {
        const vals = monthOrder.map(m => { const row = data.find((r: any) => r.month === m && r.product === prod); return row ? row.oee : null; });
        return { label: prod, data: vals, borderColor: prodColors[i], backgroundColor: 'transparent', borderWidth: 2.5, tension: 0.4, pointRadius: 3, pointHoverRadius: 5, pointBackgroundColor: prodColors[i] };
      });
      this.charts.push(new Chart(this.oeeLineRef.nativeElement, {
        type: 'line', data: { labels: monthOrder, datasets: oeeDatasets },
        options: { responsive: true, maintainAspectRatio: false, plugins: { legend: { position: 'top', labels: { usePointStyle: true, padding: 15 } } }, scales: { y: { title: { display: true, text: 'OEE (%)', color: '#8b92a8' }, min: 70, grid: { color: 'rgba(42,47,66,0.3)' } }, x: { grid: { display: false } } } }
      }));

      // Chart 4: Bubble — Defect Rate vs Volume
      const bubbleDatasets = products.map((prod, i) => {
        const prodData = data.filter((r: any) => r.product === prod);
        const points = prodData.map((r: any) => ({ x: r.units_produced, y: (r.units_defective / r.units_produced * 100), r: Math.max(4, r.units_defective / 30) }));
        return { label: prod, data: points, backgroundColor: prodColors[i] + '80', borderColor: prodColors[i], borderWidth: 1.5 };
      });
      this.charts.push(new Chart(this.defectBubbleRef.nativeElement, {
        type: 'bubble', data: { datasets: bubbleDatasets },
        options: { responsive: true, maintainAspectRatio: false, plugins: { legend: { position: 'top', labels: { usePointStyle: true, padding: 15 } } }, scales: { x: { title: { display: true, text: 'Units Produced', color: '#8b92a8' }, grid: { color: 'rgba(42,47,66,0.3)' } }, y: { title: { display: true, text: 'Defect Rate (%)', color: '#8b92a8' }, grid: { color: 'rgba(42,47,66,0.3)' } } } }
      }));

      // Chart 5: Stacked Bar — Labor vs Material Cost by Quarter
      const quarters = ['Q1', 'Q2', 'Q3', 'Q4'];
      const qIndices: any = { Q1: ['Jan','Feb','Mar'], Q2: ['Apr','May','Jun'], Q3: ['Jul','Aug','Sep'], Q4: ['Oct','Nov','Dec'] };
      const laborByQ = quarters.map(q => data.filter((r: any) => qIndices[q].includes(r.month)).reduce((s: number, r: any) => s + r.labor_cost, 0));
      const matByQ = quarters.map(q => data.filter((r: any) => qIndices[q].includes(r.month)).reduce((s: number, r: any) => s + r.material_cost, 0));
      this.charts.push(new Chart(this.costStackedRef.nativeElement, {
        type: 'bar', data: { labels: quarters, datasets: [
          { label: 'Labor Cost', data: laborByQ, backgroundColor: COLORS.purple, borderRadius: 4, borderSkipped: false },
          { label: 'Material Cost', data: matByQ, backgroundColor: COLORS.cyan, borderRadius: 4, borderSkipped: false }
        ] },
        options: { responsive: true, maintainAspectRatio: false, plugins: { legend: { position: 'top', labels: { usePointStyle: true, padding: 20 } }, tooltip: { callbacks: { label: (ctx: any) => ctx.dataset.label + ': ' + formatCurrency(ctx.parsed.y) } } }, scales: { x: { stacked: true, grid: { display: false } }, y: { stacked: true, ticks: { callback: (v: any) => formatCurrency(v) }, grid: { color: 'rgba(42,47,66,0.3)' } } } }
      }));
    });
  }

  ngOnDestroy() { this.charts.forEach(c => c.destroy()); }
}
