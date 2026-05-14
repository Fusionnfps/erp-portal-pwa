import { Injectable } from '@angular/core';
import { Observable, of, map } from 'rxjs';
import Papa from 'papaparse';

@Injectable({
  providedIn: 'root'
})
export class CsvDataService {

  private cache: { [key: string]: any[] } = {};

  /**
   * Load and parse a CSV file from assets/data.
   * Results are cached so subsequent navigations don't re-fetch.
   */
  loadCsv(filename: string): Observable<any[]> {
    if (this.cache[filename]) {
      return of(this.cache[filename]);
    }

    return new Observable<any[]>(observer => {
      Papa.parse(`assets/data/${filename}`, {
        download: true,
        header: true,
        dynamicTyping: true,
        complete: (results: any) => {
          const data = results.data.filter((r: any) => r.month);
          this.cache[filename] = data;
          observer.next(data);
          observer.complete();
        },
        error: (err: any) => {
          observer.error(err);
        }
      });
    });
  }

  getFinanceData(): Observable<any[]> {
    return this.loadCsv('finance.csv');
  }

  getSalesData(): Observable<any[]> {
    return this.loadCsv('sales.csv');
  }

  getCustomersData(): Observable<any[]> {
    return this.loadCsv('customers.csv');
  }

  getProductionData(): Observable<any[]> {
    return this.loadCsv('production.csv');
  }

  getSupplyChainData(): Observable<any[]> {
    return this.loadCsv('supplychain.csv');
  }
}
