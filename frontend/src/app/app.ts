import { Component, inject } from '@angular/core';
import { Router, RouterLink, RouterOutlet } from '@angular/router';
import { ROLES } from './core/models/usuario.model';
import { AuthService } from './core/services/auth.service';
import { Toast } from './shared/components/toast/toast';

@Component({
  selector: 'app-root',
  imports: [RouterOutlet, RouterLink, Toast],
  templateUrl: './app.html',
  styleUrl: './app.scss',
})
export class App {
  protected readonly authService = inject(AuthService);
  protected readonly roles = ROLES;
  private readonly router = inject(Router);

  protected salir(): void {
    this.authService.logout();
    void this.router.navigate(['/login']);
  }
}
