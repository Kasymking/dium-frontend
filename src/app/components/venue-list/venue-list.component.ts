import { Component, inject, OnInit, ChangeDetectorRef } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { Venue, Product } from '../../models/api.models';
import { forkJoin, of } from 'rxjs';
import { catchError, finalize, switchMap } from 'rxjs/operators';
import { environment } from '../../../environments/environment';
import { TranslateModule } from '@ngx-translate/core';
import { matchesSearch } from '../../utils/search';


interface VenueWithProducts extends Venue {
  hasItemsInStock?: boolean;
  products?: Product[];
  /** Блюда в наличии, подходящие под запрос. */
  foundProducts?: Product[];
}

@Component({
  selector: 'app-venue-list',
  standalone: true,
  imports: [CommonModule, FormsModule, RouterLink, TranslateModule],
  templateUrl: './venue-list.component.html'
})
export class VenueListComponent implements OnInit {
  private http = inject(HttpClient);
  private cdr = inject(ChangeDetectorRef);
  
  venues: VenueWithProducts[] = [];
  filteredVenues: VenueWithProducts[] = [];
  searchQuery = '';
  isLoading = true;

  ngOnInit() {
    this.loadVenuesAndStatus();
  }

  /** Оставляет заведения, у которых подходит название или хотя бы одно блюдо в наличии. */
  applySearch() {
    const query = this.searchQuery.trim();
    this.filteredVenues = this.venues
      .map((venue) => ({
        ...venue,
        foundProducts: query
          ? (venue.products ?? []).filter((p) => p.inStock && matchesSearch(query, p.name))
          : [],
      }))
      .filter((venue) => matchesSearch(query, venue.name) || venue.foundProducts.length > 0);
  }

  loadVenuesAndStatus() {
    this.isLoading = true;

    this.http.get<Venue[]>(`${environment.apiUrl}/venues`).pipe(
      switchMap(venues => {
        if (venues.length === 0) return of([]);

        const requests = venues.map(venue => 
          this.http.get<Product[]>(`${environment.apiUrl}/products/venue/${venue.id}`).pipe(
            catchError(() => of([])),
            switchMap(products => {
              const hasItems = products.some(p => p.inStock);
              return of({ ...venue, hasItemsInStock: hasItems, products });
            })
          )
        );
        return forkJoin(requests);
      }),
      finalize(() => {
        this.isLoading = false;
        this.cdr.detectChanges();
      })
    ).subscribe({
      next: (data) => {
        const ranked = (v: VenueWithProducts): number => {
          if (v.isWorking && v.hasItemsInStock) return 0;
          if (!v.isWorking) return 1;
          return 2;
        };
        this.venues = (data as VenueWithProducts[]).sort((a, b) => {
          const diff = ranked(a) - ranked(b);
          if (diff !== 0) return diff;
          return a.name.localeCompare(b.name);
        });
        this.applySearch();
        this.cdr.detectChanges();
      },
      error: (err) => console.error('Ошибка загрузки:', err)
    });
  }
}