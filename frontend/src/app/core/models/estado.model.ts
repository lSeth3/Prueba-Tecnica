export interface Estado {
  id: number;
  nombre: string;
  descripcion: string | null;
}

export interface EstadoTransicion {
  id: number;
  estadoOrigen: Estado;
  estadoDestino: Estado;
  rolRequerido: string;
}
