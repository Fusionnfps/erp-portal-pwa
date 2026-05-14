import { Component, OnInit, OnDestroy, ViewChild, ElementRef, AfterViewInit } from '@angular/core';
import { CsvDataService } from '../../services/csv-data.service';
import { Chart, registerables } from 'chart.js';

Chart.register(...registerables);

const COLORS: any = {
  blue: '#4e8cff', cyan: '#22d3ee', green: '#34d399',
  purple: '#a78bfa', orange: '#fb923c', pink: '#f472b6', red: '#f87171',
  blueAlpha: 'rgba(78,140,255,0.15)', greenAlpha: 'rgba(52,211,153,0.15)',
  purpleAlpha: 'rgba(167,139,250,0.15)', orangeAlpha: 'rgba(251,146,60,0.15)'
};

function formatCurrency(val: number): string {
  if (val >= 1e6) return '$' + (val / 1e6).toFixed(1) + 'M';
  if (val >= 1e3) return '$' + (val / 1e3).toFixed(0) + 'K';
  return '$' + val;
}

@Component({
  selector: 'app-sales',
  standalone: true,
  templateUrl: './sales.html',
  styleUrl: './sales.css'
})
export class SalesComponent implements AfterViewInit, OnDestroy {
  @ViewChild('salesVsTargetChart') salesVsTargetRef!: ElementRef<HTMLCanvasElement>;
  @ViewChild('productPieChart') productPieRef!: ElementRef<HTMLCanvasElement>;
  @ViewChild('regionBarChart') regionBarRef!: ElementRef<HTMLCanvasElement>;
  @ViewChild('repBarChart') repBarRef!: ElementRef<HTMLCanvasElement>;
  @ViewChild('scatterChart') scatterRef!: ElementRef<HTMLCanvasElement>;

  private charts: Chart[] = [];
  kpiSalesRev = '—'; kpiUnits = '—'; kpiDeals = '—'; kpiConv = '—';

  constructor(private csvService: CsvDataService) {}

  ngAfterViewInit() {
    this.csvService.getSalesData().subscribe(data => {
      // KPIs
      const totalRev = data.reduce((s: number, r: any) => s + r.revenue, 0);
      const totalUnits = data.reduce((s: number, r: any) => s + r.units_sold, 0);
      const totalDeals = data.reduce((s: number, r: any) => s + r.deals_closed, 0);
      const avgConv = (data.reduce((s: number, r: any) => s + r.conversion_rate, 0) / data.length).toFixed(1);
      this.kpiSalesRev = formatCurrency(totalRev);
      this.kpiUnits = totalUnits.toLocaleString();
      this.kpiDeals = totalDeals.toLocaleString();
      this.kpiConv = avgConv + '%';

      Chart.defaults.color = '#8b92a8';
      Chart.defaults.borderColor = 'rgba(42, 47, 66, 0.5)';
      Chart.defaults.font.family = "'Inter', sans-serif";

      const monthOrder = ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];

      // Chart 1: Line — Sales vs Target
      const monthlyRev: any = {}, monthlyTarget: any = {};
      data.forEach((r: any) => { monthlyRev[r.month] = (monthlyRev[r.month] || 0) + r.revenue; monthlyTarget[r.month] = (monthlyTarget[r.month] || 0) + r.target; });

      this.charts.push(new Chart(this.salesVsTargetRef.nativeElement, {
        type: 'line',
        data: { labels: monthOrder, datasets: [
          { label: 'Actual Revenue', data: monthOrder.map(m => monthlyRev[m] || 0), borderColor: COLORS.green, backgroundColor: COLORS.greenAlpha, borderWidth: 2.5, tension: 0.4, fill: false, pointRadius: 4, pointHoverRadius: 6, pointBackgroundColor: COLORS.green },
          { label: 'Target', data: monthOrder.map(m => monthlyTarget[m] || 0), borderColor: COLORS.purple, backgroundColor: COLORS.purpleAlpha, borderWidth: 2, borderDash: [6, 4], tension: 0.4, fill: false, pointRadius: 3, pointHoverRadius: 5, pointBackgroundColor: COLORS.purple }
        ] },
        options: { responsive: true, maintainAspectRatio: false, plugins: { legend: { position: 'top', labels: { usePointStyle: true, padding: 20 } }, tooltip: { callbacks: { label: (ctx: any) => ctx.dataset.label + ': ' + formatCurrency(ctx.parsed.y) } } }, scales: { y: { ticks: { callback: (v: any) => formatCurrency(v) }, grid: { color: 'rgba(42,47,66,0.3)' } }, x: { grid: { display: false } } } }
      }));

      // Chart 2: Pie — Revenue by Product Line
      const prodRev: any = {};
      data.forEach((r: any) => { prodRev[r.product_line] = (prodRev[r.product_line] || 0) + r.revenue; });
      this.charts.push(new Chart(this.productPieRef.nativeElement, {
        type: 'pie',
        data: { labels: Object.keys(prodRev), datasets: [{ data: Object.values(prodRev) as number[], backgroundColor: [COLORS.blue, COLORS.green, COLORS.purple], borderColor: '#1e2233', borderWidth: 3, hoverOffset: 8 }] },
        options: { responsive: true, maintainAspectRatio: false, plugins: { legend: { position: 'bottom', labels: { usePointStyle: true, padding: 15, font: { size: 11 } } }, tooltip: { callbacks: { label: (ctx: any) => ctx.label + ': ' + formatCurrency(ctx.parsed) } } } }
      }));

      // Chart 3: Bar — Revenue by Region
      const regionRev: any = {};
      data.forEach((r: any) => { regionRev[r.region] = (regionRev[r.region] || 0) + r.revenue; });
      this.charts.push(new Chart(this.regionBarRef.nativeElement, {
        type: 'bar',
        data: { labels: Object.keys(regionRev), datasets: [{ label: 'Revenue', data: Object.values(regionRev) as number[], backgroundColor: [COLORS.blue, COLORS.green, COLORS.purple, COLORS.orange], borderRadius: 8, borderSkipped: false, barPercentage: 0.6 }] },
        options: { responsive: true, maintainAspectRatio: false, plugins: { legend: { display: false }, tooltip: { callbacks: { label: (ctx: any) => 'Revenue: ' + formatCurrency(ctx.parsed.y) } } }, scales: { y: { ticks: { callback: (v: any) => formatCurrency(v) }, grid: { color: 'rgba(42,47,66,0.3)' } }, x: { grid: { display: false } } } }
      }));

      // Chart 4: Horizontal Bar — Top Reps by Deals
      const repDeals: any = {};
      data.forEach((r: any) => { repDeals[r.rep_name] = (repDeals[r.rep_name] || 0) + r.deals_closed; });
      const sortedReps = Object.entries(repDeals).sort((a: any, b: any) => b[1] - a[1]);
      const repColors = [COLORS.green, COLORS.blue, COLORS.purple, COLORS.orange, COLORS.pink, COLORS.cyan, COLORS.red];
      this.charts.push(new Chart(this.repBarRef.nativeElement, {
        type: 'bar',
        data: { labels: sortedReps.map(r => r[0]), datasets: [{ label: 'Deals Closed', data: sortedReps.map(r => r[1]) as number[], backgroundColor: repColors.slice(0, sortedReps.length), borderRadius: 6, borderSkipped: false, barPercentage: 0.7 }] },
        options: { indexAxis: 'y', responsive: true, maintainAspectRatio: false, plugins: { legend: { display: false } }, scales: { x: { grid: { color: 'rgba(42,47,66,0.3)' } }, y: { grid: { display: false } } } }
      }));

      // Chart 5: Scatter — Deal Size vs Conversion Rate
      const scatterData = data.map((r: any) => ({ x: r.avg_deal_size, y: r.conversion_rate }));
      this.charts.push(new Chart(this.scatterRef.nativeElement, {
        type: 'scatter',
        data: { datasets: [{ label: 'Rep Records', data: scatterData, backgroundColor: COLORS.green + '80', borderColor: COLORS.green, pointRadius: 6, pointHoverRadius: 9, pointBorderWidth: 2 }] },
        options: { responsive: true, maintainAspectRatio: false, plugins: { legend: { display: false }, tooltip: { callbacks: { label: (ctx: any) => 'Deal Size: ' + formatCurrency(ctx.parsed.x) + ' | Conv: ' + ctx.parsed.y + '%' } } }, scales: { x: { title: { display: true, text: 'Average Deal Size ($)', color: '#8b92a8' }, ticks: { callback: (v: any) => formatCurrency(v) }, grid: { color: 'rgba(42,47,66,0.3)' } }, y: { title: { display: true, text: 'Conversion Rate (%)', color: '#8b92a8' }, grid: { color: 'rgba(42,47,66,0.3)' } } } }
      }));
    });
  }

  ngOnDestroy() { this.charts.forEach(c => c.destroy()); }
}
